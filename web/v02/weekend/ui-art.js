import {craftIcon} from './craft-art.js';
import {names} from "../residents/roster.js";
import * as THREE from "three";
import { keepShaders } from './keep-shaders.js';
import { createAsset, compactModel, disposeModel } from "../library/catalog.js";
// Render each catalog illustration once, on demand, outside the game render loop.
//
// Waiting for a finished picture to come back from the graphics card stops the game until the card
// has caught up with everything queued there, the village's own frames included: tens of
// milliseconds each time. So each picture is drawn in an idle moment and copied, still on the card, to its place on
// one sheet. The sheet is read back once for all that is on it: when it is full, when it holds
// every picture the player is waiting to see, or a moment after the last picture was asked for.
// Each picture is then cut out of those pixels in an idle moment, without the card. (Copying the
// sheet to a canvas would not do: the browser puts the copy off, and every cut-out waits for the
// card again.)
const WIDTH = 192,
  HEIGHT = 144,
  COLUMNS = 8,
  ROWS = 6,
  LULL = 100; // milliseconds without a new request before the sheet is read back
const cache = new Map(),
  pending = new Set(),
  underway = new Set(), // drawn but not yet shown
  drawn = [], // on the sheet, not yet read back: [id, column, row]
  cuts = []; // read back, waiting to be cut out
let renderer,
  scene,
  camera,
  sheet,
  reader,
  pixels,
  reading, // the copy on its way back from the card
  cut,
  picture,
  asked = 0,
  lull,
  ready, // whether the card has built the shaders
  patience = 0,
  scheduled = false;
