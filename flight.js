export const RUNWAY = { halfWidth: 25, halfLength: 135, surface: 12.2 };
export const TAXI_SPEED = 17;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);

export function runwayPosition(airport, x, z, heading) {
  const offset = z - airport.airportZ;
  const direction = Math.cos(heading) >= 0 ? 1 : -1;
  return {
    onRunway: Math.abs(x - airport.airportX) <= RUNWAY.halfWidth - 4
      && Math.abs(offset) <= RUNWAY.halfLength,
    aligned: Math.abs(Math.sin(heading)) < .24,
    remaining: RUNWAY.halfLength + direction * offset
  };
}

export function aircraftPerformance(level, parts) {
  return {
    maxSpeed: 126 + level * 22 + parts.engine * (16 + level * 3),
    turnRate: .89 - level * .09 + parts.wings * .16,
    liftSpeed: 33 + level * 4 - parts.wings * 2,
    acceleration: 19 + parts.engine * 3,
    clearance: 4.4 + level * .55,
    hullRadius: 10 + level * 3
  };
}

export function createFlight(airport, index, performance) {
  return {
    x: airport.airportX + 56, z: airport.airportZ + 116,
    y: RUNWAY.surface + performance.clearance,
    heading: Math.PI / 2, speed: 0, throttle: 0, climb: 0, turn: 0,
    vx: 0, vz: 0, pitch: 0, bank: 0, wobble: 0,
    grounded: true, rolling: false, airport: index
  };
}

function obstacleHit(flight, previous, obstacles, performance) {
  const radius = performance.hullRadius;
  const clearance = performance.clearance;
  for (const obstacle of obstacles) {
    const dx = flight.x - obstacle.x, dz = flight.z - obstacle.z;
    const xLimit = obstacle.halfX + radius, zLimit = obstacle.halfZ + radius;
    if (Math.abs(dx) >= xLimit || Math.abs(dz) >= zLimit
      || flight.y - clearance >= obstacle.top || flight.y + clearance <= obstacle.bottom) continue;

    if (previous.y - clearance >= obstacle.top) {
      flight.y = obstacle.top + clearance;
      flight.climb = Math.max(7, -flight.climb * .55);
    } else {
      const xDepth = xLimit - Math.abs(dx), zDepth = zLimit - Math.abs(dz);
      if (xDepth < zDepth) {
        const side = Math.sign(dx) || Math.sign(-flight.vx) || 1;
        flight.x = obstacle.x + side * xLimit;
        flight.vx = side * Math.max(5, Math.abs(flight.vx) * .65);
      } else {
        const side = Math.sign(dz) || Math.sign(-flight.vz) || 1;
        flight.z = obstacle.z + side * zLimit;
        flight.vz = side * Math.max(5, Math.abs(flight.vz) * .65);
      }
      flight.speed *= .62;
      if (!flight.grounded) flight.climb = Math.max(flight.climb, 9);
    }
    return true;
  }
  return false;
}

