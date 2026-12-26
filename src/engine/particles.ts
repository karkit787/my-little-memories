import { CloudParticle, DustParticle, HeartParticle } from './types';

export interface ParticleState {
  dust: DustParticle[];
  clouds: CloudParticle[];
  hearts: HeartParticle[];
}

export function createInitialParticles(): ParticleState {
  const dust: DustParticle[] = Array.from({ length: 16 }, (_, i) => ({
    x: 40 + ((i * 41) % 180),
    y: 45 + ((i * 29) % 130),
    vx: 0.007 + (i % 3) * 0.003,
    vy: 0.004 + (i % 2) * 0.003,
    alpha: 0.22 + (i % 4) * 0.1,
    phase: i * 1.1,
  }));

  const clouds: CloudParticle[] = [
    { x: 10, y: 12, speed: 0.008 },
    { x: 64, y: 18, speed: 0.006 },
    { x: 118, y: 10, speed: 0.01 },
  ];

  return {
    dust,
    clouds,
    hearts: [],
  };
}

export function spawnHearts(state: ParticleState, cx: number, cy: number): void {
  const offsets = [-6, 0, 6];
  offsets.forEach((dx, idx) => {
    state.hearts.push({
      x: cx + dx,
      y: cy - idx * 3,
      vy: -0.022 - idx * 0.003,
      life: 0,
      maxLife: 1300 + idx * 180,
    });
  });
}

export function updateParticles(
  state: ParticleState,
  dtMs: number,
  windowWidth: number
): void {
  const dt = Math.min(dtMs, 100);

  for (const d of state.dust) {
    d.phase += dt * 0.0014;
    d.x += d.vx * dt + Math.sin(d.phase) * 0.01;
    d.y += d.vy * dt + Math.cos(d.phase * 0.7) * 0.007;
    if (d.x > 250) d.x = 30;
    if (d.y > 185) d.y = 40;
  }

  for (const c of state.clouds) {
    c.x += c.speed * dt;
    if (c.x > windowWidth + 14) {
      c.x = -20;
    }
  }

  for (let i = state.hearts.length - 1; i >= 0; i--) {
    const h = state.hearts[i];
    h.life += dt;
    h.y += h.vy * dt;
    if (h.life >= h.maxLife) {
      state.hearts.splice(i, 1);
    }
  }
}
