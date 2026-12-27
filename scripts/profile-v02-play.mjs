// Times loading and play in a small and a large village, on this machine's real GPU.
//
//   node scripts/profile-v02-play.mjs --out artifacts/play.json
//   options: --villages small,large   --cases 1x-dry,16x-dry,1x-rain,16x-rain   --seconds 12
//            --loads 3   --latency <ms> adds a round trip to every request   --profile <dir> keeps CPU profiles
//
// The browser runs without vsync, so a frame's length is what it costs and not the display's rate.
// Compare two runs taken close together, with nothing else busy on the machine.
import {chromium} from 'playwright';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {serve} from './serve.mjs';
import {browserArgs} from './browser.mjs';
import {village, advance, DAY} from './fixtures.mjs';
import {save} from '../web/v02/weekend/simulation.js';
import {createEcovillage, ECOVILLAGES} from '../web/v02/weekend/ecovillages.js';
import {METRES_PER_CELL} from '../web/v02/library/scale.js';
import {STORY_SAVE} from '../web/v02/weekend/modes.js';

const args = process.argv.slice(2), option = (name, fallback) => {const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1];};
const seconds = Number(option('--seconds', 12)), loads = Number(option('--loads', 3)), latency = Number(option('--latency', 0)), profile = option('--profile');

const VILLAGES = {
  // A first camp a day in, on a wild plot of several hundred trees.
  small() {const {s} = village({seed: 42}); advance(s, {seconds: DAY}); return s;},
  // Paraty, the finished ecovillage: about 75 buildings, lanes, fields, utilities and the sea.
  large: () => createEcovillage(ECOVILLAGES[0], 'story'),
};
const CASES = {'1x-dry': [1, false], '16x-dry': [16, false], '1x-rain': [1, true], '16x-rain': [16, true]};

// Weather follows the calendar, so a village asked to be wet would dry within a tick. The page is
// served a sky that stays as the case wants it.
const SKY = /const rainMmPerHour=[^\n]*?;/, weatherSource = readFileSync(new URL('../web/v02/weekend/weather.js', import.meta.url), 'utf8');
if (!SKY.test(weatherSource)) throw new Error('weather.js no longer sets rainMmPerHour where this script forces it');
function prepare(s, speed, rain) {
  const copy = JSON.parse(save(s));
  Object.assign(copy.weather ||= {version: 1}, {hour: 11, rainMmPerHour: rain ? 6 : 0, cloudCover: rain ? .9 : .2, temperatureC: 22});
  copy.rain = rain;
  // The first camp opens as the game frames it; Paraty brings its own wide view.
  const x = (copy.stock.x - 32) * METRES_PER_CELL, z = (copy.stock.z - 32) * METRES_PER_CELL;
  copy.view = {position: [x + 32, 35, z + 32], target: [x, 0, z], zoom: 1, ...copy.view, speed, paused: false};
  return {rain, data: JSON.stringify(copy)};
}
const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const round = n => +n.toFixed(2);

