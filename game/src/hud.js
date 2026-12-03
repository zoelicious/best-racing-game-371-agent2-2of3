/* Thunderstorm Highway GP — hud.js
   Every screen's interface, one design system: dark translucent panels,
   amber accents, one font stack, big numbers for LAP / SPEED / POSITION.
   The HUD is drawn on the same canvas as the game so it is in every
   screenshot: LAP x/3, SPEED km/h, POS x/8, BEST LAP, a live minimap with
   the whole track outline, and the controls hint. */

(function (global) {
  'use strict';

  var FONT = 'sans-serif';
  var PANEL = 'rgba(8,15,30,0.72)';
  var PANEL_EDGE = 'rgba(250,204,21,0.55)';
  var TEXT = '#f8fafc';
  var DIM = '#94a3b8';
  var AMBER = '#facc15';

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = PANEL;
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function drawTopBar(ctx, race) {
    var player = race.field[0];
    var car = player.car;
    ctx.fillStyle = 'rgba(5,10,22,0.82)';
    ctx.fillRect(0, 0, 1280, 66);
    ctx.fillStyle = AMBER;
    ctx.fillRect(0, 66, 1280, 3);

    /* LAP — big, left. */
    ctx.textAlign = 'left';
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 30px ' + FONT;
    var lapText = 'LAP ' + Math.min(player.lap, 3) + '/3';
    ctx.fillText(lapText, 18, 42);
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('THUNDERSTORM HIGHWAY GP', 18, 58);

    /* SPEED — big, centre. */
    ctx.textAlign = 'center';
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText(global.StormPhysics.speedKmh(car.speed) + '', 640, 42);
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillStyle = AMBER;
    ctx.fillText('km/h', 640, 58);

    /* POSITION + BEST LAP — right. */
    ctx.textAlign = 'right';
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText('P' + player.position + '/8', 1262, 42);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('BEST  ' + global.StormRace.formatTime(player.bestLap), 1262, 58);
    ctx.textAlign = 'left';

    /* Race clock under the bar, centre. */
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText(global.StormRace.formatTime(race.time), 640, 84);
    ctx.textAlign = 'left';
  }

  function drawMinimap(ctx, race) {
    var track = race.track;
    var x0 = 1064, y0 = 586, w = 196, h = 118;
    panel(ctx, x0, y0, w, h);
    ctx.fillStyle = DIM;
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillText('TRACK', x0 + 8, y0 + 14);
    var sx = (w - 16) / track.width;
    var sy = (h - 24) / track.height;
    var s = Math.min(sx, sy);
    var ox = x0 + 8 + ((w - 16) - track.width * s) / 2;
    var oy = y0 + 18 + ((h - 24) - track.height * s) / 2;
    ctx.strokeStyle = 'rgba(148,163,184,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var i = 0; i <= track.points.length; i++) {
      var p = track.points[i % track.points.length];
      var px = ox + p[0] * s;
      var py = oy + p[1] * s;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    /* Start line tick on the minimap. */
    var sp = track.points[0];
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + sp[0] * s - 4, oy + sp[1] * s);
    ctx.lineTo(ox + sp[0] * s + 4, oy + sp[1] * s);
    ctx.stroke();
    /* Dots: rivals dim, player bright amber. */
    for (var j = 0; j < race.field.length; j++) {
      var r = race.field[j];
      if (!r.car) continue;
      ctx.fillStyle = r.isPlayer ? AMBER : r.def.color;
      ctx.beginPath();
      ctx.arc(ox + r.car.x * s, oy + r.car.y * s, r.isPlayer ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawControlsHint(ctx) {
    panel(ctx, 16, 668, 330, 36);
    ctx.fillStyle = TEXT;
    ctx.font = '12px ' + FONT;
    ctx.fillText('↑/W gas   ↓/S brake   ← → steer   SPACE drift', 28, 682);
    ctx.fillStyle = DIM;
    ctx.fillText('ENTER start · P pause · M mute', 28, 697);
  }

  function drawWarnings(ctx, race) {
    var car = race.field[0].car;
    if (!car) return;
    if (car.hydro > 0) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px ' + FONT;
      ctx.fillStyle = Math.floor(race.time * 8) % 2 === 0 ? '#facc15' : '#fff';
      ctx.fillText('⚠ HYDROPLANING — EASE OFF!', 640, 116);
      ctx.textAlign = 'left';
    } else if (car.offroad && race.phase === 'racing') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('OFF THE HIGHWAY — BACK ON THE ASPHALT!', 640, 112);
      ctx.textAlign = 'left';
    }
    if (race.phase === 'racing') {
      var gap = global.StormRace.gapToAhead(race, race.field[0]);
      if (gap != null && race.field[0].position > 1) {
        ctx.textAlign = 'center';
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = DIM;
        ctx.fillText('GAP AHEAD +' + gap.toFixed(1) + 's', 640, 100);
        ctx.textAlign = 'left';
      }
    }
  }

  function drawCountdown(ctx, race) {
    if (race.phase !== 'countdown') return;
    var cx = 640, cy = 300;
    /* Three lights + GO. */
    for (var i = 0; i < 3; i++) {
      var lit = race.countShown <= 3 - i;
      ctx.beginPath();
      ctx.arc(cx - 90 + i * 90, cy - 70, 34, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ef4444' : 'rgba(30,41,59,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(248,250,252,0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = 'rgba(239,68,68,0.35)';
        ctx.beginPath();
        ctx.arc(cx - 90 + i * 90, cy - 70, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillStyle = '#fff';
    var label = race.countShown > 0 ? String(race.countShown) : 'GO!';
    ctx.fillText(label, cx, cy + 70);
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillStyle = AMBER;
    ctx.fillText('HOLD  ↑  TO LAUNCH', cx, cy + 108);
    ctx.textAlign = 'left';
  }

  function drawTitle(ctx) {
    ctx.fillStyle = 'rgba(5,10,22,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('THUNDERSTORM', 640, 250);
    ctx.fillText('HIGHWAY GP', 640, 322);
    ctx.fillStyle = TEXT;
    ctx.font = '20px ' + FONT;
    ctx.fillText('8 cars · 3 laps · one flooded highway · no mercy from the sky', 640, 366);
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillStyle = '#fff';
    var blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS  ENTER  TO  RACE', 640, 440);
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('↑/W gas · ↓/S brake · ←/→ steer · SPACE drift (handbrake) · P pause · M mute', 640, 480);
    ctx.fillText('Puddles steal your grip — lift off the gas and ride them out.', 640, 506);
    ctx.textAlign = 'left';
  }

  function drawResults(ctx, race) {
    ctx.fillStyle = 'rgba(5,10,22,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    var x = 390, y = 110, w = 500, h = 500;
    panel(ctx, x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText('RACE COMPLETE', 640, y + 52);
    var player = race.field[0];
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('YOU FINISHED  P' + player.position + '  OF  8', 640, y + 92);
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('BEST LAP  ' + global.StormRace.formatTime(player.bestLap) +
      '    ·    TOTAL  ' + global.StormRace.formatTime(player.finishTime), 640, y + 118);
    ctx.textAlign = 'left';
    var rowY = y + 150;
    for (var i = 0; i < race.results.length; i++) {
      var r = race.results[i];
      var ry = rowY + i * 34;
      if (r.isPlayer) {
        ctx.fillStyle = 'rgba(250,204,21,0.18)';
        ctx.fillRect(x + 12, ry - 20, w - 24, 30);
      }
      ctx.fillStyle = r.isPlayer ? AMBER : TEXT;
      ctx.font = 'bold 16px ' + FONT;
      ctx.fillText('P' + r.position, x + 28, ry);
      ctx.fillStyle = r.isPlayer ? '#fff' : DIM;
      ctx.font = '15px ' + FONT;
      ctx.fillText((r.isPlayer ? 'YOU — yellow coupe' : r.name), x + 90, ry);
      ctx.textAlign = 'right';
      ctx.fillText(global.StormRace.formatTime(r.bestLap), x + w - 28, ry);
      ctx.textAlign = 'left';
    }
    ctx.textAlign = 'center';
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('ENTER — race again', 640, y + h - 24);
    ctx.textAlign = 'left';
  }

  /* Big centre banner when a lap ticks over or the final lap starts. */
  function drawLapBanner(ctx, text, sub, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.textAlign = 'center';
    ctx.font = 'bold 52px ' + FONT;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(5,10,22,0.8)';
    ctx.lineWidth = 8;
    ctx.strokeText(text, 640, 320);
    ctx.fillText(text, 640, 320);
    if (sub) {
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillStyle = AMBER;
      ctx.fillText(sub, 640, 352);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawPaused(ctx) {
    ctx.fillStyle = 'rgba(5,10,22,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('PAUSED', 640, 350);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('P — resume', 640, 386);
    ctx.textAlign = 'left';
  }

  global.StormHud = {
    drawTopBar: drawTopBar,
    drawMinimap: drawMinimap,
    drawControlsHint: drawControlsHint,
    drawWarnings: drawWarnings,
    drawCountdown: drawCountdown,
    drawTitle: drawTitle,
    drawResults: drawResults,
    drawPaused: drawPaused,
    drawLapBanner: drawLapBanner,
  };
})(typeof window !== 'undefined' ? window : globalThis);
