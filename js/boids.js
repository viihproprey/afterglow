import { rgba, rand, clamp } from './themes.js';

// Boids flocking with draggable gravity wells. Click empty space to drop a
// well, drag wells around, double-click a well to remove it. The flock
// follows separation / alignment / cohesion and bends around the wells.
export class BoidsScene {
  constructor(state) {
    this.state = state;
    this.boids = [];
    this.wells = [];
    this.dragging = null;
    this.time = 0;
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    const target = this.state.reducedMotion ? 90 : Math.round(clamp((w * h) / 9000, 110, 240));
    while (this.boids.length < target) {
      this.boids.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: rand(-1.6, 1.6),
        vy: rand(-1.6, 1.6),
        hue: Math.random(),
      });
    }
    this.boids.length = target;
    if (this.wells.length === 0) {
      this.wells.push({ x: w * 0.36, y: h * 0.44, strength: 1 });
      this.wells.push({ x: w * 0.68, y: h * 0.6, strength: -0.8 });
    }
  }

  pointerDown(x, y) {
    const hit = this.wells.find((well) => Math.hypot(well.x - x, well.y - y) < 34);
    if (hit) {
      this.dragging = hit;
    } else if (this.wells.length < 6) {
      const well = { x, y, strength: Math.random() > 0.35 ? 1 : -0.9 };
      this.wells.push(well);
      this.dragging = well;
    }
  }

  pointerMove(x, y) {
    if (this.dragging) {
      this.dragging.x = x;
      this.dragging.y = y;
    }
  }

  pointerUp() {
    this.dragging = null;
  }

  doubleClick(x, y) {
    const i = this.wells.findIndex((well) => Math.hypot(well.x - x, well.y - y) < 34);
    if (i >= 0) this.wells.splice(i, 1);
  }

  addWell() {
    if (this.wells.length >= 6) return;
    this.wells.push({
      x: rand(this.w * 0.2, this.w * 0.8),
      y: rand(this.h * 0.25, this.h * 0.75),
      strength: Math.random() > 0.35 ? 1 : -0.9,
    });
  }

  scatter() {
    for (const b of this.boids) {
      const a = Math.random() * Math.PI * 2;
      b.vx = Math.cos(a) * rand(2, 5);
      b.vy = Math.sin(a) * rand(2, 5);
    }
  }

  step(dt) {
    const { intensity, speed, pointer } = this.state;
    const perception = 64;
    const maxSpeed = 2.4 + intensity * 2.2;
    const scale = dt * 60 * speed;

    for (const b of this.boids) {
      let sepX = 0, sepY = 0;
      let aliX = 0, aliY = 0;
      let cohX = 0, cohY = 0;
      let count = 0;

      for (const other of this.boids) {
        if (other === b) continue;
        const dx = b.x - other.x;
        const dy = b.y - other.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < perception * perception && d2 > 0.01) {
          const d = Math.sqrt(d2);
          if (d < 26) {
            sepX += (dx / d) * (26 - d) / 26;
            sepY += (dy / d) * (26 - d) / 26;
          }
          aliX += other.vx;
          aliY += other.vy;
          cohX += other.x;
          cohY += other.y;
          count++;
        }
      }

      let ax = sepX * 0.14;
      let ay = sepY * 0.14;
      if (count > 0) {
        ax += (aliX / count - b.vx) * 0.035;
        ay += (aliY / count - b.vy) * 0.035;
        ax += (cohX / count - b.x) * 0.0009;
        ay += (cohY / count - b.y) * 0.0009;
      }

      for (const well of this.wells) {
        const dx = well.x - b.x;
        const dy = well.y - b.y;
        const d = Math.max(Math.hypot(dx, dy), 30);
        const force = (well.strength * 900) / (d * d) * (0.5 + intensity);
        ax += (dx / d) * force;
        ay += (dy / d) * force;
        // Slight orbital bias keeps the flock circling instead of collapsing.
        ax += (-dy / d) * force * 0.55;
        ay += (dx / d) * force * 0.55;
      }

      if (pointer.active && !this.dragging) {
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 0.01) {
          const f = (1 - d / 130) * 0.35;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }

      // Soft walls.
      const margin = 70;
      if (b.x < margin) ax += (margin - b.x) * 0.004;
      if (b.x > this.w - margin) ax -= (b.x - (this.w - margin)) * 0.004;
      if (b.y < margin) ay += (margin - b.y) * 0.004;
      if (b.y > this.h - margin) ay -= (b.y - (this.h - margin)) * 0.004;

      b.vx += ax * scale;
      b.vy += ay * scale;
      const sp = Math.hypot(b.vx, b.vy) || 0.001;
      const clamped = clamp(sp, 1.1, maxSpeed);
      b.vx = (b.vx / sp) * clamped;
      b.vy = (b.vy / sp) * clamped;
      b.x += b.vx * scale;
      b.y += b.vy * scale;
    }
  }

  draw(ctx, dt) {
    const { theme } = this.state;
    this.time += dt;
    this.step(Math.min(dt, 0.033));

    const [r, g, b] = theme.bg;
    ctx.fillStyle = `rgba(${r},${g},${b},0.3)`;
    ctx.fillRect(0, 0, this.w, this.h);

    for (const well of this.wells) {
      const positive = well.strength > 0;
      const color = positive ? theme.colors[0] : theme.colors[2];
      const pulse = 1 + Math.sin(this.time * 2.4 + well.x) * 0.12;
      const grad = ctx.createRadialGradient(well.x, well.y, 0, well.x, well.y, 64 * pulse);
      grad.addColorStop(0, rgba(color, 0.4));
      grad.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(well.x, well.y, 64 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rgba(color, 0.85);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(well.x, well.y, 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = rgba(color, 0.95);
      ctx.beginPath();
      ctx.arc(well.x, well.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const boid of this.boids) {
      const angle = Math.atan2(boid.vy, boid.vx);
      const color = theme.colors[Math.floor(boid.hue * theme.colors.length) % theme.colors.length];
      ctx.save();
      ctx.translate(boid.x, boid.y);
      ctx.rotate(angle);
      ctx.fillStyle = rgba(color, 0.9);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, 3.6);
      ctx.lineTo(-3.4, 0);
      ctx.lineTo(-6, -3.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
