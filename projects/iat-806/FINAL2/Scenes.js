// The kinds of place, one for each person who comes to rest on the bench. All of them are British Columbia,
// drawn from the kinds of places there are, not copied from any one place. They're no longer fixed
// outlines: each is a recipe that World.js grows a new world from, every visit.
//
//   tall:   how high the near range reaches, as a part of the picture: [lowest, highest]
//   peaks:  how many big peaks, across the whole turn of the view
//   wide:   how wide a peak is, in widths of the view: [narrowest, widest]
//   rough:  how craggy the ridges are
//   hills:  how high the foothills between the peaks are
//   snow:   where the snow starts, as a part of the tallest peak
//   spire:  a bare rock spire, like the Coast Mountains' granite
//   strata: rock bands across the mountains, the way they lie in the Rockies
//   twin:   two main peaks side by side
//   lake:   the colour of the water. Glacial lakes are turquoise from the fine rock the ice grinds.
//   forest: which trees grow close by (FORESTS in Tree.js): the wet coast, the drier south coast with its
//           arbutus and Garry oaks, the Rockies' spruce and fir, or the Interior's pines and aspens
const SCENES = [
  { name: "A glacial lake in the Coast Mountains", tall: [0.28, 0.36], peaks: [6, 9], wide: [0.05, 0.11], rough: 0.9, hills: 0.25, snow: [0.55, 0.68], spire: true, lake: [72, 186, 190], forest: "coast" },
  { name: "A long lake below the Rockies", tall: [0.34, 0.46], peaks: [5, 7], wide: [0.1, 0.18], rough: 0.6, hills: 0.3, snow: [0.5, 0.62], strata: true, lake: [70, 150, 190], forest: "rockies" },
  { name: "A big lake below twin peaks", tall: [0.32, 0.4], peaks: [3, 5], wide: [0.06, 0.1], rough: 0.5, hills: 0.35, snow: [0.7, 0.8], twin: true, lake: [86, 160, 200], forest: "dry coast" },
  { name: "A wide lake among the Interior ranges", tall: [0.16, 0.22], peaks: [8, 12], wide: [0.12, 0.22], rough: 0.4, hills: 0.5, snow: [0.82, 0.92], lake: [96, 176, 210], forest: "interior" },
];

function between([x1, y1], [x2, y2], t) {
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
}

// The peaks worth drawing snow and shade on: the highest point for some way either side, and not too low.
function majorPeaks(points, reach = 5, lowest = 0.06) {
  let found = [];
  for (let i = reach; i < points.length - reach; i++) {
    let y = points[i][1];
    if (y < lowest) continue;
    let top = true;
    for (let k = i - reach; k <= i + reach && top; k++) if (k !== i && (points[k][1] > y || (points[k][1] === y && k < i))) top = false;
    if (top) found.push(i);
  }
  return found;
}

// Snow and ice on a peak: following the ridge down each side a little way, with a ragged lower edge
// where it melts. Points are in view units, like the ridge.
function snowCap(points, i, snowLine) {
  let peak = points[i];
  let drop = Math.max(0.02, (peak[1] - snowLine) * 0.9 + 0.015);
  let l = i;
  let r = i;
  while (l > 0 && points[l - 1][1] > peak[1] - drop && points[l - 1][1] <= points[l][1] + 0.01) l--;
  while (r < points.length - 1 && points[r + 1][1] > peak[1] - drop && points[r + 1][1] <= points[r][1] + 0.01) r++;
  if (r - l < 2) return null;
  let top = points.slice(l, r + 1);
  let [lx, ly] = points[l];
  let [rx, ry] = points[r];
  let ragged = [];
  for (let k = 1; k < 6; k++) {
    let t = k / 6;
    let edge = ly + (ry - ly) * t;
    ragged.push([rx + (lx - rx) * t, Math.min(edge, heightAt(points, rx + (lx - rx) * t)) - drop * (k % 2 ? 0.35 : 0.05)]);
  }
  return [...top, ...ragged];
}

// the side of a peak that faces away from the sun: the ridge from the peak down to the next low point,
// and down to the water
function shadowSide(points, i, sunX) {
  let away = sunX < points[i][0] ? 1 : -1;
  let side = [points[i]];
  let k = i + away;
  while (k > 0 && k < points.length - 1 && points[k + away][1] < points[k][1]) {
    side.push(points[k]);
    k += away;
  }
  side.push(points[k]);
  let end = points[k];
  return [...side, [points[i][0] + (end[0] - points[i][0]) * 0.6, 0], [points[i][0], 0]];
}
