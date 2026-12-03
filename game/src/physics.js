/* Thunderstorm Highway GP — physics.js
   Arcade car dynamics for a wet highway: acceleration and braking curves,
   speed-sensitive steering, handbrake drift with a sliding rear, heavy
   runoff drag off the asphalt, and hydroplaning — hit standing water fast
   and the steering goes light for a moment while the car slides on. */

(function (global) {
  'use strict';

  var MAX_SPEED = 520;          /* px/s, ~286 km/h on the HUD scale */
  var ACCEL = 300;              /* px/s^2 */
  var BRAKE = 560;              /* px/s^2 */
  var REVERSE_MAX = 150;
  var DRAG = 0.35;              /* per-second drag factor at speed */
  var OFFROAD_MAX = 175;        /* runoff caps speed hard */
  var HYDRO_SPEED = 300;        /* hydroplaning needs this much speed */
  var HYDRO_TIME = 0.9;         /* seconds of light steering per puddle hit */

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }

  /* One car state. x, y in world px; angle in radians; speed in px/s along
     the heading. slip is the sideways slide used by drift and hydroplaning. */
  function makeCarState(x, y, angle) {
    return {
      x: x, y: y, angle: angle,
      speed: 0, slip: 0,
      hydro: 0,               /* seconds of hydroplaning left */
      offroad: false,
      drifting: false,
      spray: 0,               /* spray intensity 0..1, read by the renderer */
      distance: 0,            /* total distance travelled along the track */
      lastIndex: 0,
    };
  }

  /* Step one car for dt seconds.
     input: {gas, brake, steer (-1..1), drift}
     surface: {offroad, puddle} from the track lookup
     Returns nothing; mutates the car state in place. */
  function stepCar(car, input, surface, dt) {
    var grip = 1;
    if (car.hydro > 0) {
      car.hydro -= dt;
      grip = 0.35;
    }
    if (surface.puddle && car.speed > HYDRO_SPEED && car.hydro <= 0) {
      car.hydro = HYDRO_TIME;
      grip = 0.35;
    }

    var top = surface.offroad ? OFFROAD_MAX : MAX_SPEED;
    if (input.gas) {
      car.speed += ACCEL * dt * (1 - car.speed / (MAX_SPEED * 1.15));
    }
    if (input.brake) {
      if (car.speed > 20) car.speed -= BRAKE * dt;
      else car.speed -= ACCEL * 0.6 * dt; /* reverse */
    }
    if (!input.gas && !input.brake) {
      car.speed -= car.speed * 0.25 * dt; /* coast-down */
    }
    car.speed -= car.speed * DRAG * dt * (car.speed / MAX_SPEED);
    if (surface.offroad && car.speed > OFFROAD_MAX) {
      car.speed -= (car.speed - OFFROAD_MAX) * 3.5 * dt;
    }
    car.speed = clamp(car.speed, -REVERSE_MAX, top);

    /* Steering: quick at low speed, calmer at full speed, weak in a slide. */
    var speedFactor = clamp(Math.abs(car.speed) / 240, 0, 1);
    var steerAuthority = (1.9 - 1.15 * speedFactor) * grip;
    var turn = input.steer * steerAuthority * dt;
    if (car.speed < 0) turn = -turn;
    car.angle += turn * (car.speed >= 0 ? 1 : -1) * (Math.abs(car.speed) > 8 ? 1 : 0);

    /* Drift: handbrake throws the rear out, keeps speed, leaves marks. */
    car.drifting = !!input.drift && Math.abs(car.speed) > 120 && !surface.offroad;
    if (car.drifting) {
      car.slip += input.steer * 2.6 * dt;
      car.speed -= car.speed * 0.12 * dt;
    } else {
      car.slip -= car.slip * 6 * dt;
    }
    car.slip = clamp(car.slip, -0.9, 0.9);
    if (car.hydro > 0) {
      car.slip += (Math.sin(car.distance * 0.05) * 0.35) * dt;
      car.angle += car.slip * 0.25 * dt;
    }

    var moveAngle = car.angle + car.slip * 0.55;
    car.x += Math.cos(moveAngle) * car.speed * dt;
    car.y += Math.sin(moveAngle) * car.speed * dt;
    car.offroad = surface.offroad;

    /* Spray: rear tyres throw water when fast, worse in puddles/drift. */
    var targetSpray = 0;
    if (Math.abs(car.speed) > 140) targetSpray = clamp((Math.abs(car.speed) - 140) / 380, 0, 0.7);
    if (surface.puddle) targetSpray = Math.max(targetSpray, 0.85);
    if (car.drifting) targetSpray = Math.max(targetSpray, 0.9);
    if (surface.offroad) targetSpray = Math.max(targetSpray, 0.45);
    car.spray += (targetSpray - car.spray) * Math.min(1, dt * 8);
  }

  /* Push two overlapping cars apart (circle test on car centres). */
  function separateCars(a, b, radius) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var d = Math.hypot(dx, dy);
    var min = radius * 2;
    if (d > 0.01 && d < min) {
      var push = (min - d) / 2;
      var nx = dx / d;
      var ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      var avg = (a.speed + b.speed) / 2;
      a.speed = avg; b.speed = avg;
    }
  }

  /* HUD speed: px/s to km/h on the display scale. */
  function speedKmh(speed) { return Math.round(Math.abs(speed) * 0.55); }

  /* Wet-asphalt grip multiplier for a corner of this sharpness: the AI and
     the HUD grip meter share one number so what you see is what you get. */
  function wetGrip(curveAhead) {
    return 1 - Math.min(0.45, curveAhead * 1.4);
  }

  global.StormPhysics = {
    MAX_SPEED: MAX_SPEED,
    HYDRO_TIME: HYDRO_TIME,
    makeCarState: makeCarState,
    stepCar: stepCar,
    separateCars: separateCars,
    speedKmh: speedKmh,
    wetGrip: wetGrip,
    clamp: clamp,
    angleDiff: angleDiff,
  };
})(typeof window !== 'undefined' ? window : globalThis);