const server = await serve(), url = `http://127.0.0.1:${server.address().port}/v2/?mode=story`;
const browser = await chromium.launch({headless: true, args: [...browserArgs, '--disable-gpu-vsync', '--disable-frame-rate-limit']});
const report = {viewport: '1512x860 at 2x', load: {}, play: {}};
if (profile) mkdirSync(profile, {recursive: true});
try {
  async function open({rain, data}) {
    const context = await browser.newContext({viewport: {width: 1512, height: 860}, deviceScaleFactor: 2});
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({key, data}) => {
      localStorage.setItem(key, data);
      localStorage.setItem('solar-friends-audio', '{"music":0,"effects":0}');
      const raf = window.requestAnimationFrame.bind(window), log = window.frameLog = [];
      window.requestAnimationFrame = callback => raf(time => {
        const from = performance.now(); callback(time);
        if (callback.name === 'frame') log.push([from, performance.now() - from]);
      });
    }, {key: STORY_SAVE, data});
    await page.route('**/weather.js*', route => route.fulfill({contentType: 'text/javascript', body: weatherSource.replace(SKY, `const rainMmPerHour=${rain ? 6 : 0};`)}));
    const cdp = await context.newCDPSession(page);
    if (latency) {await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', {offline: false, latency, downloadThroughput: 6e6, uploadThroughput: 2e6});}
    await page.goto(url, {waitUntil: 'commit'});
    await page.waitForFunction(() => !document.getElementById('world-loading') && window.frameLog.length > 2, null, {polling: 50, timeout: 120000});
    return {context, page, cdp, errors};
  }
  for (const name of option('--villages', 'small,large').split(',')) {
    const s = VILLAGES[name]();
    const ready = [], settled = [];
    for (let i = 0; i < loads; i++) {
      const {context, page} = await open(prepare(s, 1, false));
      const t = await page.evaluate(async () => {
        const first = window.frameLog[0]; await new Promise(r => setTimeout(r, 2500));
        // Settled: the end of the last frame over 50 ms in the first seconds.
        const slow = window.frameLog.filter(f => f[1] > 50).at(-1) || first;
        return {first: first[0] + first[1], settled: slow[0] + slow[1], frame: first[1], requests: performance.getEntriesByType('resource').length};
      });
      ready.push(t.first); settled.push(t.settled); report.load[name] = {firstFrameMs: round(t.frame), requests: t.requests};
      await context.close();
    }
    Object.assign(report.load[name], {readyMs: Math.round(at(ready.sort((a, b) => a - b), .5)), settledMs: Math.round(at(settled.sort((a, b) => a - b), .5))});
    console.log(name, 'load', JSON.stringify(report.load[name]));
    for (const id of option('--cases', Object.keys(CASES).join(',')).split(',')) {
      const {context, page, cdp, errors} = await open(prepare(s, ...CASES[id]));
      await page.waitForTimeout(4000);
      if (profile) {await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');}
      const result = await page.evaluate(async seconds => {
        const start = window.frameLog.length, from = performance.now();
        await new Promise(r => setTimeout(r, seconds * 1000));
        const log = window.frameLog.slice(start), wall = performance.now() - from;
        return {wall, gaps: log.slice(1).map((f, i) => f[0] - log[i][0]), work: log.map(f => f[1]), speed: document.getElementById('speed').textContent};
      }, seconds);
      if (profile) {const {profile: data} = await cdp.send('Profiler.stop'); writeFileSync(path.join(profile, `${name}-${id}.cpuprofile`), JSON.stringify(data));}
      const scene = await page.evaluate(async () => {
        // What one frame submits, counted after the timing so the counter costs nothing.
        const gl = WebGL2RenderingContext.prototype, n = {draws: 0, triangles: 0, lines: 0};
        const count = (name, vertices) => {const draw = gl[name]; gl[name] = function (...a) {if (this.canvas.id === 'world') {n.draws++; if (a[0] === 4) n.triangles += vertices(a) / 3; if (a[0] === 1) n.lines += vertices(a) / 2;} return draw.apply(this, a);};};
        count('drawArrays', a => a[2]); count('drawElements', a => a[1]); count('drawArraysInstanced', a => a[2] * a[3]); count('drawElementsInstanced', a => a[1] * a[4]);
        const start = window.frameLog.length; while (window.frameLog.length < start + 10) await new Promise(r => setTimeout(r, 5));
        const frames = window.frameLog.length - start;
        return {draws: Math.round(n.draws / frames), triangles: Math.round(n.triangles / frames), lines: Math.round(n.lines / frames)};
      });
      const gaps = result.gaps.sort((a, b) => a - b), work = result.work.sort((a, b) => a - b), over = ms => gaps.filter(g => g > ms).length;
      const r = report.play[`${name} ${id}`] = {fps: round(gaps.length / result.wall * 1000), medianMs: round(at(gaps, .5)), p95Ms: round(at(gaps, .95)), p99Ms: round(at(gaps, .99)), worstMs: round(gaps.at(-1)),
        over16PerMinute: round(over(16.7) * 60000 / result.wall), over33PerMinute: round(over(33.4) * 60000 / result.wall), over50PerMinute: round(over(50) * 60000 / result.wall), jsMedianMs: round(at(work, .5)), jsP99Ms: round(at(work, .99)), jsWorstMs: round(work.at(-1)), speed: result.speed, ...scene, errors};
      console.log(name, id, JSON.stringify(r));
      await context.close();
    }
  }
} finally {await browser.close(); server.closeAllConnections(); await new Promise(r => server.close(r));}
if (option('--out')) {const out = path.resolve(option('--out')); mkdirSync(path.dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(report, null, 1));}
