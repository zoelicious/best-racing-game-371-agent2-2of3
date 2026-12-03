/* Thunderstorm Highway GP — opponents.js
   Rival AI: each rival chases a point ahead on the centreline on its own
   lateral racing line, brakes early for sharp corners (the wetter the
   corner, the earlier), and rubber-bands gently so the field stays tight
   without ever teleporting. Rivals also lose grip in puddles, like you. */

(function (global) {
  'use strict';

  var BASE_TOP = 500;            /* rival top speed, px/s, before per-car trim */
  var LOOKAHEAD = 95;            /* px ahead on the centreline to chase */

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }

  /* Target speed for a rival at sample i: slow for the corner ahead. */
  function cornerSpeed(track, i, trim) {
    var sharp = 0;
    for (var k = 0; k < 8; k++) {
      var c = track.curve[(i + k * 3) % track.points.length];
      if (c > sharp) sharp = c;
    }
    /* curve is heading change per 6 samples; 0.12+ is a real corner. */
    var target = BASE_TOP * trim * (1 - clamp(sharp * 3.2, 0, 0.55));
    return Math.max(210, target);
  }

  /* Steer one rival for dt. Returns the input object for StormPhysics. */
  function driveRival(track, racer, playerProgress, dt) {
    var car = racer.car;
    var near = global.StormTrack.nearestSample(track, car.x, car.y);
    var idx = near.index;
    var ahead = global.StormTrack.pointAhead(track, idx, LOOKAHEAD);
    var tx = ahead.point[0];
    var ty = ahead.point[1];
    /* Lateral racing line: each rival holds its own offset, drifting slowly
       toward the inside on corner entry so lines cross and overtake. */
    var cornerAhead = track.curve[(idx + 12) % track.points.length];
    var wantLat = racer.lateral;
    if (cornerAhead > 0.06) wantLat = racer.lateral * 0.4;
    var h = track.heading[ahead.index];
    tx += -Math.sin(h) * wantLat;
    ty += Math.cos(h) * wantLat;

    var wantAngle = Math.atan2(ty - car.y, tx - car.x);
    var steer = clamp(angleDiff(wantAngle, car.angle) * 2.2, -1, 1);

    /* Rubber-banding: keep the pack within reach, never warp speed. */
    var gap = playerProgress - racer.progress;
    var trim = racer.def.top;
    if (gap > 500) trim *= 1.10;        /* rival far behind: push a little */
    else if (gap < -650) trim *= 0.94;  /* rival far ahead: ease off a touch */
    var target = cornerSpeed(track, idx, trim);
    if (near.dist > track.roadHalf + track.shoulder) target = 200;

    var gas = car.speed < target;
    var brake = car.speed > target + 40;
    /* Drift the hairpin: rivals slide a little too, leaving spray. */
    var drift = cornerAhead > 0.11 && car.speed > 300 && Math.abs(steer) > 0.6;
    return { gas: gas, brake: brake, steer: steer, drift: drift };
  }

  /* Slowly wander each rival's lateral line so the pack reshuffles. */
  function wanderLines(field, time) {
    for (var i = 1; i < field.length; i++) {
      var r = field[i];
      var base = (i % 2 === 0 ? -1 : 1) * (18 + (i * 7) % 26);
      r.lateral += (base - r.lateral) * 0.02 + Math.sin(time * 0.4 + i * 2.1) * 0.05;
      r.lateral = clamp(r.lateral, -44, 44);
    }
  }

  /* Give a rival a nudge of speed after the player finishes, so the final
     order settles instead of freezing mid-corner on the results screen. */
  function settleFinish(racer, dt) {
    if (!racer.car) return;
    racer.car.speed = Math.max(120, racer.car.speed - 60 * dt);
  }

  global.StormOpponents = {
    driveRival: driveRival,
    cornerSpeed: cornerSpeed,
    wanderLines: wanderLines,
    settleFinish: settleFinish,
  };
})(typeof window !== 'undefined' ? window : globalThis);