// A graphics context that is lost takes the sheet with it, so what was on the sheet is drawn
// again, with a new renderer.
function abandon() {
  for (const [id] of drawn) {
    underway.delete(id);
    pending.add(id);
  }
  drawn.length = 0;
  reading = null;
  renderer = null;
  schedule();
}
function openStudio() {
  const mine = (renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  }));
  renderer.setSize(WIDTH, HEIGHT);
  renderer.setPixelRatio(1);
  renderer.domElement.addEventListener("webglcontextlost", () => {
    if (renderer === mine) abandon();
  });
  const gl = renderer.getContext();
  sheet = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sheet);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, WIDTH * COLUMNS, HEIGHT * ROWS);
  reader = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, reader);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0);
  // The renderer keeps its own note of what is bound, so tell it that the note is out of date.
  renderer.resetState();
  cut = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT })
    .getContext("2d", { willReadFrequently: true });
  picture = cut.createImageData(WIDTH, HEIGHT);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#fff5db", "#708258", 2.6));
  const sun = new THREE.DirectionalLight("#fff0d1", 3);
  sun.position.set(-4, 7, 6);
  scene.add(sun);
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  // Every finish the models have. The card builds these shaders in the background; the first
  // picture to need one would otherwise stop the game for up to 80 ms while it waits.
  const finishes = [{ flatShading: true }, { flatShading: true, side: THREE.DoubleSide },
    { side: THREE.DoubleSide }, { side: THREE.DoubleSide, transparent: true }];
  const samples = new THREE.Group(), shape = new THREE.PlaneGeometry(1, 1);
  for (const finish of finishes) samples.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial(finish)));
  renderer.compile(samples, camera, scene);
  ready = keepShaders(renderer);
  patience = performance.now() + 3000;
}
// Draws one picture and copies it to the next free place on the sheet.
function render(id) {
  if (!renderer) openStudio();
  const model = id.startsWith('craft-icon-') ? craftIcon(id.slice(11)) : createAsset(id),
    hidden = [];
  model.traverse((node) => {
    if (!node.visible) hidden.push(node);
  });
  for (const node of hidden) {
    node.removeFromParent();
    disposeModel(node);
  }
  const root = compactModel(model);
  scene.add(root);
  const box = new THREE.Box3().setFromObject(root),
    center = box.getCenter(new THREE.Vector3()),
    size = box.getSize(new THREE.Vector3());
  const portrait = Object.hasOwn(names, id);
  if (portrait) center.y = box.min.y + size.y * 0.72;
  const baby = id.endsWith('-baby');
  const radius = baby ? size.y * 0.6 : portrait
    ? size.y * 0.31
    : Math.max(size.x, size.y, size.z) * 0.83;
  camera.left = (-radius * 4) / 3;
  camera.right = (radius * 4) / 3;
  camera.top = radius;
  camera.bottom = -radius;
  camera.position
    .copy(center)
    .add(
      (portrait || baby ? new THREE.Vector3(1, 1, 7) : new THREE.Vector3(6, 4.5, 7))
        .normalize()
        .multiplyScalar(20),
    );
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  try {
    renderer.render(scene, camera);
  } finally {
    scene.remove(root);
    disposeModel(root);
  }
  const gl = renderer.getContext(), column = drawn.length % COLUMNS, row = Math.floor(drawn.length / COLUMNS);
  gl.bindTexture(gl.TEXTURE_2D, sheet);
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, column * WIDTH, row * HEIGHT, 0, 0, WIDTH, HEIGHT);
  renderer.resetState();
  drawn.push([id, column, row]);
  underway.add(id);
}
function show(id, src) {
  cache.set(id, src);
  underway.delete(id);
  document.querySelectorAll(`img[data-art="${id}"]`).forEach((img) => {
    img.src = src;
    img.classList.add("ready");
  });
}
// The card counts rows from the bottom and stores colours already faded by their opacity.
function cutOut(column, row) {
  const data = picture.data, across = WIDTH * COLUMNS * 4;
  for (let y = 0; y < HEIGHT; y++) {
    let from = (row * HEIGHT + HEIGHT - 1 - y) * across + column * WIDTH * 4, to = y * WIDTH * 4;
    for (let x = 0; x < WIDTH; x++, from += 4, to += 4) {
      const opacity = pixels[from + 3];
      for (let i = 0; i < 3; i++) data[to + i] = opacity && (pixels[from + i] * 255) / opacity;
      data[to + 3] = opacity;
    }
  }
  cut.putImageData(picture, 0, 0);
  return cut.canvas.toDataURL("image/png");
}
// Fetches the sheet once the card says the copy is finished.
function collect() {
  if (!reading) return;
  const { gl, buffer, size, done } = reading;
  if (gl.isContextLost()) return; // abandon() draws these pictures again
  if (gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(collect, 8);
  reading = null;
  pixels = new Uint8Array(size);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.deleteBuffer(buffer);
  gl.deleteSync(done);
  cuts.push(...drawn.splice(0));
  schedule();
}
function drain(deadline) {
  scheduled = false;
  // Nothing is drawn over a sheet that is still being copied.
  if (reading) return;
  // An idle moment says how long it lasts. A turn that had to be forced gets a few milliseconds.
  const until = performance.now() + (deadline && !deadline.didTimeout ? deadline.timeRemaining() - 1 : 6);
  if (cuts.length) {
    do {
      const [id, column, row] = cuts.shift();
      show(id, cutOut(column, row));
    } while (cuts.length && performance.now() < until);
    if (!cuts.length) pixels = null;
  } else {
    if (pending.size && !renderer) try { openStudio(); } catch { ready = null; }
    if (pending.size && renderer && ready?.() === false && performance.now() < patience) {
      setTimeout(() => schedule(), 16);
      return;
    }
    // What the player is looking at comes before hidden catalogue entries: the open Almanac, or
    // else whatever has a place on the page.
    const page = document.querySelector('#people[open],#management[open]') ?? document;
    const seen = [...page.querySelectorAll('img[data-art]:not(.ready)')]
      .filter(img=>img.getClientRects().length).map(img=>img.dataset.art);
    do {
      const id = seen.find(id=>pending.has(id)) ?? pending.values().next().value;
      if (!id) break;
      pending.delete(id);
      try {
        render(id);
      } catch (error) {
        console.warn(`UI illustration unavailable: ${id}`, error);
      }
    } while (drawn.length < COLUMNS * ROWS && performance.now() < until);
    const eager = seen.some(id=>underway.has(id)) && !seen.some(id=>pending.has(id));
    const quiet = performance.now() - asked;
    clearTimeout(lull);
    // The card copies the sheet out in its own time, and the game plays on until it has.
    if (drawn.length && (drawn.length === COLUMNS * ROWS || eager || (!pending.size && quiet >= LULL))) {
      const gl = renderer.getContext(), rows = Math.ceil(drawn.length / COLUMNS);
      const size = WIDTH * COLUMNS * HEIGHT * rows * 4, buffer = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ);
      gl.bindFramebuffer(gl.FRAMEBUFFER, reader);
      gl.readPixels(0, 0, WIDTH * COLUMNS, HEIGHT * rows, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      renderer.resetState();
      if (gl.isContextLost()) abandon();
      else {
        reading = { gl, buffer, size, done };
        setTimeout(collect, 8);
        return;
      }
    } else if (drawn.length && !pending.size) lull = setTimeout(schedule, LULL - quiet);
  }
  if (pending.size || cuts.length) schedule();
}
function schedule() {
  if (scheduled) return;
  scheduled = true;
  (window.requestIdleCallback || ((fn) => setTimeout(fn, 40)))(drain, {
    timeout: 1000,
  });
}
export function illustrate(img, id) {
  img.dataset.art = id;
  img.alt = "";
  img.draggable = false;
  if (cache.has(id)) {
    img.src = cache.get(id);
    img.classList.add("ready");
    return;
  }
  // A frame that showed something else is waiting again, in view like any new one, and must not
  // go on showing the other thing under this name.
  img.classList.remove("ready");
  img.removeAttribute("src");
  // One on its way will find this frame too when it is shown.
  if (underway.has(id)) return;
  pending.add(id);
  asked = performance.now();
  schedule();
}
