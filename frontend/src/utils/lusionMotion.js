import { useEffect, useRef } from "react";

/**
 * Second-order spring dynamics solver matching Lusion's interaction physics
 * (f = natural frequency, z = damping ratio, r = initial response).
 */
export class SecondOrderDynamics {
  constructor(f = 1.35, z = 0.5, r = 1.25, x0 = 0) {
    this.k1 = z / (Math.PI * f);
    this.k2 = 1 / (2 * Math.PI * f * (2 * Math.PI * f));
    this.k3 = (r * z) / (Math.PI * 2 * f);
    this.xp = x0;
    this.y = x0;
    this.yd = 0;
  }

  update(dt, x) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const xd = (x - this.xp) / safeDt;
    this.xp = x;
    const k2Stable = Math.max(
      this.k2,
      (safeDt * safeDt) / 2 + (safeDt * this.k1) / 2,
      safeDt * this.k1
    );
    this.y = this.y + safeDt * this.yd;
    this.yd =
      this.yd +
      (safeDt * (x + this.k3 * xd - this.y - this.k1 * this.yd)) / k2Stable;
    return this.y;
  }
}

/**
 * Subtle mouse-follow spring transform for hero viewport and feature cards.
 */
export function useSpringTilt(strength = 6) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.innerWidth < 1024) return;

    const sx = new SecondOrderDynamics(1.35, 0.65, 1.1, 0);
    const sy = new SecondOrderDynamics(1.35, 0.65, 1.1, 0);
    let tx = 0;
    let ty = 0;
    let rafId = null;
    let last = performance.now();

    const loop = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const cx = sx.update(dt, tx);
      const cy = sy.update(dt, ty);
      el.style.transform = `translate3d(${(cx * strength).toFixed(2)}px, ${(
        cy * strength
      ).toFixed(2)}px, 0)`;
      if (
        Math.abs(cx - tx) > 0.002 ||
        Math.abs(cy - ty) > 0.002 ||
        tx !== 0 ||
        ty !== 0
      ) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (!rafId) {
        last = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      tx = Math.max(-1, Math.min(1, nx));
      ty = Math.max(-1, Math.min(1, ny));
      startLoop();
    };

    const onLeave = () => {
      tx = 0;
      ty = 0;
      startLoop();
    };

    el.addEventListener("mousemove", onMove, { passive: true });
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [strength]);

  return ref;
}
