/* Thunderstorm Highway GP — race.js
   The race itself: countdown lights, 3 laps, lap timing, live positions for
   all 8 cars, and the finish. Progress is distance travelled along the
   centreline, unwrapped across the start line, so a lap counts only when a
   car really drives the whole loop. */

(function (global) {
  'use strict';

  var TOTAL_LAPS = 3;
  var COUNTDOWN = 3.2;           /* seconds of lights before GO */

  function formatTime(t) {
    if (t == null || !isFinite(t)) return '--:--.--';
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  /* Gap to the car ahead, in seconds of track distance at current speed. */
  function gapToAhead(race, racer) {
    var ahead = null;
    for (var i = 0; i < race.field.length; i++) {
      var r = race.field[i];
      if (r.position === racer.position - 1) ahead = r;
    }
    if (!ahead) return null;
    var speed = Math.max(60, Math.abs(racer.car.speed));
    return (ahead.progress - racer.progress) / speed;
  }

  function makeRace(track, field) {
    var race = {
      track: track,
      field: field,
      phase: 'title',            /* title | countdown | racing | finished */
      time: 0,                   /* race clock, runs from GO */
      countdownT: 0,
      countShown: 3,
      results: null,
      winner: null,
    };
    resetGrid(race);
    return race;
  }

  function resetGrid(race) {
    var track = race.track;
    for (var i = 0; i < race.field.length; i++) {
      var racer = race.field[i];
      var slot = global.StormTrack.gridSlot(track, i);
      racer.car = global.StormPhysics.makeCarState(slot.x, slot.y, slot.angle);
      racer.car.lastIndex = slot.index;
      racer.lap = 1;
      racer.progress = 0;
      racer.lapStart = 0;
      racer.lapTimes = [];
      racer.bestLap = null;
      racer.finished = false;
      racer.finishTime = null;
      racer.position = i + 1;
      racer.lateral = (i % 2 === 0 ? -1 : 1) * (14 + (i * 9) % 28);
    }
    race.time = 0;
    race.countdownT = 0;
    race.countShown = 3;
    race.results = null;
    race.winner = null;
  }

  function startCountdown(race) {
    resetGrid(race);
    race.phase = 'countdown';
    race.countdownT = COUNTDOWN;
    race.countShown = 3;
  }

  /* Advance one racer's progress by unwrapping the nearest-sample index. */
  function advanceProgress(race, racer) {
    var track = race.track;
    var car = racer.car;
    var near = global.StormTrack.nearestSample(track, car.x, car.y);
    var n = track.points.length;
    var delta = near.index - car.lastIndex;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    /* Ignore wild jumps (a bad lookup after a collision) so laps stay honest. */
    if (Math.abs(delta) > 40) delta = 0;
    var step = delta * (track.length / n);
    car.distance += step;
    car.lastIndex = near.index;
    racer.progress += step;

    /* Lap line: progress crosses a whole loop length. */
    var lapFloat = racer.progress / track.length;
    var lapNow = Math.floor(lapFloat) + 1;
    if (lapNow > racer.lap) {
      var lapTime = race.time - racer.lapStart;
      /* A real lap here takes ~12–18 s; under 8 s is a false crossing. */
      if (lapTime > 8 && lapTime < 600) {
        racer.lapTimes.push(lapTime);
        if (racer.bestLap == null || lapTime < racer.bestLap) racer.bestLap = lapTime;
      }
      racer.lapStart = race.time;
      racer.lap = lapNow;
    }
    return near;
  }

  function updatePositions(race) {
    var sorted = race.field.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    for (var i = 0; i < sorted.length; i++) sorted[i].position = i + 1;
    return sorted;
  }

  function finishRace(race) {
    race.phase = 'finished';
    var sorted = updatePositions(race);
    race.results = sorted.map(function (r) {
      return {
        position: r.position,
        name: r.def.name,
        isPlayer: r.isPlayer,
        bestLap: r.bestLap,
        totalTime: r.finished ? r.finishTime : null,
        lapTimes: r.lapTimes.slice(),
      };
    });
    race.winner = sorted[0];
  }

  /* Called every frame by main.js while racing. */
  function tickRace(race, dt) {
    if (race.phase === 'countdown') {
      race.countdownT -= dt;
      /* Clamp: the lights only ever show 3, 2, 1 (never a stray 4). */
      race.countShown = Math.max(0, Math.min(3, Math.ceil(race.countdownT)));
      if (race.countdownT <= 0) {
        race.phase = 'racing';
        race.time = 0;
      }
      return;
    }
    if (race.phase !== 'racing') return;
    race.time += dt;
    var player = race.field[0];
    for (var i = 0; i < race.field.length; i++) {
      var racer = race.field[i];
      if (racer.finished) continue;
      advanceProgress(race, racer);
      if (racer.lap > TOTAL_LAPS) {
        racer.finished = true;
        racer.finishTime = race.time;
      }
    }
    updatePositions(race);
    if (player.finished) finishRace(race);
  }

  global.StormRace = {
    TOTAL_LAPS: TOTAL_LAPS,
    makeRace: makeRace,
    resetGrid: resetGrid,
    startCountdown: startCountdown,
    advanceProgress: advanceProgress,
    updatePositions: updatePositions,
    tickRace: tickRace,
    finishRace: finishRace,
    formatTime: formatTime,
    gapToAhead: gapToAhead,
  };
})(typeof window !== 'undefined' ? window : globalThis);
