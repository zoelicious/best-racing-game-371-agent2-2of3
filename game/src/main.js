/* Thunderstorm Highway GP — main.js
   Frame loop and wiring: builds the track, the 8-car field and the race,
   steps physics and AI, spawns spray/skid/splash particles, schedules
   lightning and the wiper, drives the synth audio, and draws the scene +
   HUD in order. Also owns pause, the lap banner, and the shot presets. */

(function () {
  'use strict';

  var W = 1280, H = 720;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var track = globalThis.StormTrack.buildTrack();
  var field = globalThis.StormCar.buildField();
  var race = globalThis.StormRace.makeRace(track, field);
  var input = globalThis.StormInput.makeInput();
  var rain = globalThis.StormRender.makeRain(220, 20261203);
  var particles = [];   /* tyre spray */
  var skids = [];       /* drift marks, fade slowly */
  var splashes = [];    /* rain rings on the asphalt */
  var game = {
    race: race,
    flash: 0,
    autoGas: false,
    shotName: null,
    paused: false,
    time: 0,
    lightningIn: 5 + Math.random() * 6,
    wiperT: 0,
    banner: null,        /* {text, sub, alpha} */
    lastLap: 1,
    lastCount: 3,
    finishedFanfare: false,
    touch: null,
  };

  globalThis.StormInput.attachInput(input, function () {
    globalThis.StormAudio.ensureAudio();
  });
  if ('ontouchstart' in window) {
    game.touch = globalThis.StormInput.bindTouchButtons(input, globalThis.StormInput.touchZones());
    canvas.addEventListener('pointerdown', function (e) {
      var r = canvas.getBoundingClientRect();
      var x = (e.clientX - r.left) * (W / r.width);
      var y = (e.clientY - r.top) * (H / r.height);
      game.touch.pointerdown(x, y, e.pointerId);
    });
    canvas.addEventListener('pointerup', function (e) {
      game.touch.pointerup(e.pointerId);
    });
  }

  var shot = globalThis.StormShots.readShotParam();
  if (shot) globalThis.StormShots.applyShot(game, shot);

  function surfaceAt(car) {
    var near = globalThis.StormTrack.nearestSample(track, car.x, car.y);
    return {
      offroad: near.dist > track.roadHalf + track.shoulder,
      puddle: globalThis.StormTrack.puddleAt(track, car.x, car.y),
      near: near,
    };
  }

  function spawnSpray(car) {
    if (car.spray < 0.15 || particles.length > 420) return;
    var back = -20;
    var bx = car.x + Math.cos(car.angle) * back;
    var by = car.y + Math.sin(car.angle) * back;
    for (var s = -1; s <= 1; s += 2) {
      var ox = -Math.sin(car.angle) * 8 * s;
      var oy = Math.cos(car.angle) * 8 * s;
      particles.push({
        x: bx + ox, y: by + oy,
        vx: -Math.cos(car.angle) * 60 + (Math.random() - 0.5) * 90,
        vy: -Math.sin(car.angle) * 60 + (Math.random() - 0.5) * 90,
        life: 0.5 + Math.random() * 0.4,
        size: 2 + Math.random() * 4 * car.spray,
        color: car.spray > 0.8 ? '#dbeafe' : '#94a3b8',
      });
    }
  }

  function spawnSkid(car) {
    if (!car.drifting || skids.length > 300) return;
    var bx = car.x - Math.cos(car.angle) * 16;
    var by = car.y - Math.sin(car.angle) * 16;
    skids.push({
      x1: bx - Math.sin(car.angle) * 8, y1: by + Math.cos(car.angle) * 8,
      x2: bx - Math.sin(car.angle) * 8 - Math.cos(car.angle) * 6,
      y2: by + Math.cos(car.angle) * 8 - Math.sin(car.angle) * 6,
      life: 1,
    });
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.6;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (var j = skids.length - 1; j >= 0; j--) {
      skids[j].life -= dt * 0.12;
      if (skids[j].life <= 0) skids.splice(j, 1);
    }
    for (var k = splashes.length - 1; k >= 0; k--) {
      var s = splashes[k];
      s.r += dt * 26;
      s.life -= dt * 1.4;
      if (s.life <= 0) splashes.splice(k, 1);
    }
    if (splashes.length < 24 && Math.random() < 0.5) {
      splashes.push({
        x: 40 + Math.random() * (W - 80),
        y: 90 + Math.random() * (H - 120),
        r: 3, life: 0.8,
      });
    }
  }

  function step(dt) {
    game.time += dt;
    /* Lightning: random strike every 6–14 s, flash + delayed thunder. */
    game.lightningIn -= dt;
    if (game.lightningIn <= 0) {
      game.flash = 1;
      game.lightningIn = 6 + Math.random() * 8;
      globalThis.StormAudio.thunder();
    }
    game.flash = Math.max(0, game.flash - dt * 1.0);
    /* Wiper: one sweep every 4.5 s. */
    game.wiperT = (game.wiperT + dt) % 4.5;

    /* Global keys. */
    if (globalThis.StormInput.wasPressed(input, 'enter')) {
      globalThis.StormAudio.ensureAudio();
      if (race.phase === 'title' || race.phase === 'finished') {
        game.finishedFanfare = false;
        globalThis.StormRace.startCountdown(race);
        game.lastLap = 1;
        game.lastCount = 3;
      }
    }
    if (globalThis.StormInput.wasPressed(input, 'p')) {
      if (race.phase === 'racing' || race.phase === 'countdown') game.paused = !game.paused;
    }
    if (globalThis.StormInput.wasPressed(input, 'm')) {
      globalThis.StormAudio.toggleMute();
    }
    if (game.paused) return;

    /* Countdown beeps on each light change. */
    if (race.phase === 'countdown') {
      var shown = race.countShown;
      if (shown !== game.lastCount) {
        game.lastCount = shown;
        globalThis.StormAudio.countBeep(shown <= 0);
      }
    }
    var wasRacing = race.phase === 'racing';
    globalThis.StormRace.tickRace(race, dt);

    if (race.phase === 'racing') {
      /* Player. */
      var player = field[0];
      var drive = game.autoGas
        ? globalThis.StormOpponents.driveRival(track, player, player.progress, dt)
        : globalThis.StormInput.readDrive(input);
      var ps = surfaceAt(player.car);
      var wasHydro = player.car.hydro > 0;
      globalThis.StormPhysics.stepCar(player.car, drive, ps, dt);
      if (player.car.hydro > 0 && !wasHydro) globalThis.StormAudio.sprayHiss();
      spawnSpray(player.car);
      spawnSkid(player.car);
      /* Rivals. */
      globalThis.StormOpponents.wanderLines(field, game.time);
      for (var i = 1; i < field.length; i++) {
        var r = field[i];
        if (r.finished) {
          globalThis.StormOpponents.settleFinish(r, dt);
          continue;
        }
        var ri = globalThis.StormOpponents.driveRival(track, r, player.progress, dt);
        var rs = surfaceAt(r.car);
        globalThis.StormPhysics.stepCar(r.car, ri, rs, dt);
        spawnSpray(r.car);
        spawnSkid(r.car);
      }
      /* Car-to-car contact. */
      for (var a = 0; a < field.length; a++) {
        for (var b = a + 1; b < field.length; b++) {
          globalThis.StormPhysics.separateCars(field[a].car, field[b].car, 20);
        }
      }
      /* Lap banner. */
      if (player.lap !== game.lastLap) {
        game.lastLap = player.lap;
        if (player.lap <= 3) {
          game.banner = {
            text: player.lap === 3 ? 'FINAL LAP' : 'LAP ' + player.lap,
            sub: player.lap === 3 ? 'make it count' : 'best ' + globalThis.StormRace.formatTime(player.bestLap),
            alpha: 1,
          };
        }
      }
      /* Audio follows the player. */
      globalThis.StormAudio.setEngine(
        Math.abs(player.car.speed) / globalThis.StormPhysics.MAX_SPEED,
        player.car.drifting
      );
      globalThis.StormAudio.setRain(0.7);
    } else if (race.phase === 'countdown') {
      globalThis.StormAudio.setEngine(0.12, false);
    }

    if (race.phase === 'finished' && !game.finishedFanfare) {
      game.finishedFanfare = true;
      globalThis.StormAudio.fanfare();
    }
    if (game.banner) {
      game.banner.alpha -= dt * 0.5;
      if (game.banner.alpha <= 0) game.banner = null;
    }
    updateParticles(dt);
    globalThis.StormInput.clearPressed(input);
    if (wasRacing && race.phase === 'countdown') game.lastCount = 3;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    globalThis.StormRender.drawGround(ctx, track, game.time);
    globalThis.StormRender.drawHighway(ctx, track, game.time);
    globalThis.StormRender.drawSkids(ctx, skids);
    /* Cars, back to front by screen y so overlaps read correctly. */
    var ordered = field.slice().sort(function (a, b) { return a.car.y - b.car.y; });
    for (var i = 0; i < ordered.length; i++) {
      globalThis.StormCar.drawCar(ctx, ordered[i]);
    }
    globalThis.StormRender.drawSpray(ctx, particles);
    globalThis.StormRender.drawSplashes(ctx, splashes);
    var playerSpeed = Math.abs(field[0].car.speed) / globalThis.StormPhysics.MAX_SPEED;
    globalThis.StormRender.drawSpeedLines(ctx, playerSpeed);
    globalThis.StormRender.drawRain(ctx, rain, 1 / 60);
    globalThis.StormRender.drawLightning(ctx, game.flash, game.time);
    /* Wiper sweep value 0..1 across its 1.2 s pass, null when parked. */
    var wiper = null;
    if (game.wiperT < 1.2) wiper = game.wiperT / 1.2;
    globalThis.StormRender.drawWiper(ctx, wiper);

    if (race.phase === 'title') {
      globalThis.StormHud.drawTitle(ctx);
    } else {
      globalThis.StormHud.drawTopBar(ctx, race);
      globalThis.StormHud.drawMinimap(ctx, race);
      globalThis.StormHud.drawControlsHint(ctx);
      globalThis.StormHud.drawWarnings(ctx, race);
      globalThis.StormHud.drawCountdown(ctx, race);
      if (game.banner) {
        globalThis.StormHud.drawLapBanner(ctx, game.banner.text, game.banner.sub, game.banner.alpha);
      }
      if (race.phase === 'finished' && race.results) {
        globalThis.StormHud.drawResults(ctx, race);
      }
      if (game.paused) globalThis.StormHud.drawPaused(ctx);
    }
    if (game.touch) drawTouchButtons();
  }

  function drawTouchButtons() {
    var zones = globalThis.StormInput.touchZones();
    ctx.save();
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      ctx.fillStyle = 'rgba(8,15,30,0.55)';
      ctx.strokeStyle = 'rgba(248,250,252,0.6)';
      ctx.beginPath();
      ctx.roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(z.key.toUpperCase(), z.x + z.w / 2, z.y + z.h / 2 + 5);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /* Debug handle for playtests: read-only view of the live race state. */
  window.__storm = {
    race: race,
    field: field,
    game: game,
    input: input,
  };

  var last = performance.now();
  function frame(now) {
    /* Clamp both ways: a clock jump backwards must never rewind the race. */
    var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
