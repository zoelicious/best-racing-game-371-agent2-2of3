/* Thunderstorm Highway GP — render.js
   The stormy highway scene, top-down: dark wet fields around the loop,
   a two-lane highway with a glowing centre line, dashed lane marks, chevron
   arrows, reflective puddles, skid marks, tyre spray, rain streaks, a
   lightning flash that lights the whole frame, and a wiper sweeping the
   lens. Nothing here needs sound to read — speed shows in spray and streaks. */

(function (global) {
  'use strict';

  var W = 1280, H = 720;

  /* Deterministic rain so screenshot presets are stable frame to frame. */
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRain(count, seed) {
    var rnd = mulberry32(seed);
    var drops = [];
    for (var i = 0; i < count; i++) {
      drops.push({
        x: rnd() * W, y: rnd() * H,
        len: 14 + rnd() * 18, speed: 620 + rnd() * 420,
        slant: -0.22 - rnd() * 0.12,
      });
    }
    return drops;
  }

  function drawGround(ctx, track, time) {
    /* Storm sky gradient over the whole frame, then dark wet grass. */
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1e293b');
    sky.addColorStop(0.5, '#16233a');
    sky.addColorStop(1, '#0f1a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    /* Distant city glow on the horizon edges. */
    var glow = ctx.createRadialGradient(1120, 60, 10, 1120, 60, 320);
    glow.addColorStop(0, 'rgba(250,204,21,0.10)');
    glow.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(800, 0, 480, 380);
    var glow2 = ctx.createRadialGradient(120, 660, 10, 120, 660, 300);
    glow2.addColorStop(0, 'rgba(34,211,238,0.08)');
    glow2.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 360, 420, 360);
    /* Wet grass texture: faint darker patches. */
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (var i = 0; i < 26; i++) {
      var px = ((i * 379) % W + 40) % W;
      var py = ((i * 251) % H + 30) % H;
      ctx.beginPath();
      ctx.ellipse(px, py, 46 + (i % 5) * 12, 22 + (i % 3) * 8, (i % 7) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    /* A few roadside trees and lamps for scale, kept clear of the asphalt. */
    drawRoadside(ctx, track, time);
  }

  function drawRoadside(ctx, track, time) {
    /* Lamp posts along the outside of the loop, glowing in the rain. */
    for (var i = 0; i < track.points.length; i += 52) {
      var p = track.points[i];
      var h = track.heading[i];
      var lx = p[0] + Math.cos(h + Math.PI / 2) * (track.roadHalf + 34);
      var ly = p[1] + Math.sin(h + Math.PI / 2) * (track.roadHalf + 34);
      if (lx < 12 || lx > W - 12 || ly < 80 || ly > H - 12) continue;
      ctx.fillStyle = '#334155';
      ctx.fillRect(lx - 2, ly - 2, 4, 4);
      var lamp = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
      lamp.addColorStop(0, 'rgba(254,240,138,0.5)');
      lamp.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    /* Dark pine silhouettes outside the loop. */
    ctx.fillStyle = '#0b1526';
    for (var j = 0; j < 14; j++) {
      var tx = 60 + ((j * 173) % 1160);
      var ty = 96 + ((j * 97) % 520);
      var near = global.StormTrack.nearestSample(track, tx, ty);
      if (near.dist < track.roadHalf + 40) continue;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 16);
      ctx.lineTo(tx - 11, ty + 10);
      ctx.lineTo(tx + 11, ty + 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawHighway(ctx, track, time) {
    var pts = track.points;
    /* Shoulder, then asphalt, then a wet sheen down the middle. */
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3f4a5c';
    ctx.lineWidth = (track.roadHalf + track.shoulder) * 2;
    ctx.beginPath();
    for (var i = 0; i <= pts.length; i++) {
      var p = pts[i % pts.length];
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#232d3d';
    ctx.lineWidth = track.roadHalf * 2;
    ctx.stroke();
    /* Wet centre sheen. */
    ctx.strokeStyle = 'rgba(148,163,184,0.10)';
    ctx.lineWidth = track.roadHalf * 1.2;
    ctx.stroke();
    /* Edge lines, amber on the outside, white inside. */
    ctx.strokeStyle = 'rgba(250,204,21,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var j = 0; j <= pts.length; j++) {
      var q = pts[j % pts.length];
      var h = track.heading[j % pts.length];
      var ex = q[0] + Math.cos(h + Math.PI / 2) * (track.roadHalf - 4);
      var ey = q[1] + Math.sin(h + Math.PI / 2) * (track.roadHalf - 4);
      if (j === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.beginPath();
    for (var k = 0; k <= pts.length; k++) {
      var r = pts[k % pts.length];
      var h2 = track.heading[k % pts.length];
      var ix = r[0] - Math.cos(h2 + Math.PI / 2) * (track.roadHalf - 4);
      var iy = r[1] - Math.sin(h2 + Math.PI / 2) * (track.roadHalf - 4);
      if (k === 0) ctx.moveTo(ix, iy); else ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.stroke();
    /* Dashed centre line. */
    ctx.strokeStyle = 'rgba(250,204,21,0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 30]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    for (var m = 0; m <= pts.length; m++) {
      var s = pts[m % pts.length];
      if (m === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    drawStartLine(ctx, track);
    drawPuddles(ctx, track, time);
  }

  function drawStartLine(ctx, track) {
    var p = track.points[0];
    var h = track.heading[0];
    var nx = Math.cos(h + Math.PI / 2);
    var ny = Math.sin(h + Math.PI / 2);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    /* Checkered finish line across the road. */
    var half = track.roadHalf;
    var cell = 10;
    for (var row = -1; row < 2; row++) {
      for (var col = 0; col < Math.floor((half * 2) / cell); col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-6 + row * 12, -half + col * cell, 12, cell);
      }
    }
    ctx.restore();
    /* FINISH gantry banner above the line. */
    ctx.save();
    ctx.translate(p[0] + nx * 0, p[1] + ny * 0);
    ctx.rotate(h);
    ctx.fillStyle = 'rgba(5,10,22,0.85)';
    ctx.fillRect(-58, -track.roadHalf - 26, 116, 18);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ FINISH ★', 0, -track.roadHalf - 13);
    ctx.restore();
  }

  function drawPuddles(ctx, track, time) {
    for (var i = 0; i < track.puddles.length; i++) {
      var p = track.puddles[i];
      var wob = 1 + Math.sin(time * 2 + i * 1.7) * 0.05;
      var grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r * wob);
      grad.addColorStop(0, 'rgba(125,180,220,0.55)');
      grad.addColorStop(0.7, 'rgba(90,140,190,0.35)');
      grad.addColorStop(1, 'rgba(90,140,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * wob, p.r * 0.62 * wob, 0.3, 0, Math.PI * 2);
      ctx.fill();
      /* Rain rings on the standing water. */
      ctx.strokeStyle = 'rgba(226,232,240,0.35)';
      ctx.lineWidth = 1;
      for (var r = 0; r < 3; r++) {
        /* Guard the radius: a negative or zero ring throws in canvas. */
        var rr = Math.max(1, ((time * 22 + r * 17 + i * 9) % p.r));
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rr, rr * 0.62, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawSkids(ctx, marks) {
    ctx.strokeStyle = 'rgba(10,10,14,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      ctx.globalAlpha = Math.max(0, m.life);
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpray(ctx, particles) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life) * 0.55;
      ctx.fillStyle = p.color || '#cbd5e1';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRain(ctx, drops, dt) {
    ctx.strokeStyle = 'rgba(186,210,235,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      d.y += d.speed * dt;
      d.x += d.slant * d.speed * dt;
      if (d.y > H + 20) { d.y = -20; d.x = Math.random() * W; }
      if (d.x < -20) d.x = W + 10;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.slant * d.len, d.y + d.len);
    }
    ctx.stroke();
  }

  /* Lightning: a white-blue wash over the frame + a jagged bolt in the sky. */
  function drawLightning(ctx, flash, time) {
    if (flash <= 0.01) return;
    ctx.fillStyle = 'rgba(190,215,255,' + (flash * 0.28).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
    if (flash > 0.35) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (flash * 0.9).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      var bx = 300 + Math.sin(time * 0.7) * 120;
      var by = 0;
      ctx.moveTo(bx, by);
      var seg = 0;
      while (by < 210) {
        bx += (Math.sin(seg * 12.3 + time) * 26);
        by += 26 + (seg % 3) * 8;
        ctx.lineTo(bx, by);
        seg++;
      }
      ctx.stroke();
    }
  }

  /* Wiper: a short blade stub pivoting from below the bottom edge, plus the
     faint cleared wedge it sweeps. Short on purpose — a long blade across
     the frame reads as a crack in a still screenshot, not as a wiper. */
  function drawWiper(ctx, sweep) {
    if (sweep == null) return;
    var px = 640, py = 830;
    var ang = -Math.PI / 2 + (sweep - 0.5) * 1.7;
    var len = 170;
    ctx.save();
    ctx.strokeStyle = 'rgba(10,15,25,0.45)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    ctx.stroke();
    /* Cleared streak behind the blade: a wide, very faint wedge. */
    ctx.fillStyle = 'rgba(190,215,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 560, ang - 0.35, ang, false);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* Rain splash rings where drops hit the asphalt, outside the puddles. */
  function drawSplashes(ctx, splashes) {
    ctx.strokeStyle = 'rgba(203,225,245,0.4)';
    ctx.lineWidth = 1;
    for (var i = 0; i < splashes.length; i++) {
      var s = splashes[i];
      ctx.globalAlpha = Math.max(0, s.life) * 0.6;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* Speed lines at the frame edges when the player is flat out. */
  function drawSpeedLines(ctx, speedNorm) {
    if (speedNorm < 0.75) return;
    var a = (speedNorm - 0.75) * 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var y = (i * 73 + 31) % H;
      ctx.moveTo(0, y);
      ctx.lineTo(46, y);
      ctx.moveTo(W, y + 20);
      ctx.lineTo(W - 46, y + 20);
    }
    ctx.stroke();
  }

  global.StormRender = {
    W: W,
    H: H,
    makeRain: makeRain,
    drawGround: drawGround,
    drawHighway: drawHighway,
    drawSkids: drawSkids,
    drawSpray: drawSpray,
    drawRain: drawRain,
    drawLightning: drawLightning,
    drawWiper: drawWiper,
    drawSpeedLines: drawSpeedLines,
    drawSplashes: drawSplashes,
  };
})(typeof window !== 'undefined' ? window : globalThis);
