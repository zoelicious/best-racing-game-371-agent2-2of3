/* Thunderstorm Highway GP — audio.js
   All sound is synthesised WebAudio, no files, no network: a two-oscillator
   engine hum that follows speed, filtered-noise rain, a low thunder roll
   after each lightning flash, countdown beeps and a finish fanfare.
   Everything starts on the first key press (browsers need a gesture). */

(function (global) {
  'use strict';

  var ctx = null;
  var master = null;
  var engineOsc1 = null;
  var engineOsc2 = null;
  var engineGain = null;
  var rainGain = null;
  var muted = false;

  function ensureAudio() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);

      /* Engine: sawtooth + square an octave up, through a lowpass. */
      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc1.frequency.value = 60;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 120;
      var engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc1.start();
      engineOsc2.start();

      /* Rain: looped white noise through a highpass, quiet under the engine. */
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var rain = ctx.createBufferSource();
      rain.buffer = buf;
      rain.loop = true;
      var rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1200;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0.05;
      rain.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rain.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function setEngine(speedNorm, drifting) {
    if (!ctx || !engineOsc1) return;
    var f = 55 + speedNorm * 190 + (drifting ? 25 : 0);
    engineOsc1.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
    engineOsc2.frequency.setTargetAtTime(f * 2, ctx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.03 + speedNorm * 0.09, ctx.currentTime, 0.1);
  }

  function setRain(intensity) {
    if (!ctx || !rainGain) return;
    rainGain.gain.setTargetAtTime(0.02 + intensity * 0.05, ctx.currentTime, 0.3);
  }

  function beep(freq, dur, type, vol, when) {
    if (!ctx) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function countBeep(final) {
    if (!ctx) return;
    if (final) { beep(880, 0.5, 'sine', 0.3, 0); beep(1320, 0.4, 'sine', 0.15, 0.02); }
    else beep(440, 0.18, 'square', 0.18, 0);
  }

  /* Thunder: a burst of lowpassed noise that rumbles and fades. */
  function thunder() {
    if (!ctx) return;
    var dur = 1.6;
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (1 - i / len);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    var g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  function fanfare() {
    if (!ctx) return;
    var notes = [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++) beep(notes[i], 0.35, 'triangle', 0.25, i * 0.14);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  /* Short spray hiss when a car crosses a puddle at speed: reuse the rain
     noise shape with a quick swell so the hydroplane has a sound too. */
  function sprayHiss() {
    if (!ctx || !rainGain) return;
    var t = ctx.currentTime;
    rainGain.gain.cancelScheduledValues(t);
    rainGain.gain.setValueAtTime(0.12, t);
    rainGain.gain.linearRampToValueAtTime(0.05, t + 0.6);
  }

  global.StormAudio = {
    ensureAudio: ensureAudio,
    setEngine: setEngine,
    setRain: setRain,
    countBeep: countBeep,
    thunder: thunder,
    fanfare: fanfare,
    sprayHiss: sprayHiss,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
