/* Thunderstorm Highway GP — input.js
   Keyboard (arrows + WASD, Space drift, Enter start, P pause, M mute) and
   simple on-screen touch buttons for phones. Keys are read as a held set so
   steering and gas combine, and the first key press also unlocks audio. */

(function (global) {
  'use strict';

  function makeInput() {
    var keys = {};
    var pressed = {};   /* edge-triggered, consumed by main.js each frame */
    return {
      keys: keys,
      pressed: pressed,
      touch: { gas: false, brake: false, left: false, right: false, drift: false },
    };
  }

  function attachInput(input, onFirstGesture) {
    var gestureDone = false;
    function gesture() {
      if (!gestureDone) {
        gestureDone = true;
        if (onFirstGesture) onFirstGesture();
      }
    }
    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) !== -1) {
        e.preventDefault();
      }
      if (!e.repeat) {
        input.pressed[k] = true;
        gesture();
      }
      input.keys[k] = true;
    });
    window.addEventListener('keyup', function (e) {
      input.keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener('blur', function () {
      for (var k in input.keys) input.keys[k] = false;
    });
    window.addEventListener('pointerdown', gesture, { once: false });
  }

  /* Read the current driving intent from keyboard + touch. */
  function readDrive(input) {
    var k = input.keys;
    var t = input.touch;
    var gas = !!(k['arrowup'] || k['w'] || t.gas);
    var brake = !!(k['arrowdown'] || k['s'] || t.brake);
    var left = !!(k['arrowleft'] || k['a'] || t.left);
    var right = !!(k['arrowright'] || k['d'] || t.right);
    var drift = !!(k[' '] || t.drift);
    return {
      gas: gas,
      brake: brake,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      drift: drift,
    };
  }

  function wasPressed(input, key) {
    if (input.pressed[key]) {
      input.pressed[key] = false;
      return true;
    }
    return false;
  }

  function clearPressed(input) {
    for (var k in input.pressed) input.pressed[k] = false;
  }

  /* Touch button layout: gas/brake on the right, steer on the left. */
  function touchZones() {
    return [
      { id: 'left', x: 24, y: 600, w: 84, h: 84, key: 'left' },
      { id: 'right', x: 120, y: 600, w: 84, h: 84, key: 'right' },
      { id: 'brake', x: 1060, y: 600, w: 84, h: 84, key: 'brake' },
      { id: 'gas', x: 1156, y: 600, w: 84, h: 84, key: 'gas' },
      { id: 'drift', x: 1060, y: 500, w: 180, h: 44, key: 'drift' },
    ];
  }

  /* Touch buttons: zones drawn by main.js on touch devices. */
  function bindTouchButtons(input, zones) {
    /* zones: [{id, x, y, w, h, key}] in canvas px; hit-tested on pointer events. */
    var active = {};
    function hit(x, y) {
      for (var i = 0; i < zones.length; i++) {
        var z = zones[i];
        if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
      }
      return null;
    }
    return {
      pointerdown: function (x, y, id) {
        var z = hit(x, y);
        if (!z) return false;
        active[id] = z.key;
        input.touch[z.key] = true;
        return true;
      },
      pointerup: function (id) {
        var key = active[id];
        if (key) { input.touch[key] = false; delete active[id]; }
      },
    };
  }

  global.StormInput = {
    makeInput: makeInput,
    attachInput: attachInput,
    readDrive: readDrive,
    wasPressed: wasPressed,
    clearPressed: clearPressed,
    touchZones: touchZones,
    bindTouchButtons: bindTouchButtons,
  };
})(typeof window !== 'undefined' ? window : globalThis);
