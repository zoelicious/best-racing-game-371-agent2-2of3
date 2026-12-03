/* Thunderstorm Highway GP — track.js
   The highway loop: a closed Catmull-Rom spline through control points that
   shape a stormy toll-road circuit. Bottom straight, sweeping right-hander,
   top hairpin, left-hand S-curves. The whole loop fits the 1280x720 frame so
   the track reads from a single screenshot. Also owns the standing-water
   puddles that cause hydroplaning, and the start/finish line. */

(function (global) {
  'use strict';

  var WORLD_W = 1280;
  var WORLD_H = 720;
  var ROAD_HALF = 62;
  var SHOULDER = 22;

  /* Control points, clockwise. The bottom edge is the long start straight. */
  var CONTROL = [
    [170, 600], [400, 648], [660, 640], [920, 652], [1108, 606],
    [1176, 470], [1120, 330], [1148, 214], [1010, 148], [790, 168],
    [620, 128], [430, 158], [262, 138], [150, 224], [112, 392],
    [128, 512],
  ];

  /* Standing water: [spline fraction, radius px, label]. Grip drops here. */
  var PUDDLES = [
    { at: 0.06, r: 46, name: 'puddle-straight' },
    { at: 0.24, r: 54, name: 'puddle-sweeper' },
    { at: 0.41, r: 48, name: 'puddle-hairpin-entry' },
    { at: 0.58, r: 56, name: 'puddle-s-curves' },
    { at: 0.76, r: 44, name: 'puddle-left-kink' },
    { at: 0.90, r: 50, name: 'puddle-final-corner' },
  ];

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t;
    var t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ];
  }

  function sampleCentreline() {
    var pts = [];
    var n = CONTROL.length;
    var stepsPerSpan = 40;
    for (var i = 0; i < n; i++) {
      var p0 = CONTROL[(i - 1 + n) % n];
      var p1 = CONTROL[i];
      var p2 = CONTROL[(i + 1) % n];
      var p3 = CONTROL[(i + 2) % n];
      for (var s = 0; s < stepsPerSpan; s++) {
        pts.push(catmullRom(p0, p1, p2, p3, s / stepsPerSpan));
      }
    }
    return pts;
  }

  function buildTrack() {
    var pts = sampleCentreline();
    var cum = [0];
    var total = 0;
    for (var i = 1; i <= pts.length; i++) {
      var a = pts[i - 1];
      var b = pts[i % pts.length];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
      cum.push(total);
    }
    /* Heading + curvature per sample, for AI braking and the minimap. */
    var heading = [];
    var curve = [];
    for (var j = 0; j < pts.length; j++) {
      var prev = pts[(j - 1 + pts.length) % pts.length];
      var next = pts[(j + 1) % pts.length];
      heading.push(Math.atan2(next[1] - prev[1], next[0] - prev[0]));
      var ahead = pts[(j + 6) % pts.length];
      var h2 = Math.atan2(ahead[1] - pts[j][1], ahead[0] - pts[j][0]);
      var dh = h2 - heading[j];
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      curve.push(Math.abs(dh));
    }
    var puddles = PUDDLES.map(function (p) {
      var idx = Math.floor(p.at * pts.length) % pts.length;
      return { x: pts[idx][0], y: pts[idx][1], r: p.r, name: p.name, index: idx };
    });
    return {
      points: pts,
      cum: cum,
      length: total,
      heading: heading,
      curve: curve,
      puddles: puddles,
      roadHalf: ROAD_HALF,
      shoulder: SHOULDER,
      width: WORLD_W,
      height: WORLD_H,
    };
  }

  /* Nearest centreline sample to (x, y). Returns {index, dist, along}. */
  function nearestSample(track, x, y) {
    var best = 0;
    var bestD = Infinity;
    var pts = track.points;
    for (var i = 0; i < pts.length; i++) {
      var dx = pts[i][0] - x;
      var dy = pts[i][1] - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD), along: track.cum[best] };
  }

  /* Point on the centreline a given distance ahead of sample index i. */
  function pointAhead(track, i, distPx) {
    var target = track.cum[i] + distPx;
    var pts = track.points;
    var cum = track.cum;
    var total = track.length;
    target = ((target % total) + total) % total;
    var lo = 0;
    var hi = pts.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (cum[mid] < target) lo = mid + 1; else hi = mid;
    }
    return { point: pts[lo % pts.length], index: lo % pts.length };
  }

  /* Which puddle (if any) covers point (x, y)? */
  function puddleAt(track, x, y) {
    for (var i = 0; i < track.puddles.length; i++) {
      var p = track.puddles[i];
      if (Math.hypot(x - p.x, y - p.y) < p.r) return p;
    }
    return null;
  }

  /* Grid slot for starting position `slot` (0 = pole): two columns behind
     the line so 8 cars form a readable 2-wide grid on the start straight. */
  function gridSlot(track, slot) {
    var row = Math.floor(slot / 2);
    var col = slot % 2;
    var back = 26 + row * 44;
    var idx = track.points.length - 1;
    var ahead = pointAhead(track, idx, -back);
    var h = track.heading[ahead.index];
    var lat = col === 0 ? -30 : 30;
    return {
      x: ahead.point[0] + -Math.sin(h) * lat,
      y: ahead.point[1] + Math.cos(h) * lat,
      angle: h,
      index: ahead.index,
    };
  }

  /* Signed lateral offset from the centreline at sample i (for AI lines). */
  function lateralOffset(track, i, x, y) {
    var h = track.heading[i];
    var px = track.points[i][0];
    var py = track.points[i][1];
    var dx = x - px;
    var dy = y - py;
    return dx * -Math.sin(h) + dy * Math.cos(h);
  }

  global.StormTrack = {
    WORLD_W: WORLD_W,
    WORLD_H: WORLD_H,
    buildTrack: buildTrack,
    nearestSample: nearestSample,
    pointAhead: pointAhead,
    puddleAt: puddleAt,
    lateralOffset: lateralOffset,
    gridSlot: gridSlot,
  };
})(typeof window !== 'undefined' ? window : globalThis);
