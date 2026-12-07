import { useEffect, useRef, useState } from "react";
import { useReveal } from "../../hooks/useReveal";
import { cn } from "../../utils/helpers";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 1. Consistent left-rail (SECTION) editorial spine wrapper.
 */
export function SectionSpine({ label, children, className, labelClassName }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 lg:grid-cols-12 gap-y-5 lg:gap-x-10 items-start",
        className,
      )}
    >
      <div className="lg:col-span-3 pt-1.5">
        <span
          className={cn(
            "font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-[#686E7E]",
            labelClassName,
          )}
        >
          ({label})
        </span>
      </div>
      <div className="lg:col-span-9 min-w-0">{children}</div>
    </div>
  );
}

/**
 * 2. Masked line-by-line editorial heading reveal.
 */
export function MaskedHeading({
  lines = [],
  as = "h2",
  className,
  lineClassName,
  accentLineIndex = -1,
  accentClassName = "text-[#1A2FFB]",
}) {
  const Tag = as;
  const [ref, isVisible] = useReveal();

  return (
    <Tag
      ref={ref}
      className={cn(isVisible && "reveal-visible", className)}
    >
      {lines.map((line, idx) => (
        <span key={idx} className="mask-line">
          <span
            className={cn(
              "mask-line-inner",
              lineClassName,
              idx === accentLineIndex && accentClassName,
            )}
            style={{
              transitionDelay: isVisible ? `${idx * 95}ms` : "0ms",
            }}
          >
            {line}
          </span>
        </span>
      ))}
    </Tag>
  );
}

/**
 * 3. Organic liquid splash wave divider with scroll-linked droplet float.
 */
