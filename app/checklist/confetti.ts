/**
 * Malé konfety bez knižnice — dočasný <canvas> cez celú obrazovku,
 * po dopadnutí častíc sa sám odstráni. Pri „obmedziť pohyb“ nerobí nič.
 */

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  shape: "rect" | "circle" | "heart";
  life: number;
};

const COLORS = ["#f472b6", "#fb7185", "#fbbf24", "#a78bfa", "#60a5fa", "#34d399", "#ffffff"];

function brandColors(): string[] {
  const css = getComputedStyle(document.documentElement);
  const vars = ["--palette-1", "--palette-3", "--palette-4"].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
  return [...vars, ...COLORS];
}

export function confetti(x: number, y: number, opts: { count?: number; spread?: number; power?: number; angle?: number } = {}) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const { count = 40, spread = Math.PI * 2, power = 9, angle: dir = -Math.PI / 2 } = opts;
  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "100",
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const colors = brandColors();
  const shapes: Particle["shape"][] = ["rect", "rect", "circle", "heart"];
  const particles: Particle[] = Array.from({ length: count }, () => {
    const angle = dir + (Math.random() - 0.5) * spread;
    const speed = power * (0.45 + Math.random() * 0.75);
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      life: 1,
    };
  });

  const heart = (c: CanvasRenderingContext2D, s: number) => {
    c.beginPath();
    c.moveTo(0, s * 0.3);
    c.bezierCurveTo(-s, -s * 0.4, -s * 0.4, -s, 0, -s * 0.35);
    c.bezierCurveTo(s * 0.4, -s, s, -s * 0.4, 0, s * 0.3);
    c.fill();
  };

  let frame = 0;
  const tick = () => {
    frame++;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let alive = 0;
    for (const p of particles) {
      p.vy += 0.28;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      if (frame > 50) p.life -= 0.012;
      if (p.life <= 0 || p.y > window.innerHeight + 20) continue;
      alive++;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.h / 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "heart") {
        heart(ctx, p.w * 0.9);
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    if (alive > 0 && frame < 400) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}

/** Veľká oslava — salvy z oboch strán obrazovky. */
export function celebrate() {
  if (typeof window === "undefined") return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  confetti(0, h * 0.8, { count: 90, spread: 0.9, power: 20, angle: -Math.PI / 3 });
  confetti(w, h * 0.8, { count: 90, spread: 0.9, power: 20, angle: (-2 * Math.PI) / 3 });
  setTimeout(() => confetti(w * 0.5, h * 0.55, { count: 120, power: 14 }), 250);
}
