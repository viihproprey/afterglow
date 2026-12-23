import { rgba, rand, clamp } from './themes.js';

// Particle flow field. Particles follow a slowly rotating pseudo-noise
// field; the pointer acts as a stirrer that bends nearby particles and
// leaves a fading trail behind everything.
export class FlowScene {
  constructor(state) {
    this.state = state;
    this.particles = [];
    this.time = 0;
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    const target = this.state.reducedMotion
      ? 350
      : Math.round(clamp((w * h) / 1600, 500, 1500));
    while (this.particles.length < target) this.particles.push(this.spawn());
    this.particles.length = target;
  }

  spawn() {
    return {
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      px: 0,
      py: 0,
      life: rand(60, 260),
      age: rand(0, 200),
      hue: Math.random(),
      speed: rand(0.5, 1.5),
    };
  }

  fieldAngle(x, y, t) {
    // Cheap layered sine field — smooth enough at particle scale and
    // far cheaper than a real noise implementation per particle.
    const s = 0.0016;
    return (
      Math.sin(x * s + t * 0.22) * 1.7 +
      Math.cos(y * s * 1.3 - t * 0.17) * 1.7 +
      Math.sin((x + y) * s * 0.6 + t * 0.1) * 1.2
    );
  }

  draw(ctx, dt) {
    const { theme, pointer, intensity, speed } = this.state;
    this.time += dt * speed;

    // Fade previous frame instead of clearing: this is what makes trails.
    const [r, g, b] = theme.bg;
    ctx.fillStyle = `rgba(${r},${g},${b},${0.16 - intensity * 0.08})`;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.lineCap = 'round';
    const colors = theme.colors;

    for (const p of this.particles) {
      p.px = p.x;
      p.py = p.y;

      const angle = this.fieldAngle(p.x, p.y, this.time);
      let vx = Math.cos(angle) * 1.6 * p.speed;
      let vy = Math.sin(angle) * 1.6 * p.speed;

      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        const radius = 170;
        if (d2 < radius * radius && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const force = (1 - d / radius) * (pointer.down ? 7 : 3.2) * (0.4 + intensity);
          // Tangential swirl plus a little outward push while pressed.
          vx += (-dy / d) * force + (dx / d) * force * (pointer.down ? 0.55 : 0.1);
          vy += (dx / d) * force + (dy / d) * force * (pointer.down ? 0.55 : 0.1);
        }
      }

      p.x += vx * speed * dt * 60 * 0.016 * 3.2;
      p.y += vy * speed * dt * 60 * 0.016 * 3.2;
      p.age += 1;

      const fade = Math.sin(Math.PI * clamp(p.age / p.life, 0, 1));
      const color = colors[Math.floor(p.hue * colors.length) % colors.length];
      ctx.strokeStyle = rgba(color, 0.12 + fade * 0.55);
      ctx.lineWidth = 1 + fade * 1.3;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      if (
        p.age > p.life ||
        p.x < -20 || p.x > this.w + 20 ||
        p.y < -20 || p.y > this.h + 20
      ) {
        Object.assign(p, this.spawn(), { age: 0 });
        p.px = p.x;
        p.py = p.y;
      }
    }

    if (pointer.active) {
      const grad = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 90);
      grad.addColorStop(0, rgba(theme.accent, pointer.down ? 0.2 : 0.1));
      grad.addColorStop(1, rgba(theme.accent, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 90, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