export function LiquidWaveDivider({
  topColor = "#F0F1FA",
  bottomColor = "#1A2FFB",
  variant = "splash",
  className,
}) {
  const wrapRef = useRef(null);
  const dropletsRef = useRef(null);
  const waveRef = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let rafId = null;

    const update = () => {
      rafId = null;
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = Math.max(
        -0.5,
        Math.min(1.5, (vh - rect.top) / (vh + rect.height)),
      );
      const lift = (progress - 0.5) * -18;
      if (dropletsRef.current) {
        dropletsRef.current.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0)`;
      }
      if (waveRef.current) {
        const stretch = 1 + Math.sin(progress * Math.PI) * 0.08;
        waveRef.current.style.transform = `scaleY(${stretch.toFixed(3)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const wavePath =
    variant === "footer"
      ? "M0,96 C80,104 140,86 220,90 C295,94 345,78 425,84 C510,90 565,102 655,90 C740,78 825,80 915,92 C990,102 1060,96 1120,66 C1152,50 1188,52 1212,72 C1240,94 1300,82 1365,92 C1405,98 1425,92 1440,88 L1440,140 L0,140 Z"
      : "M0,96 C32,108 62,102 82,76 C100,52 126,54 140,78 C158,108 212,102 252,88 C295,72 340,86 382,64 C412,48 446,56 472,78 C504,104 565,94 615,86 C665,78 708,96 742,66 C766,46 798,48 820,70 C852,102 912,86 968,78 C1025,70 1072,96 1126,104 C1185,112 1245,86 1310,94 C1365,100 1408,74 1440,82 L1440,140 L0,140 Z";

  const droplets =
    variant === "footer"
      ? [
          { cx: 1164, cy: 36, r: 6.5 },
          { cx: 410, cy: 56, r: 4.5 },
          { cx: 950, cy: 64, r: 4 },
        ]
      : [
          { cx: 112, cy: 40, r: 5.5 },
          { cx: 405, cy: 34, r: 6.5 },
          { cx: 452, cy: 52, r: 4.5 },
          { cx: 778, cy: 32, r: 6 },
          { cx: 1018, cy: 56, r: 4.5 },
          { cx: 1388, cy: 52, r: 5 },
        ];

  return (
    <div
      ref={wrapRef}
      className={cn(
        "relative w-full overflow-hidden leading-none select-none -mt-px -mb-px",
        className,
      )}
      style={{ backgroundColor: topColor }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 135"
        preserveAspectRatio="none"
        className="block w-full h-[64px] sm:h-[96px] lg:h-[118px]"
      >
        <g ref={dropletsRef} className="will-change-transform">
          {droplets.map((d, i) => (
            <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill={bottomColor} />
          ))}
        </g>
        <path
          ref={waveRef}
          d={wavePath}
          fill={bottomColor}
          style={{ transformOrigin: "center bottom" }}
          className="will-change-transform"
        />
      </svg>
    </div>
  );
}

/**
 * 4. Scroll-velocity reactive infinite kinetic marquee band.
 */
export function VelocityMarquee({
  items = [],
  className,
  dotClassName = "bg-white/70",
  baseSpeed = 52,
}) {
  const trackRef = useRef(null);
  const firstGroupRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const firstGroup = firstGroupRef.current;
    if (!track || !firstGroup) return;

    if (prefersReducedMotion()) return;

    let offset = 0;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY;
    let velocityBoost = 0;
    let direction = 1;
    let rafId = null;

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollY;
      lastScrollY = currentScrollY;

      if (Math.abs(scrollDelta) > 0.5) {
        direction = scrollDelta > 0 ? 1 : -1;
        velocityBoost = Math.min(340, velocityBoost + Math.abs(scrollDelta) * 5.2);
      }

      // Smoothly decay velocity boost back to calm cruise speed
      velocityBoost *= Math.pow(0.08, dt);

      const speed = (baseSpeed + velocityBoost) * direction;
      const groupWidth = firstGroup.offsetWidth || 1;
      offset = (offset + speed * dt) % groupWidth;
      if (offset < 0) offset += groupWidth;

      track.style.transform = `translate3d(-${offset.toFixed(2)}px, 0, 0)`;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [baseSpeed]);

  const renderGroup = (prefix, refObj = null) => (
    <div
      ref={refObj}
      className="flex items-center shrink-0 gap-8 sm:gap-12 pr-8 sm:pr-12"
    >
      {items.map((text, idx) => (
        <div key={`${prefix}-${idx}`} className="flex items-center gap-8 sm:gap-12 shrink-0">
          <span className="font-condensed text-[28px] sm:text-[38px] lg:text-[44px] uppercase tracking-[0.02em] leading-none whitespace-nowrap">
            {text}
          </span>
          <span
            className={cn("w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0", dotClassName)}
          />
        </div>
      ))}
    </div>
  );

  return (
    <div
      className={cn(
        "w-full overflow-hidden py-3.5 sm:py-4 select-none",
        className,
      )}
    >
      <div
        ref={trackRef}
        className="flex w-max will-change-transform"
        aria-label="Supported networks and features"
      >
        {renderGroup("a", firstGroupRef)}
        {renderGroup("b")}
        {renderGroup("c")}
      </div>
    </div>
  );
}

/**
 * 5. Interactive Hero 2D Physics Floating Discs ("GO ON, PUSH THE NODES AROUND").
 * Supports cursor sweep repulsion, circle-circle elastic bounce, spring return, and direct drag-and-flick.
 */
const HERO_DISC_SPECS = [
  {
    id: "mtn",
    label: "MTN",
    sub: "NON-EXPIRY",
    logo: "/assets/logo-mtn.png",
    bg: "#FFCC00",
    ink: "#000000",
    ring: "border-black/10",
    sizeDesktop: 132,
    homeX: 0.14,
    homeY: 0.44,
  },
  {
    id: "telecel",
    label: "TELECEL",
    sub: "DIRECT",
    logo: "/assets/logo-telecel.png",
    bg: "#FFFFFF",
    ink: "#000000",
    ring: "border-[#E4E6EF]",
    sizeDesktop: 122,
    homeX: 0.34,
    homeY: 0.34,
  },
  {
    id: "core-10gb",
    label: "10GB",
    sub: "INSTANT DROP",
    logo: null,
    bg: "#000000",
    ink: "#FFFFFF",
    ring: "border-black",
    sizeDesktop: 214,
    homeX: 0.56,
    homeY: 0.48,
    featured: true,
  },
  {
    id: "momo",
    label: "MOMO",
    sub: "VERIFIED",
    logo: null,
    bg: "#1A2FFB",
    ink: "#FFFFFF",
    ring: "border-[#1A2FFB]",
    sizeDesktop: 108,
    homeX: 0.74,
    homeY: 0.2,
  },
  {
    id: "at",
    label: "AT",
    sub: "ISHARE & BIG TIME",
    logo: "/assets/logo-at.png",
    bg: "#FFFFFF",
    ink: "#000000",
    ring: "border-[#E4E6EF]",
    sizeDesktop: 158,
    homeX: 0.85,
    homeY: 0.48,
  },
  {
    id: "agents",
    label: "AGENTS",
    sub: "YOUR MARKUP",
    logo: null,
    bg: "#F0F1FA",
    ink: "#000000",
    ring: "border-[#D5D8E5]",
    sizeDesktop: 108,
    homeX: 0.41,
    homeY: 0.8,
  },
];

export function HeroPhysicsNodes({ className }) {
  const stageRef = useRef(null);
  const discRefs = useRef([]);
  const [readyScale, setReadyScale] = useState(() => {
    if (typeof window === "undefined") return 1;
    if (window.innerWidth < 520) return 0.56;
    if (window.innerWidth < 840) return 0.78;
    return 1;
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const getScale = () => {
      const w = stage.clientWidth || 1000;
      if (w < 520) return 0.56;
      if (w < 840) return 0.78;
      return 1;
    };

    let scale = getScale();
    setReadyScale(scale);

    const buildBodies = () => {
      const w = stage.clientWidth || 1000;
      const h = stage.clientHeight || 360;
      return HERO_DISC_SPECS.map((spec) => {
        const r = (spec.sizeDesktop * scale) / 2;
        const hx = Math.max(r + 8, Math.min(w - r - 8, spec.homeX * w));
        const hy = Math.max(r + 8, Math.min(h - r - 8, spec.homeY * h));
        return {
          x: hx,
          y: hy,
          hx,
          hy,
          vx: 0,
          vy: 0,
          r,
          rot: 0,
          vrot: 0,
        };
      });
    };

    let bodies = buildBodies();

    const applyDOM = () => {
      for (let i = 0; i < bodies.length; i++) {
        const node = discRefs.current[i];
        const b = bodies[i];
        if (!node || !b) continue;
        node.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0) rotate(${b.rot.toFixed(2)}deg)`;
      }
    };

    applyDOM();

    if (prefersReducedMotion()) {
      const onResizeStatic = () => {
        scale = getScale();
        setReadyScale(scale);
        bodies = buildBodies();
        applyDOM();
      };
      window.addEventListener("resize", onResizeStatic);
      return () => window.removeEventListener("resize", onResizeStatic);
    }

    const pointer = {
      active: false,
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      vx: 0,
      vy: 0,
      dragIndex: -1,
      dragOffsetX: 0,
      dragOffsetY: 0,
    };

    const getLocalPos = (e) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const onPointerDown = (e) => {
      const pos = getLocalPos(e);
      for (let i = bodies.length - 1; i >= 0; i--) {
        const b = bodies[i];
        const dx = pos.x - b.x;
        const dy = pos.y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) {
          pointer.dragIndex = i;
          pointer.dragOffsetX = dx;
          pointer.dragOffsetY = dy;
          pointer.x = pos.x;
          pointer.y = pos.y;
          pointer.px = pos.x;
          pointer.py = pos.y;
          pointer.active = true;
          try {
            stage.setPointerCapture(e.pointerId);
          } catch {
            // ignore capture errors on synthetic events
          }
          break;
        }
      }
    };

    const onPointerMove = (e) => {
      const pos = getLocalPos(e);
      pointer.vx = pos.x - pointer.px;
      pointer.vy = pos.y - pointer.py;
      pointer.px = pos.x;
      pointer.py = pos.y;
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.active = true;
    };

    const onPointerUp = (e) => {
      if (pointer.dragIndex !== -1) {
        const b = bodies[pointer.dragIndex];
        if (b) {
          b.vx = pointer.vx * 18;
          b.vy = pointer.vy * 18;
          b.vrot = pointer.vx * 0.7;
        }
        pointer.dragIndex = -1;
        try {
          stage.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.dragIndex = -1;
    };

    const onResize = () => {
      scale = getScale();
      setReadyScale(scale);
      const w = stage.clientWidth || 1000;
      const h = stage.clientHeight || 360;
      bodies.forEach((b, idx) => {
        const spec = HERO_DISC_SPECS[idx];
        b.r = (spec.sizeDesktop * scale) / 2;
        b.hx = Math.max(b.r + 8, Math.min(w - b.r - 8, spec.homeX * w));
        b.hy = Math.max(b.r + 8, Math.min(h - b.r - 8, spec.homeY * h));
      });
    };

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove, { passive: true });
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", onResize);

    let last = performance.now();
    let rafId = null;

    const step = (now) => {
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const w = stage.clientWidth || 1000;
      const h = stage.clientHeight || 360;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (pointer.dragIndex === i) {
          const targetX = pointer.x - pointer.dragOffsetX;
          const targetY = pointer.y - pointer.dragOffsetY;
          b.vx = (targetX - b.x) / Math.max(dt, 0.016);
          b.vy = (targetY - b.y) / Math.max(dt, 0.016);
          b.x = targetX;
          b.y = targetY;
          b.rot += (pointer.vx * 0.25 - b.rot) * 0.15;
          continue;
        }

        // Gentle spring back to constellation home + subtle organic idle float
        const floatY = Math.sin(now * 0.0014 + i * 1.1) * 5;
        const floatX = Math.cos(now * 0.0011 + i * 1.4) * 3.5;
        const springK = 5.4;
        b.vx += (b.hx + floatX - b.x) * springK * dt;
        b.vy += (b.hy + floatY - b.y) * springK * dt;

        // Cursor push repulsion field
        if (pointer.active && pointer.dragIndex === -1) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          const pushRadius = b.r + 74;
          if (dist > 0.1 && dist < pushRadius) {
            const strength = (1 - dist / pushRadius) * 620;
            b.vx += ((dx / dist) * strength + pointer.vx * 22) * dt;
            b.vy += ((dy / dist) * strength + pointer.vy * 22) * dt;
            b.vrot += (pointer.vx * 0.12 - b.vrot) * 0.2;
          }
        }

        // Velocity damping
        const damp = Math.pow(0.06, dt);
        b.vx *= damp;
        b.vy *= damp;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        b.vrot *= Math.pow(0.05, dt);
        b.rot += (b.vrot - b.rot * 2.5) * dt;

        // Keep inside stage boundaries
        const pad = 6;
        if (b.x - b.r < pad) {
          b.x = pad + b.r;
          b.vx = Math.abs(b.vx) * 0.6;
        } else if (b.x + b.r > w - pad) {
          b.x = w - pad - b.r;
          b.vx = -Math.abs(b.vx) * 0.6;
        }
        if (b.y - b.r < pad) {
          b.y = pad + b.r;
          b.vy = Math.abs(b.vy) * 0.6;
        } else if (b.y + b.r > h - pad) {
          b.y = h - pad - b.r;
          b.vy = -Math.abs(b.vy) * 0.6;
        }
      }

      // Circle-circle elastic collision resolution
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r + 8;
          if (dist > 0.01 && dist < minDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.5;
            if (pointer.dragIndex !== i) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
            }
            if (pointer.dragIndex !== j) {
              b.x += nx * overlap;
              b.y += ny * overlap;
            }
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const impulse = -0.82 * velAlongNormal;
              if (pointer.dragIndex !== i) {
                a.vx -= impulse * nx;
                a.vy -= impulse * ny;
              }
              if (pointer.dragIndex !== j) {
                b.vx += impulse * nx;
                b.vy += impulse * ny;
              }
            }
          }
        }
      }

      pointer.vx *= 0.82;
      pointer.vy *= 0.82;
      applyDOM();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className={cn(
        "relative w-full h-[260px] sm:h-[340px] lg:h-[400px] touch-none select-none overflow-hidden",
        className,
      )}
    >
      {HERO_DISC_SPECS.map((disc, idx) => {
        const pxSize = Math.round(disc.sizeDesktop * readyScale);
        return (
          <div
            key={disc.id}
            ref={(el) => {
              discRefs.current[idx] = el;
            }}
            style={{
              width: `${pxSize}px`,
              height: `${pxSize}px`,
              backgroundColor: disc.bg,
              color: disc.ink,
            }}
            className={cn(
              "absolute top-0 left-0 rounded-full border flex flex-col items-center justify-center text-center shadow-[0_18px_36px_rgba(0,0,0,0.12)] cursor-grab active:cursor-grabbing will-change-transform",
              disc.ring,
            )}
          >
            {disc.logo ? (
              <div className="flex flex-col items-center justify-center gap-1 px-2">
                <img
                  src={disc.logo}
                  alt={disc.label}
                  draggable={false}
                  className={cn(
                    "object-contain pointer-events-none",
                    pxSize < 90 ? "h-5 w-10" : "h-8 w-16 sm:h-9 sm:w-20",
                  )}
                />
                <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.08em] opacity-75">
                  {disc.sub}
                </span>
              </div>
            ) : disc.featured ? (
              <div className="flex flex-col items-center justify-center px-3">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1A2FFB] mb-2" />
                <span className="font-condensed text-[34px] sm:text-[52px] leading-none tracking-tight">
                  {disc.label}
                </span>
                <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.12em] text-white/75 mt-1.5">
                  {disc.sub}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-2">
                <span className="font-condensed text-lg sm:text-2xl leading-none tracking-wide">
                  {disc.label}
                </span>
                <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.08em] opacity-75 mt-1">
                  {disc.sub}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * 6. Interactive 2D Gravity Pill Pit ("(GRAB ONE. THROW IT.)").
 * Pills drop into the pit on scroll with gravity, bounce, and full drag-and-throw physics.
 */
export function InteractivePillPit({
  pills = [],
  tone = "cobalt",
  caption = "(GRAB ONE. THROW IT.)",
  className,
}) {
  const containerRef = useRef(null);
  const pillRefs = useRef([]);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = containerRef.current;
    if (!stage || !entered) return;

    const reduced = prefersReducedMotion();
    const w = stage.clientWidth || 900;
    const h = stage.clientHeight || 260;

    // Measure pill dimensions
    const bodies = pills.map((p, idx) => {
      const node = pillRefs.current[idx];
      const pw = node ? node.offsetWidth : 150;
      const ph = node ? node.offsetHeight : 44;
      const cols = Math.max(2, Math.min(5, Math.floor(w / 185)));
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellW = w / cols;
      const startX = Math.max(
        pw / 2 + 10,
        Math.min(w - pw / 2 - 10, cellW * col + cellW / 2 + ((idx % 2) * 14 - 7)),
      );
      const restingY = h - ph / 2 - 14 - row * (ph + 12);

      return {
        x: startX,
        y: reduced ? Math.max(ph / 2 + 8, restingY) : -60 - idx * 38,
        vx: reduced ? 0 : ((idx % 3) - 1) * 35,
        vy: 0,
        w: pw,
        h: ph,
        rot: ((idx % 5) - 2) * 3.2,
        vrot: reduced ? 0 : ((idx % 2 === 0 ? 1 : -1) * 18),
        sleeping: false,
      };
    });

    const applyDOM = () => {
      for (let i = 0; i < bodies.length; i++) {
        const node = pillRefs.current[i];
        const b = bodies[i];
        if (!node || !b) continue;
        node.style.transform = `translate3d(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
        node.style.opacity = "1";
      }
    };

    applyDOM();
    if (reduced) return;

    const drag = {
      index: -1,
      offsetX: 0,
      offsetY: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    };

    const getLocal = (e) => {
      const rect = stage.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerDown = (e) => {
      const pos = getLocal(e);
      for (let i = bodies.length - 1; i >= 0; i--) {
        const b = bodies[i];
        if (
          Math.abs(pos.x - b.x) <= b.w / 2 + 6 &&
          Math.abs(pos.y - b.y) <= b.h / 2 + 6
        ) {
          drag.index = i;
          drag.offsetX = pos.x - b.x;
          drag.offsetY = pos.y - b.y;
          drag.x = pos.x;
          drag.y = pos.y;
          drag.vx = 0;
          drag.vy = 0;
          b.sleeping = false;
          try {
            stage.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          break;
        }
      }
    };

    const onPointerMove = (e) => {
      if (drag.index === -1) return;
      const pos = getLocal(e);
      drag.vx = (pos.x - drag.x) * 48;
      drag.vy = (pos.y - drag.y) * 48;
      drag.x = pos.x;
      drag.y = pos.y;
    };

    const onPointerUp = (e) => {
      if (drag.index !== -1) {
        const b = bodies[drag.index];
        if (b) {
          b.vx = Math.max(-950, Math.min(950, drag.vx));
          b.vy = Math.max(-950, Math.min(950, drag.vy));
          b.vrot = Math.max(-180, Math.min(180, drag.vx * 0.22));
        }
        drag.index = -1;
        try {
          stage.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    };

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove, { passive: true });
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);

    let last = performance.now();
    let rafId = null;

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      const cw = stage.clientWidth || 900;
      const ch = stage.clientHeight || 260;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (drag.index === i) {
          b.x = drag.x - drag.offsetX;
          b.y = drag.y - drag.offsetY;
          b.vx = drag.vx;
          b.vy = drag.vy;
          b.rot += (Math.max(-18, Math.min(18, drag.vx * 0.02)) - b.rot) * 0.2;
          continue;
        }

        // Gravity
        b.vy += 1280 * dt;
        b.vx *= Math.pow(0.45, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vrot * dt;
        b.vrot *= Math.pow(0.12, dt);

        // Walls & floor
        const padX = b.w / 2 + 8;
        const padY = b.h / 2 + 8;

        if (b.x < padX) {
          b.x = padX;
          b.vx = Math.abs(b.vx) * 0.55;
        } else if (b.x > cw - padX) {
          b.x = cw - padX;
          b.vx = -Math.abs(b.vx) * 0.55;
        }

        if (b.y > ch - padY) {
          b.y = ch - padY;
          if (Math.abs(b.vy) > 65) {
            b.vy = -Math.abs(b.vy) * 0.36;
            b.vrot += (b.vx * 0.04);
          } else {
            b.vy = 0;
            b.vx *= 0.85;
            b.rot = Math.max(-10, Math.min(10, b.rot));
          }
        } else if (b.y < padY && b.vy < 0 && b.y > -40) {
          b.y = padY;
          b.vy = Math.abs(b.vy) * 0.4;
        }
      }

      // Pill-pill AABB soft separation so pills stack & bump cleanly
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i];
            const b = bodies[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const overlapX = (a.w + b.w) / 2 + 6 - Math.abs(dx);
            const overlapY = (a.h + b.h) / 2 + 6 - Math.abs(dy);

            if (overlapX > 0 && overlapY > 0) {
              if (overlapY < overlapX) {
                const sign = dy >= 0 ? 1 : -1;
                const push = overlapY * 0.5;
                if (drag.index !== i) a.y -= sign * push;
                if (drag.index !== j) b.y += sign * push;
                const relVy = b.vy - a.vy;
                if (relVy * sign < 0) {
                  const imp = -relVy * 0.35;
                  if (drag.index !== i) a.vy -= imp;
                  if (drag.index !== j) b.vy += imp;
                }
              } else {
                const sign = dx >= 0 ? 1 : -1;
                const push = overlapX * 0.5;
                if (drag.index !== i) a.x -= sign * push;
                if (drag.index !== j) b.x += sign * push;
                const relVx = b.vx - a.vx;
                if (relVx * sign < 0) {
                  const imp = -relVx * 0.35;
                  if (drag.index !== i) a.vx -= imp;
                  if (drag.index !== j) b.vx += imp;
                }
              }
            }
          }
        }
      }

      applyDOM();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
    };
  }, [entered, pills]);

  return (
    <div className={cn("w-full select-none", className)}>
      <div
        ref={containerRef}
        className="relative w-full h-[250px] sm:h-[260px] touch-none overflow-hidden"
      >
        {pills.map((pill, idx) => {
          const isSolid = pill.solid;
          const styleClass =
            tone === "cobalt"
              ? isSolid
                ? "bg-black text-white border-black"
                : "bg-transparent text-white border-white/85 hover:bg-white/10"
              : isSolid
                ? "bg-white text-black border-white"
                : "bg-transparent text-white border-white/70 hover:bg-white/10";

          return (
            <div
              key={pill.label}
              ref={(el) => {
                pillRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className={cn(
                "absolute top-0 left-0 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full border-[1.5px] font-condensed text-base sm:text-xl uppercase tracking-[0.03em] leading-none whitespace-nowrap cursor-grab active:cursor-grabbing will-change-transform shadow-[0_8px_20px_rgba(0,0,0,0.12)]",
                styleClass,
              )}
            >
              {pill.label}
            </div>
          );
        })}
      </div>
      <p
        className={cn(
          "text-center font-mono text-[10px] uppercase tracking-[0.12em] mt-2",
          tone === "cobalt" ? "text-white/80" : "text-[#9BA0AE]",
        )}
      >
        {caption}
      </p>
    </div>
  );
}

/**
 * 7. Smooth height-animated B-Egg / MealMate hairline FAQ accordion.
 */
export function HairlineAccordion({ items = [], defaultOpenIndex = 0, className }) {
  const [openIndex, setOpenIndex] = useState(defaultOpenIndex);

  return (
    <div className={cn("border-t border-black/85", className)}>
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q || idx} className="border-b border-black/20">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="w-full py-5 sm:py-6 flex items-center justify-between gap-6 text-left group cursor-pointer"
            >
              <span className="font-display text-lg sm:text-[21px] font-normal text-black group-hover:text-[#1A2FFB] transition-colors leading-snug">
                {item.q}
              </span>
              <span
                className="relative w-5 h-5 shrink-0 flex items-center justify-center text-black"
                aria-hidden="true"
              >
                <span className="absolute w-4 h-[1.5px] bg-current" />
                <span
                  className={cn(
                    "absolute w-[1.5px] h-4 bg-current transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                    isOpen ? "scale-y-0 rotate-90" : "scale-y-100 rotate-0",
                  )}
                />
              </span>
            </button>
            <div className="accordion-panel" data-open={isOpen ? "true" : "false"}>
              <div className="accordion-panel-inner">
                <p className="pb-6 pr-8 text-sm sm:text-[15px] text-[#686E7E] leading-relaxed max-w-2xl">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 8. Authentic monochrome SVG Barcode for thermal receipt spec blocks.
 */
const BARCODE_WEIGHTS = [
  2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 3, 1,
  2, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2,
];

export function BarcodeGraphic({ code = "DG-2026-GH-001", className }) {
  let cursor = 0;
  const rects = [];
  BARCODE_WEIGHTS.forEach((w, idx) => {
    if (idx % 2 === 0) {
      rects.push({ x: cursor, width: w * 2 });
    }
    cursor += w * 2 + 1.5;
  });

  return (
    <div className={cn("inline-flex flex-col items-start", className)}>
      <svg
        viewBox={`0 0 ${Math.ceil(cursor)} 38`}
        className="h-8 w-auto max-w-full"
        aria-hidden="true"
      >
        {rects.map((r, i) => (
          <rect
            key={i}
            x={r.x}
            y="0"
            width={r.width}
            height="38"
            fill="currentColor"
          />
        ))}
      </svg>
      <span className="font-mono text-[9px] tracking-[0.18em] text-[#686E7E] mt-1">
        {code}
      </span>
    </div>
  );
}

/**
 * 9. Perforated Two-Tone Ticket Pass Card (white spec stub left + obsidian stub right).
 */
export function PerforatedTicketCard({
  eyebrow = "ADMIT ONE · ALL NETWORKS",
  titleLines = ["AGENT", "STOREFRONT", "PASS"],
  accentWordIndex = 1,
  specs = [],
  stubLabel = "SETUP FEE",
  stubValue = "GHS 0",
  stubSub = "Keep 100% of your custom markup.",
  stubAction = null,
  notchBg = "#FFFFFF",
  className,
}) {
  return (
    <div
      className={cn(
        "relative grid grid-cols-1 md:grid-cols-12 rounded-[20px] border border-black/85 bg-white overflow-visible shadow-[0_14px_34px_rgba(0,0,0,0.06)]",
        className,
      )}
    >
      {/* Left White Spec Stub */}
      <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-3">
            ({eyebrow})
          </p>
          <div className="font-condensed text-4xl sm:text-[46px] uppercase leading-[0.94] tracking-[0.01em]">
            {titleLines.map((word, idx) => (
              <span
                key={idx}
                className={cn(
                  "inline-block mr-2",
                  idx === accentWordIndex ? "text-[#1A2FFB]" : "text-black",
                )}
              >
                {word}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {specs.map((spec) => (
            <div key={spec.label} className="pt-2.5 border-t border-black/20">
              <p className="font-mono text-[9px] uppercase tracking-[0.09em] text-[#686E7E]">
                {spec.label}
              </p>
              <p className="text-xs sm:text-sm font-medium text-black mt-1">
                {spec.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Obsidian Stub with Perforation Notches */}
      <div className="relative md:col-span-5 bg-black text-white rounded-b-[19px] md:rounded-bl-none md:rounded-r-[19px] p-6 sm:p-8 flex flex-col justify-between gap-5 border-t md:border-t-0 md:border-l border-dashed border-white/30">
        {/* Top & bottom circular ticket punch notches on desktop */}
        <span
          aria-hidden="true"
          style={{ backgroundColor: notchBg }}
          className="hidden md:block absolute -top-3.5 -left-3.5 w-7 h-7 rounded-full border border-black/85 z-10"
        />
        <span
          aria-hidden="true"
          style={{ backgroundColor: notchBg }}
          className="hidden md:block absolute -bottom-3.5 -left-3.5 w-7 h-7 rounded-full border border-black/85 z-10"
        />

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
            {stubLabel}
          </p>
          <div className="font-condensed text-5xl sm:text-[64px] leading-none text-white mt-2">
            {stubValue}
          </div>
          <p className="text-xs text-[#C4C8D4] mt-3 leading-relaxed">
            {stubSub}
          </p>
        </div>

        {stubAction && <div>{stubAction}</div>}
      </div>
    </div>
  );
}

/**
 * 10. Subtle vertical scroll-linked parallax wrapper for staggered editorial columns.
 */
export function ParallaxColumn({ children, speed = -28, className }) {
  const ref = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let rafId = null;

    const update = () => {
      rafId = null;
      const el = ref.current;
      if (!el) return;
      if (window.innerWidth < 768) {
        el.style.transform = "";
        return;
      }
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      const clamped = Math.max(-1, Math.min(1, progress));
      el.style.transform = `translate3d(0, ${(clamped * speed).toFixed(1)}px, 0)`;
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [speed]);

  return (
    <div ref={ref} className={cn("will-change-transform", className)}>
      {children}
    </div>
  );
}