export function stepFlight(flight, input, performance, world, dt) {
  const { towns, obstacles, surfaceAt, edge } = world;
  const { clearance, liftSpeed } = performance;
  const previous = { x: flight.x, y: flight.y, z: flight.z };
  const groundAirport = towns[flight.airport];
  flight.wobble = Math.max(0, flight.wobble - dt);
  flight.throttle = clamp(flight.throttle + input.throttle * dt * .7, 0, 1);
  const recovery = flight.wobble > .78;

  if (flight.grounded) {
    const runway = runwayPosition(groundAirport, flight.x, flight.z, flight.heading);
    const canRoll = runway.onRunway && runway.aligned && flight.throttle >= .6 && input.pitch > 0;
    const rollDistance = Math.max(12, (liftSpeed ** 2 - flight.speed ** 2) / (2 * performance.acceleration) + 12);
    flight.rolling = canRoll && (flight.rolling || runway.remaining >= rollDistance) && !recovery;
    const target = flight.rolling ? liftSpeed + 4 + (flight.throttle - .6) * 30 : flight.throttle * TAXI_SPEED;
    const braking = input.pitch < 0 || (flight.rolling && runway.remaining < 8);
    const groundTarget = braking ? 0 : target;
    const rate = groundTarget < flight.speed ? 28 : performance.acceleration;
    flight.speed += clamp(groundTarget - flight.speed, -rate * dt, rate * dt);
  } else {
    const minSpeed = liftSpeed * .76;
    const target = minSpeed + (performance.maxSpeed - minSpeed) * flight.throttle;
    flight.speed = damp(flight.speed, target, recovery ? .7 : 1.25, dt);
  }

  const steering = flight.grounded
    ? (flight.rolling ? .55 : 1.75) * Math.min(flight.speed / 2.5, 1)
    : performance.turnRate * (recovery ? .45 : 1);
  flight.turn = damp(flight.turn, input.turn * steering, 5, dt);
  flight.heading += flight.turn * dt;
  const forwardX = -Math.sin(flight.heading), forwardZ = -Math.cos(flight.heading);
  const grip = recovery ? 2.1 : flight.grounded ? 20 : 5;
  flight.vx = damp(flight.vx, forwardX * flight.speed, grip, dt);
  flight.vz = damp(flight.vz, forwardZ * flight.speed, grip, dt);
  flight.x += flight.vx * dt;
  flight.z += flight.vz * dt;

  if (!flight.grounded) {
    flight.climb = recovery ? flight.climb * Math.exp(-1.5 * dt)
      : damp(flight.climb, input.pitch * (24 + flight.speed * .13), 3.1, dt);
    flight.y = Math.min(620, flight.y + flight.climb * dt);
  }

  let event;
  const ground = surfaceAt(flight.x, flight.z);
  if (flight.grounded) {
    if (ground < 7) {
      flight.x = previous.x;
      flight.z = previous.z;
      flight.speed = flight.vx = flight.vz = 0;
      flight.throttle = 0;
      event = 'bounce';
    } else {
      flight.y = ground + clearance;
      const runway = runwayPosition(groundAirport, flight.x, flight.z, flight.heading);
      if (flight.rolling && runway.onRunway && runway.aligned && flight.speed >= liftSpeed
        && Math.hypot(flight.vx, flight.vz) >= liftSpeed * .96) {
        flight.grounded = flight.rolling = false;
        flight.climb = 15;
        flight.y += .8;
        event = 'takeoff';
      }
    }
  } else if (flight.y <= ground + clearance) {
    const index = towns.findIndex(t => {
      const runway = runwayPosition(t, flight.x, flight.z, flight.heading);
      return runway.onRunway && runway.aligned && runway.remaining >= 14;
    });
    flight.y = ground + clearance;
    if (index >= 0 && !recovery && Math.abs(flight.vx) <= flight.speed * .34
      && flight.speed <= liftSpeed * 1.37 && flight.climb >= -33) {
      flight.grounded = true;
      flight.throttle = flight.climb = 0;
      flight.airport = index;
      event = 'landing';
    } else {
      flight.climb = Math.max(9, -flight.climb * .58);
      flight.speed *= .77;
      event = 'bounce';
    }
  }

  if (obstacleHit(flight, previous, obstacles, performance)) {
    flight.rolling = false;
    if (flight.grounded) flight.throttle = 0;
    event = 'bounce';
  }
  for (const [position, velocity] of [['x', 'vx'], ['z', 'vz']]) {
    if (Math.abs(flight[position]) <= edge) continue;
    flight[position] = Math.sign(flight[position]) * edge;
    flight[velocity] *= -.65;
    event = 'bounce';
  }
  if (event === 'bounce') {
    const firstImpact = flight.wobble < .7;
    flight.wobble = 1.15;
    if (!firstImpact) event = undefined;
  }

  const shake = Math.sin(flight.wobble * 29) * flight.wobble;
  const bank = flight.grounded ? 0 : flight.turn * .43;
  const pitch = flight.grounded ? 0 : clamp(flight.climb / 115, -.28, .28);
  flight.bank = damp(flight.bank, bank + shake * .32, 8, dt);
  flight.pitch = damp(flight.pitch, pitch + shake * .09, 7, dt);
  return event;
}
