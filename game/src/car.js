/* Thunderstorm Highway GP — car.js
   The 8-car field. The player drives a yellow sport coupe with a sharp
   silhouette; each rival gets its own colour and body shape (hatchback,
   sedan, pickup, van, open-wheeler, estate, muscle car) so the field reads
   as 8 different cars, not 8 copies. Drawing is top-down canvas only. */

(function (global) {
  'use strict';

  var RIVALS = [
    { name: 'VOLT',   color: '#22d3ee', dark: '#0e7490', body: 'hatch',  top: 0.98, grip: 1.00 },
    { name: 'EMBER',  color: '#f97316', dark: '#9a3412', body: 'sedan',  top: 1.02, grip: 0.99 },
    { name: 'IVY',    color: '#4ade80', dark: '#166534', body: 'estate', top: 0.96, grip: 1.01 },
    { name: 'MAGENTA',color: '#e879f9', dark: '#86198f', body: 'muscle', top: 1.04, grip: 0.97 },
    { name: 'FROST',  color: '#e2e8f0', dark: '#64748b', body: 'open',   top: 1.06, grip: 1.00 },
    { name: 'ORCHID', color: '#a78bfa', dark: '#5b21b6', body: 'pickup', top: 0.94, grip: 1.02 },
    { name: 'CRIMSON',color: '#ef4444', dark: '#7f1d1d', body: 'van',    top: 0.92, grip: 0.98 },
  ];

  var PLAYER = {
    name: 'YOU', color: '#facc15', dark: '#a16207', body: 'coupe', top: 1.0, grip: 1.0,
  };

  function makeRacer(def, slot) {
    return {
      def: def,
      slot: slot,
      isPlayer: slot === 0,
      car: null,              /* StormPhysics state, attached by race.js */
      lateral: 0,             /* AI racing-line offset, px */
      lap: 1,
      progress: 0,            /* total distance along the track */
      lapStart: 0,
      lapTimes: [],
      bestLap: null,
      finished: false,
      finishTime: null,
      position: slot + 1,
    };
  }

  function buildField() {
    var field = [makeRacer(PLAYER, 0)];
    for (var i = 0; i < RIVALS.length; i++) field.push(makeRacer(RIVALS[i], i + 1));
    return field;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  /* Draw one car top-down at its state. Length ~38px, width ~20px.
     body shapes differ: coupe (sleek + spoiler), hatch (short tail),
     sedan (long roof), estate (long roof + rack), muscle (hood scoop),
     open (exposed wheels + narrow body), pickup (open bed), van (tall box). */
  function drawCar(ctx, racer) {
    var car = racer.car;
    if (!car) return;
    var def = racer.def;
    var L = 38, W = 20;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle + car.slip * 0.4);
    /* Soft shadow on the wet asphalt. */
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -L / 2 + 2, -W / 2 + 3, L, W, 7);
    ctx.fill();
    /* Headlight beams in the rain (front = +x). */
    var beam = ctx.createLinearGradient(L / 2, 0, L / 2 + 64, 0);
    beam.addColorStop(0, 'rgba(255,244,180,0.30)');
    beam.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(L / 2, -7);
    ctx.lineTo(L / 2 + 64, -16);
    ctx.lineTo(L / 2 + 64, 16);
    ctx.lineTo(L / 2, 7);
    ctx.closePath();
    ctx.fill();
    /* Body. */
    ctx.fillStyle = def.color;
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.5;
    if (def.body === 'open') {
      roundRect(ctx, -L / 2 + 4, -W / 2 + 3, L - 8, W - 6, 6);
    } else if (def.body === 'van') {
      roundRect(ctx, -L / 2, -W / 2 - 1, L, W + 2, 5);
    } else {
      roundRect(ctx, -L / 2, -W / 2, L, W, 7);
    }
    ctx.fill();
    ctx.stroke();
    /* Roof / cabin glass, placed per body so silhouettes differ. */
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    if (def.body === 'coupe') {
      roundRect(ctx, -6, -7, 15, 14, 5);            /* swept cabin */
      ctx.fillStyle = def.dark;                       /* rear spoiler */
      ctx.fillRect(-L / 2 - 2, -W / 2 - 1, 4, W + 2);
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(8, -6, 3, 12);                    /* hood vent */
    } else if (def.body === 'hatch') {
      roundRect(ctx, -9, -7, 13, 14, 4);
    } else if (def.body === 'sedan') {
      roundRect(ctx, -10, -7, 18, 14, 4);
    } else if (def.body === 'estate') {
      roundRect(ctx, -13, -7, 22, 14, 4);
      ctx.fillStyle = def.dark;
      ctx.fillRect(-L / 2 + 1, -2, 5, 4);            /* roof rack */
    } else if (def.body === 'muscle') {
      roundRect(ctx, -8, -7, 14, 14, 4);
      ctx.fillStyle = def.dark;
      ctx.fillRect(4, -4, 8, 8);                     /* hood scoop */
    } else if (def.body === 'open') {
      roundRect(ctx, -4, -5, 10, 10, 4);             /* cockpit */
      ctx.fillStyle = '#0f172a';                     /* exposed wheels */
      ctx.fillRect(-L / 2 - 1, -W / 2 - 2, 7, 4);
      ctx.fillRect(-L / 2 - 1, W / 2 - 2, 7, 4);
      ctx.fillRect(L / 2 - 6, -W / 2 - 2, 7, 4);
      ctx.fillRect(L / 2 - 6, W / 2 - 2, 7, 4);
    } else if (def.body === 'pickup') {
      roundRect(ctx, 2, -7, 11, 14, 4);              /* cab forward */
      ctx.strokeStyle = def.dark;
      ctx.strokeRect(-L / 2 + 2, -7, 12, 14);        /* open bed */
    } else if (def.body === 'van') {
      roundRect(ctx, -12, -7, 24, 14, 3);
      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.fillRect(8, -7, 6, 14);                    /* windshield band */
    }
    /* Headlights + tail lights. */
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(L / 2 - 2, -W / 2 + 2, 3, 4);
    ctx.fillRect(L / 2 - 2, W / 2 - 6, 3, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-L / 2 - 1, -W / 2 + 2, 3, 4);
    ctx.fillRect(-L / 2 - 1, W / 2 - 6, 3, 4);
    /* Player marker: white ring so the yellow coupe is findable. */
    if (racer.isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    /* YOU tag in screen space, never rotated with the car. */
    if (racer.isPlayer) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', car.x, car.y - 30);
    }
  }

  /* Short label drawn under a rival in the results list: name + body. */
  function racerLabel(racer) {
    return racer.def.name + ' · ' + racer.def.body;
  }

  global.StormCar = {
    PLAYER: PLAYER,
    RIVALS: RIVALS,
    buildField: buildField,
    drawCar: drawCar,
    racerLabel: racerLabel,
  };
})(typeof window !== 'undefined' ? window : globalThis);
