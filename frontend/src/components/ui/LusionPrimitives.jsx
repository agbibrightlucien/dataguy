import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../utils/helpers";

function CleanArrow({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M3 8H13M13 8L8.5 3.5M13 8L8.5 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Signature Lusion dot-flood pill CTA.
 * Resting: pure white (with black dot) or obsidian black (with white dot).
 * Hover: dot floods 46x in #1A2FFB while arrow glides in from the left.
 */
export function LusionPill({
  to,
  href,
  onClick,
  children,
  variant = "white",
  className,
  type = "button",
  disabled = false,
  ...props
}) {
  const isCharcoal = variant === "charcoal";
  const baseClass = isCharcoal
    ? cn(
        "lusion-talk-pill px-5 py-3 text-xs font-medium uppercase tracking-[0.06em]",
        disabled && "opacity-50 pointer-events-none",
        className
      )
    : cn(
        "lusion-pill px-6 py-3.5 text-xs font-medium uppercase tracking-[0.06em]",
        variant === "white" && "bg-white text-black lusion-shadow",
        variant === "dark" && "bg-black text-white",
        variant === "soft" && "bg-[#E4E6EF] text-black",
        disabled && "opacity-50 pointer-events-none",
        className
      );

  const inner = isCharcoal ? (
    <>
      <span className="talk-arrow">
        <CleanArrow className="w-3.5 h-3.5" />
      </span>
      <span className="talk-text">{children}</span>
      <span className="talk-dot" />
    </>
  ) : (
    <>
      <span className="lusion-pill-flood" />
      <span
        className={cn(
          "lusion-pill-dot",
          variant === "dark" ? "bg-white" : "bg-black"
        )}
      />
      <span className="lusion-pill-arrow text-white">
        <CleanArrow className="w-3.5 h-3.5" />
      </span>
      <span className="lusion-pill-label">{children}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={baseClass} {...props}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={baseClass} {...props}>
        {inner}
      </a>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={baseClass}
      {...props}
    >
      {inner}
    </button>
  );
}

/**
 * Official Ghana telecom carrier logo chip (MTN, Telecel, AT).
 */
export function CarrierLogo({ network, showLabel = true, size = "md", className }) {
  const key = String(network || "").toUpperCase();
  let src = "/assets/logo-mtn.png";
  let bg = "#FFCC00";
  let label = "MTN";
  let needsBorder = false;

  if (key.includes("TELECEL") || key.includes("VODA")) {
    src = "/assets/logo-telecel.png";
    bg = "#FFFFFF";
    label = "Telecel";
    needsBorder = true;
  } else if (key.includes("AT") || key.includes("AIRTEL") || key.includes("TIGO")) {
    src = "/assets/logo-at.png";
    bg = "#FFFFFF";
    label = key.includes("BIGTIME")
      ? "AT Big Time"
      : key.includes("ISHARE")
      ? "AT iShare"
      : "AT";
    needsBorder = true;
  }

  const boxSize =
    size === "lg"
      ? "w-14 h-10 p-1.5 rounded-xl"
      : size === "sm"
      ? "w-7 h-5 p-0.5 rounded-md"
      : "w-9 h-6 p-1 rounded-lg";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center shrink-0 overflow-hidden",
          boxSize,
          needsBorder && "border border-[#E4E6EF]"
        )}
        style={{ backgroundColor: bg }}
      >
        <img
          src={src}
          alt={label}
          className="w-full h-full object-contain"
          loading="lazy"
        />
      </span>
      {showLabel && (
        <span className="font-medium text-black whitespace-nowrap">{label}</span>
      )}
    </span>
  );
}

/**
 * Slim auto-hiding vertical scroll bar inspired by Lusion's ScrollManager.
 */
export function LusionScrollBar() {
  const [state, setState] = useState({ visible: false, top: 0, height: 20 });
  const timerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      const docH =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docH <= 0) return;
      const ratio = Math.min(1, Math.max(0, window.scrollY / docH));
      const thumbPct = Math.max(
        14,
        (window.innerHeight / document.documentElement.scrollHeight) * 100
      );
      setState({
        visible: true,
        height: thumbPct,
        top: ratio * (100 - thumbPct),
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setState((s) => ({ ...s, visible: false }));
      }, 650);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "fixed right-2.5 top-6 bottom-6 w-[3px] z-40 pointer-events-none transition-opacity duration-300 hidden md:block",
        state.visible ? "opacity-100" : "opacity-0"
      )}
    >
      <div className="relative w-full h-full bg-black/10 rounded-full overflow-hidden">
        <div
          className="absolute left-0 right-0 bg-black rounded-full transition-transform duration-75"
          style={{
            height: `${state.height}%`,
            top: `${state.top}%`,
          }}
        />
      </div>
    </div>
  );
}

/**
 * Minimalist sub-second preloader inspired by Lusion's Preloader (black ground,
 * center white fill bar, bottom-left rolling tabular counter 000 to 100).
 * Runs once per browser session on the Landing page so repeat visits feel instant.
 */
export function LusionPreloader() {
  const [done, setDone] = useState(() => {
    if (typeof window === "undefined") return true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    return sessionStorage.getItem("dataguy_preloaded") === "1";
  });
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (done) return;
    let raf;
    const start = performance.now();
    const duration = 620;

    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      // Fast ease-out curve
      const eased = 1 - Math.pow(1 - p, 3);
      setProgress(Math.round(eased * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setFading(true);
        sessionStorage.setItem("dataguy_preloaded", "1");
        setTimeout(() => setDone(true), 380);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [done]);

  if (done) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[100] bg-black text-white flex flex-col justify-between p-8 sm:p-12 transition-opacity duration-350 pointer-events-none",
        fading ? "opacity-0" : "opacity-100"
      )}
      aria-hidden="true"
    >
      <div className="font-mono text-xs tracking-[0.14em] text-[#9BA0AE]">
        DATAGUY
      </div>

      <div className="mx-auto w-44 sm:w-56 h-2 bg-[#2B2E3A] rounded-sm overflow-hidden">
        <div
          className="h-full bg-white transition-all duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="font-mono text-5xl sm:text-7xl font-normal tracking-tight tabular-nums leading-none">
        {String(progress).padStart(3, "0")}
      </div>
    </div>
  );
}
