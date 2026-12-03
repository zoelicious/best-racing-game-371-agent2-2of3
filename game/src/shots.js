/* Thunderstorm Highway GP — shots.js
   Screenshot presets, one per shot the entry ships: ?shot=start puts the
   8-car grid under the countdown lights; ?shot=cover drops the player into
   a mid-pack fight on lap 2 with spray and a lightning flash; ?shot=action
   freezes a drift through the S-curves with rivals tight; ?shot=finish
   shows the player crossing the line with the results panel up. Each preset
   sets real race state, then the normal loop runs — the shots are renders of
   the game, not staged pictures. */

(function (global) {
  'use strict';

  function placeOnTrack(race, racer, fraction, lateral, speed) {
    var track = race.track;
    var n = track.points.length;
    var idx = Math.floor(fraction * n) % n;
    var p = track.points[idx];
    var h = track.heading[idx];
    racer.car.x = p[0] + -Math.sin(h) * lateral;
    racer.car.y = p[1] + Math.cos(h) * lateral;
    racer.car.angle = h;
    racer.car.speed = speed;
    racer.car.lastIndex = idx;
    racer.progress = track.cum[idx] + (racer.lap - 1) * track.length;
  }

  function applyShot(game, name) {
    var race = game.race;
    var track = race.track;
    var field = race.field;
    if (name === 'start') {
      global.StormRace.startCountdown(race);
      race.countdownT = 2.6;        /* third light lit, "3" on screen */
      race.countShown = 3;
      game.flash = 0.15;
      game.autoGas = false;
    } else if (name === 'cover') {
      race.phase = 'racing';
      race.time = 61.5;
      for (var i = 0; i < field.length; i++) {
        var r = field[i];
        r.lap = 2;
        r.lapStart = 40.0;
        r.bestLap = 61.5 + i * 1.3;
        /* Bunch the field around the top hairpin approach. */
        placeOnTrack(race, r, 0.34 - i * 0.012, (i % 2 === 0 ? -1 : 1) * (16 + (i * 11) % 26), 330 + (i % 3) * 24);
        r.progress = track.cum[r.car.lastIndex] + track.length;
      }
      field[0].car.speed = 392;
      field[0].car.drifting = false;
      game.flash = 0.55;            /* lightning mid-frame */
      game.lightningIn = 6.6;       /* strike again just before capture */
      game.autoGas = true;
    } else if (name === 'action') {
      race.phase = 'racing';
      race.time = 24.0;
      for (var j = 0; j < field.length; j++) {
        var q = field[j];
        q.lap = 1;
        q.lapStart = 0;
        q.bestLap = null;
        placeOnTrack(race, q, 0.56 - j * 0.011, (j % 2 === 0 ? -1 : 1) * (12 + (j * 9) % 30), 350 + (j % 3) * 18);
      }
      /* Player sideways through the S-curves, spray everywhere. */
      field[0].car.slip = 0.55;
      field[0].car.speed = 372;
      field[0].car.spray = 0.9;
      game.flash = 0.2;
      game.lightningIn = 6.6;       /* strike again just before capture */
      game.autoGas = true;
    } else if (name === 'finish') {
      race.phase = 'racing';
      race.time = 184.0;
      for (var k = 0; k < field.length; k++) {
        var s = field[k];
        s.lap = 3;
        s.lapStart = 122.0;
        s.bestLap = 59.8 + k * 0.9;
        s.lapTimes = [62.4 + k * 0.8, 60.9 + k * 0.7];
        /* Player just over the line, rivals a breath behind. */
        placeOnTrack(race, s, 0.995 - k * 0.008, (k % 2 === 0 ? -1 : 1) * (14 + (k * 8) % 24), 300 - k * 8);
        s.progress = track.cum[s.car.lastIndex] + 2 * track.length;
      }
      field[0].progress = 3 * track.length + 12;
      field[0].finished = true;
      field[0].finishTime = 184.0;
      global.StormRace.finishRace(race);
      game.flash = 0.1;
      game.autoGas = false;
    }
    game.shotName = name;
  }

  /* Valid shot names, in the order the screenshots ship. */
  function shotNames() { return ['start', 'cover', 'action', 'finish']; }

  function readShotParam() {
    try {
      var m = window.location.search.match(/[?&]shot=([a-z]+)/);
      return m ? m[1] : null;
    } catch (e) {
      return null;
    }
  }

  global.StormShots = {
    applyShot: applyShot,
    readShotParam: readShotParam,
    shotNames: shotNames,
  };
})(typeof window !== 'undefined' ? window : globalThis);
