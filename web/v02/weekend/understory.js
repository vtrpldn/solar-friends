// Small plants are single, double-sided meshes. Folded leaf blades and
// two-tone paper facets give them depth even when seen from overhead.
import * as THREE from 'three';
import {landRandom} from './land-layout.js';

const GOLDEN_ANGLE = 2.399963;
const colors = new Map();
function rgb(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray());
  return colors.get(hex);
}

// Local coordinates along a leaf, up from its root and across its midrib.
function axis(angle, [x, y, z] = [0, 0, 0]) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (along, up, across = 0) => [x + c * along - s * across, y + up, z + s * along + c * across];
}

export function understory(kind, seed) {
  const random = landRandom(seed);
  const positions = [], shades = [];
  function face(a, b, c, base, tip = base) {
    positions.push(...a, ...b, ...c);
    shades.push(...rgb(base), ...rgb(base), ...rgb(tip));
  }
  const spin = random() * Math.PI * 2;
  const direction = i => axis(spin + i * GOLDEN_ANGLE + random() * .32);

  function stem(p, reach, height, width, color) {
    face(p(0, -.035, -width), p(0, -.035, width), p(reach, height, -width * .55), color);
    face(p(reach, height, -width * .55), p(reach, height, width * .55), p(0, -.035, width), color);
  }
  // Sweep a folded blade from the ground via one or two shoulders to a tip.
  function blade(p, reach, height, rise, width, dark, light, broad = false) {
    const root = p(0, -.035), tip = p(reach, height);
    for (const side of [-1, 1]) {
      const color = side < 0 ? dark : light;
      const mid = p(reach * .48, rise);
      const edge = p(reach * .46, rise - width * .33, side * width);
      face(root, edge, mid, dark, color);
      if (broad) {
        const end = p(reach * .81, rise * .7 + height * .3);
        const corner = p(reach * .80, end[1] - width * .24, side * width * .72);
        face(edge, mid, end, color);
        face(edge, corner, end, color);
        face(end, corner, tip, color, light);
      } else face(mid, edge, tip, color, light);
    }
  }
  // Four-sided, leaning flower spike with a broad band catching the light.
  function spike(p, reach, h, lean, length, width, dark, light) {
    const base = p(reach, h), tip = p(reach + lean, h + length);
    const x = reach + lean * .4, y = h + length * .4;
    const ring = [p(x - width, y), p(x, y, width), p(x + width, y), p(x, y, -width)];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      face(a, b, base, light, dark);
      face(b, a, tip, i === 1 ? dark : light, light);
    }
  }

  if (kind === 'heliconia') {
    for (let i = 0; i < 8; i++) {
      const reach = i < 5 ? .72 + random() * .32 : .28 + random() * .31;
      const h = i < 5 ? .26 + random() * .29 : .88 + random() * .27;
      blade(direction(i), reach, h, h * .64 + .36, .12 + random() * .09,
        i % 2 ? 0x226344 : 0x195244, i % 2 ? 0x75ab47 : 0x46a06a, true);
    }
    // Stepped red bracts with yellow tips alternate along the flower stem.
    for (let i = 0; i < 2; i++) {
      const p = direction(i + 9), reach = .29 + random() * .15, h = 1.13 + random() * .24;
      stem(p, reach, h, .024, 0x769139);
      for (let j = 0; j < 5; j++) {
        const y = h - j * .107, x = reach * y / h, side = j % 2 ? -1 : 1;
        const base = p(x, y - .09), a = p(x, y + .048, -.053), b = p(x, y + .048, .053);
        const tip = p(x + side * (.12 + j * .028), y + .155 - j * .012);
        face(base, a, tip, 0xd92d20, 0xffae18);
        face(base, b, tip, 0xff4a18, 0xffbd20);
        face(a, b, tip, 0xe32f16, 0xffdd39);
      }
    }
  } else if (kind === 'fern') {
    for (let i = 0; i < 6; i++) {
      const p = direction(i), reach = .68 + random() * .34, h = .46 + random() * .24;
      const dark = i % 2 ? 0x2f6e42 : 0x427c38, light = i % 2 ? 0x78ad46 : 0x9bbb42;
      const arc = t => h * (1 - ((t - .6) / .6) ** 2);
      let previous = [p(0, -.02, -.02), p(0, -.02, .02)];
      for (let j = 0; j < 4; j++) {
        const t = .21 + j * .19, y = arc(t), x = reach * t;
        const next = [p(x, y, -.024), p(x, y, .024)];
        face(previous[0], previous[1], next[0], dark, light);
        face(next[0], next[1], previous[1], light);
        const span = .224 - .021 * j + random() * .024;
        for (const side of [-1, 1]) {
          const tip = p(x + .147, arc(t + .15) + .04, side * span);
          face(p(x - .046, y), p(x + .10, y), tip, dark, light);
        }
        previous = next;
      }
      face(p(reach * .78, arc(.78), -.074), p(reach * .78, arc(.78), .074), p(reach, arc(1)), light);
    }
  } else if (kind === 'plume' || kind === 'everlasting') {
    const grass = kind === 'plume';
    for (let i = 0; i < (grass ? 16 : 10); i++) {
      const reach = .22 + random() * (grass ? .68 : .46), h = (grass ? .93 : .43) - reach * .78 + random() * .21;
      blade(direction(i), reach, Math.max(.095, h), h * .57 + (grass ? .29 : .165),
        .047 + random() * .048, i % 2 ? 0x71753c : 0x8f883d, grass ? 0xdabb53 : 0xbfbf5c);
    }
    for (let i = 0; i < 6; i++) {
      const p = direction(i), reach = grass ? .175 + random() * .31 : .38 + random() * .34;
      const h = (grass ? .88 : .63) - reach * .32 + random() * .36;
      stem(p, reach, grass ? h : h + .056, .022, 0x93813d);
      if (grass) {
        spike(p, reach, h, .12 + random() * .13, .21 + random() * .16, .074, 0xc68c39, 0xffe6a6);
      } else {
        // A golden button ringed with six papery white petals.
        const r = .092 + random() * .051, center = p(reach, h + .056);
        for (let j = 0; j < 6; j++) {
          const a = j * Math.PI / 3;
          const rim = angle => p(reach + Math.cos(angle) * r, h + .02 - Math.cos(angle) * .055, Math.sin(angle) * r);
          const petal = p(reach + Math.cos(a) * r * 1.19, h + .048 - Math.cos(a) * .045, Math.sin(a) * r * 1.19);
          const left = rim(a - Math.PI / 6), right = rim(a + Math.PI / 6);
          face(left, right, center, 0xfff9de, 0xffb20e);
          face(left, right, petal, 0xf4e4b9, 0xfffbee);
        }
      }
    }
  } else if (kind === 'prickly') {
    // A pad is a flattened cushion. An upper pad grows from the
    // edge of its parent, turned slightly out of the parent's plane.
    function pad(origin, angle, lean, h, width, bright) {
      const p = axis(angle, origin);
      const rim = [origin, p(lean * .28 + width * .82, h * .28), p(lean * .67 + width, h * .67),
        p(lean + width * .63, h), p(lean - width * .49, h), p(lean * .67 - width, h * .67),
        p(lean * .28 - width * .72, h * .28)];
      for (const side of [-1, 1]) {
        const center = p(lean * .52, h * .52, side * .088);
        for (let i = 0; i < rim.length; i++) {
          const color = i >= 2 && i <= 4 ? 0xb7c759 : bright ? 0x78a75e : 0x5d8c55;
          face(rim[i], rim[(i + 1) % rim.length], center, color, bright ? 0x568967 : 0x417656);
        }
      }
      return p(lean * .91, h * .91);
    }
    for (let i = 0; i < 3; i++) {
      const a = spin + i * 2.15, h = .38 + random() * .21;
      const joint = pad([0, -.025, 0], a, .19 + random() * .16, h, .19, false);
      const crown = pad(joint, a + .54, .12 + random() * .19, .42 + random() * .18, .20, true);
      if (i < 2) pad(joint, a - .93, .37, .34 + random() * .075, .165, false);
      if (i !== 1) spike(axis(a, crown), 0, -.025, .076, .245, .108, 0xb72e28, 0xff6952);
    }
  } else if (kind === 'rosette') {
    for (let i = 0; i < 16; i++) {
      const t = i / 16, reach = .91 - t * .68 + random() * .11, h = .15 + t * .74 + random() * .11;
      blade(direction(i), reach, h, h * .37 + .098, .16 - t * .057,
        i % 2 ? 0x376968 : 0x39686b, i % 2 ? 0x8cb697 : 0x76aca4);
    }
    const p = direction(16), h = 1.16 + random() * .18;
    stem(p, .095, h, .033, 0xa0673b);
    for (let j = 0; j < 6; j++) {
      const y = h - j * .059, x = .095 * y / h;
      spike(axis(spin + j * GOLDEN_ANGLE, p(x, y)), 0, 0, .05 + j * .035, .16, .057, 0xcf5523, 0xffcc46);
    }
  } else if (kind === 'daisies' || kind === 'spires') {
    // Each little stand shares a colour. Arched outer leaves frame the
    // blossoms so they still read as a clump from across the valley.
    const cool = kind === 'spires', pale = random() < .45;
    for (let i = 0; i < 9; i++) {
      const p = direction(i), h = .16 + random() * .28;
      blade(p, .39 + random() * .26, h, h * .85, .092, 0x386544, 0x96b846);
    }
    for (let i = 0; i < 6; i++) {
      const p = direction(9 + i), reach = i ? .31 + random() * .34 : .08;
      const h = .46 + random() * .23 + (i ? 0 : .18);
      stem(p, reach, h, .024, 0x719438);
      if (cool) {
        spike(p, reach, h - .09, .06, .38, .109, 0x654398, 0xcb96ff);
        spike(p, reach + .025, h + .08, .042, .28, .076, 0x9568ce, 0xf4cbfb);
      } else {
        const at = axis(spin + i, p(reach, h)), radius = .136 + random() * .055;
        const petals = pale ? 0xfff2ce : 0xffb62d;
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3;
          const rim = t => at(Math.cos(t) * radius, .045 + Math.cos(t) * .026, Math.sin(t) * radius);
          face(rim(a - .46), rim(a + .46), at(0, 0), petals, pale ? 0xffbf25 : 0xd9461d);
        }
        spike(p, reach, h - .013, 0, .078, .066, 0xcf5226, 0xffbc2f);
      }
    }
  } else if (kind === 'cattail') {
    for (let i = 0; i < 13; i++) {
      const h = .41 + random() * .63;
      blade(direction(i), .18 + random() * .46, h, h * .71, .064,
        i % 2 ? 0x286153 : 0x568347, i % 2 ? 0x7ca847 : 0xcac35b);
    }
    for (let i = 0; i < 4; i++) {
      const p = direction(14 + i), h = .85 + random() * .46, lean = random() * .43;
      stem(p, lean, h, .029, 0x689047);
      spike(p, lean, h - .04, lean * .19, .35, .072, 0x793627, 0xc47336);
    }
  } else if (kind === 'lilies') {
    // A notch on each round pad and a small folded flower above the water.
    for (let i = 0; i < 4; i++) {
      const a = spin + i * GOLDEN_ANGLE, d = i ? .47 + random() * .18 : 0;
      const p = axis(a, [Math.cos(a) * d, .004 * i, Math.sin(a) * d]);
      const r = i ? .18 + random() * .126 : .32;
      const rim = k => p(Math.cos(k * .65) * r, .008, Math.sin(k * .65) * r);
      for (let j = 0; j < 9; j++)
        face(rim(j), rim(j + 1), p(0, 0), i % 2 ? 0x87b54b : 0x47a763, 0x28684f);
    }
    for (let i = 0; i < 10; i++) {
      const p = axis(spin + i * GOLDEN_ANGLE), l = i < 6 ? .2 : .116, h = i < 6 ? .14 : .21;
      face(p(0, 0), p(l * .6, h * .48, -.085), p(l, h), 0xe95886, 0xffecd9);
      face(p(0, 0), p(l * .6, h * .48, .085), p(l, h), 0xff9cb7, 0xfff1e6);
    }
    spike(axis(spin), 0, .02, 0, .19, .077, 0xffad28, 0xffdc51);
  } else throw new Error('Unknown understory plant ' + kind);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  return geometry;
}
