// Original low-detail façades. Dimensions are in the game's local metre coordinates.
// References: YunTech's college photo galleries and the July 2024 view from Longtan Road.
(() => {
  'use strict';

  function humanities(building, wall, face) {
    const {len, depth, light} = wall;
    const height = building.h;
    const stone = light > -.15 ? '#b7b6aa' : '#92988f';
    const seam = light > -.15 ? '#a2a69b' : '#80887f';
    face(0, 1, 0, height, stone);
    if (len < 2) return;

    // Large ash-grey panels continue even across the largely blank ends of the wings.
    for (let y = 1.5; y < height; y += 1.55) {
      face(0, 1, y, y + .065, seam);
    }
    if (depth < 100) {
      for (let x = 2.1; x < len - .2; x += 2.75) {
        face(x / len, (x + .055) / len, 0, height, seam);
      }
    }
    const bays = Math.max(1, Math.round(len / 7.9));
    for (let i = 0; i < bays; i++) {
      const a = (i + .18) / bays;
      const z = (i + .77) / bays;
      for (let floor = 0; floor < 3; floor++) {
        const y = floor * 3.2 + .83;
        const frame = light > -.15 ? '#5b6561' : '#49554f';
        face(a, z, y, y + 1.55, frame);
        if (depth > 105) continue;
        face(a + .16 / len, z - .17 / len, y + .12, y + 1.35, '#445750');
        face(a + .16 / len, z - .17 / len, y + 1.04, y + 1.34, '#6f8480');
        face((a + z) / 2, (a + z) / 2 + .08 / len, y + .08, y + 1.41, '#8b9386');
        face(a, z, y - .10, y, '#c3c2b4');
      }
    }
    // The long planted frontage has deep rectangular window openings, with the
    // entrance recessed into a return between wings rather than a storefront canopy.
    if (wall.a === building.ring[6]) {
      face(.20, .73, 0, 2.74, '#444d46');
      face(.25, .67, .06, 2.36, '#364640');
      face(.44, .46, .06, 2.36, '#889488');
      face(.12, .80, 2.72, 3.17, '#c6c5b8');
    }
  }

  function engineering(building, wall, face) {
    const {len, depth, light} = wall;
    const pale = light > -.15 ? '#c6c6bd' : '#a4aaa4';
    const red = light > -.15 ? '#b27c69' : '#946c5c';
    const dark = light > -.15 ? '#56605e' : '#414c4a';
    face(0, 1, 0, building.h, pale);
    face(0, 1, 0, 7.3, red);
    if (len < 2.5) return;

    const longWing = len > 32;
    const bays = Math.max(1, Math.round(len / (longWing ? 5.7 : 7.4)));
    for (let i = 0; i < bays; i++) {
      const from = (i + .17) / bays;
      const to = (i + .83) / bays;
      face(from, to, .45, 6.95, '#9a6759');
      face(from, to, .70, 2.42, '#49544d');
      face(from, to, 4.20, 5.87, '#505a51');
      face(i / bays, (i + .12) / bays, 0, 7.3, '#c9b2a1');
      if (depth < 95) {
        const mid = (from + to) / 2;
        face(mid, mid + .12 / len, .70, 2.42, '#86918a');
        face(mid, mid + .12 / len, 4.20, 5.87, '#86918a');
        if (i % 2 === 0) {
          face(to - .78 / len, to, 3.76, 4.16, '#cccdc0');
          face(to - .62 / len, to - .13 / len, 3.80, 4.09, '#83908a');
        }
      }
    }
    // From the street the two-storey brick base has a very different scale
    // from the pale upper tower. The short ends have large areas of solid wall.
    const margin = longWing ? .07 : .29;
    for (let floor = 2; floor < 10; floor++) {
      const y = floor * 3.2 + 1.06;
      face(margin, 1 - margin, y, y + 1.34, dark);
      if (depth < 110) face(margin, 1 - margin, y + 1.04, y + 1.34, '#84938e');
    }
    for (let i = 1; i < bays; i++) {
      const t = i / bays;
      face(t - .14 / len, t + .27 / len, 7.32, 31.1, pale);
    }
    face(0, 1, 7.20, 7.52, '#ddd9cb');
    face(0, 1, 31.45, building.h, pale);
  }

  function facade(building, wall, face) {
    if (building.name === '人科二館') {
      humanities(building, wall, face);
      return true;
    }
    if (building.name === '工程三館') {
      engineering(building, wall, face);
      return true;
    }
    return false;
  }
  window.LongtanCampus = {facade};
})();
