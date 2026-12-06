import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Reveal,
  LusionPill,
  LusionScrollBar,
  LusionPreloader,
  useSpringTilt,
} from "../../components/ui";
import { useCountUp } from "../../hooks";
import { ordersApi } from "../../api";

function formatCount(value, decimals) {
  if (decimals > 0) return value.toFixed(decimals);
  if (value >= 1000) {
    return (value / 1000).toFixed(1).replace(/\.0$/, "") + "K+";
  }
  return Math.round(value).toLocaleString();
}

function StatCounter({ target, fallback, isLoading, suffix = "", decimals = 0 }) {
  const numeric = Number.isFinite(target) ? target : fallback;
  const animated = useCountUp(numeric, { start: !isLoading });
  return (
    <span className="tabular-nums">
      {isLoading ? "..." : `${formatCount(animated, decimals)}${suffix}`}
    </span>
  );
}

function CrossMark({ className = "w-3.5 h-3.5 text-black" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M7 1V13M1 7H13" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function ThinArrow({ className = "w-6 h-6" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M4 12H20M20 12L13.5 5.5M20 12L13.5 18.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NETWORK_CARDS = [
  {
    tag: "MTN GHANA, VERIFICATION CHECK",
    title: "MTN Data Bundles",
    image: "/assets/photo-hero-mobile.jpg",
    imagePos: "object-top",
    logo: "/assets/logo-mtn.png",
    logoBg: "#FFCC00",
    to: "/register",
  },
  {
    tag: "TELECEL GHANA, DIRECT TOP-UP",
    title: "Telecel Data Bundles",
    image: "/assets/photo-customer-lifestyle.jpg",
    imagePos: "object-center",
    logo: "/assets/logo-telecel.png",
    logoBg: "#FFFFFF",
    to: "/register",
  },
  {
    tag: "AT GHANA, BIG TIME AND ISHARE",
    title: "AT Data Bundles",
    image: "/assets/photo-agent-studio.jpg",
    imagePos: "object-top",
    logo: "/assets/logo-at.png",
    logoBg: "#FFFFFF",
    to: "/register",
  },
  {
    tag: "RESELLERS, CUSTOM MARKUPS AND SUB-AGENTS",
    title: "Agent Storefront Portal",
    image: "/assets/hero-lusion-3d.jpg",
    imagePos: "object-center",
    logo: null,
    logoBg: "#FFFFFF",
    to: "/login",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkHeader, setDarkHeader] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [trackInput, setTrackInput] = useState("");
  const heroTiltRef = useSpringTilt(7);

  const { data: statsData, isLoading } = useQuery({
    queryKey: ["publicStats"],
    queryFn: () => ordersApi.getPublicStats(),
    staleTime: 5 * 60 * 1000,
  });

  const stats = statsData?.data || {};

  // Dynamic Lusion scroll theme detection (flips fixed header ink over obsidian band)
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
      const darkBand = document.getElementById("obsidian-showcase");
      if (darkBand) {
        const rect = darkBand.getBoundingClientRect();
        setDarkHeader(rect.top <= 72 && rect.bottom >= 72);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleQuickTrack = (e) => {
    e.preventDefault();
    const trimmed = trackInput.trim();
    if (!trimmed) {
      navigate("/track");
      return;
    }
    navigate(`/track?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black relative">
      <LusionPreloader />
      <LusionScrollBar />

      {/* Backdrop sits below z-50 header so Close button and Menu card remain directly clickable */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/15"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Fixed Lusion Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
          scrolled
            ? darkHeader && !menuOpen
              ? "bg-black/85 backdrop-blur-md"
              : "bg-[#F0F1FA]/88 backdrop-blur-md"
            : "bg-transparent pointer-events-none"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px] py-4 sm:py-6 flex items-center justify-between">
          <Link
            to="/"
            className={`pointer-events-auto font-display text-lg sm:text-xl font-medium tracking-[0.09em] transition-colors duration-300 ${
              darkHeader && !menuOpen ? "text-white" : "text-black"
            }`}
          >
            DATAGUY
          </Link>

          <div className="pointer-events-auto flex items-center gap-3 relative">
            <div className="hidden sm:block">
              <LusionPill to="/register" variant="charcoal">
                Start Selling
              </LusionPill>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#E4E6EF] hover:bg-white text-black text-xs font-medium uppercase tracking-[0.06em] whitespace-nowrap transition-colors duration-300 cursor-pointer"
              aria-expanded={menuOpen}
              aria-label="Toggle navigation menu"
            >
              <span>{menuOpen ? "Close" : "Menu"}</span>
              <span
                className={`inline-flex items-center gap-1 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.1,1)] ${
                  menuOpen ? "rotate-90" : "rotate-0"
                }`}
              >
                <span className="w-1 h-1 rounded-full bg-black" />
                <span className="w-1 h-1 rounded-full bg-black" />
              </span>
            </button>

            {/* Authentic Lusion Staggered Floating Menu Stack */}
            <div
              className={`absolute right-0 top-[calc(100%+12px)] w-[290px] z-50 flex flex-col gap-2.5 ${
                menuOpen
                  ? "lusion-menu-open pointer-events-auto"
                  : "pointer-events-none"
              }`}
            >
              <div
                className="lusion-menu-card bg-white rounded-[12px] p-5 lusion-shadow flex flex-col gap-3"
                style={{ transitionDelay: menuOpen ? "0ms" : "90ms" }}
              >
                {[
                  { label: "Home", to: "/", active: true },
                  { label: "Track Order", to: "/track" },
                  { label: "Agent Login", to: "/login" },
                  { label: "Become an Agent", to: "/register" },
                  { label: "Support", to: "/support" },
                ].map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between py-1 text-sm uppercase tracking-[0.05em] text-black hover:text-[#1A2FFB] transition-colors"
                  >
                    <span className={item.active ? "font-medium" : "font-normal"}>
                      {item.label}
                    </span>
                    {item.active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-black" />
                    )}
                  </Link>
                ))}
              </div>

              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="lusion-menu-card bg-black text-white rounded-[12px] px-5 py-4 flex items-center justify-between hover:bg-[#1A2FFB] transition-colors"
                style={{ transitionDelay: menuOpen ? "70ms" : "40ms" }}
              >
                <span className="text-xs font-medium uppercase tracking-[0.06em]">
                  Agent Portal
                </span>
                <ThinArrow className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* SECTION 1: HERO (Offset Regular Headline + 3D Studio Viewport + 4 Crosshairs) */}
      <section className="pt-28 sm:pt-32 pb-12 max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px]">
        <div className="lg:pl-[18%] mb-8 sm:mb-10 animate-fade-in-up">
          <h1 className="font-display text-3xl sm:text-5xl lg:text-[48px] font-normal text-black leading-[1.08] max-w-[740px]">
            Buy and sell mobile data across Ghana without delays.
          </h1>
        </div>

        {/* Sculptural 3D Hero Stage with Second-Order Mouse Spring */}
        <div className="relative rounded-[20px] overflow-hidden bg-[#101219] aspect-[16/10] sm:aspect-[16/9] lg:h-[560px] lg:aspect-auto w-full animate-fade-in-up animation-delay-150">
          <div
            ref={heroTiltRef}
            className="w-full h-full will-change-transform scale-[1.03]"
          >
            <img
              src="/assets/hero-lusion-3d.jpg"
              alt="Minimalist 3D geometric mobile data sculpture"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="absolute left-5 bottom-5 sm:left-7 sm:bottom-7 inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.08em]">
              MTN, Telecel, and AT live delivery
            </span>
          </div>
        </div>

        {/* Lusion 4-Crosshair Anchor Bar */}
        <div className="mt-7 flex items-center justify-between py-2">
          <CrossMark />
          <CrossMark className="hidden sm:block w-3.5 h-3.5 text-black" />
          <span className="font-display text-[11px] font-medium uppercase tracking-[0.12em] text-black">
            Scroll to explore
          </span>
          <CrossMark className="hidden sm:block w-3.5 h-3.5 text-black" />
          <CrossMark />
        </div>
      </section>

      {/* SECTION 2: STATEMENT (Lusion Asymmetric Editorial Pacing + B-Egg Hairlines) */}
      <section className="py-16 sm:py-24 max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px]">
        <Reveal>
          <h2 className="font-display text-4xl sm:text-6xl lg:text-[74px] font-normal text-black leading-[1.02] max-w-[820px] mb-12 sm:mb-16">
            Simple prices,
            <br />
            fast delivery.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Left quiet hairline spec table */}
          <Reveal className="lg:col-span-5">
            <div className="border-t border-[#E4E6EF]">
              {[
                ["Networks", "MTN, Telecel, and AT"],
                ["Payment", "Mobile Money and Card"],
                ["Delivery", "Direct to recipient line"],
                ["Verification", "Live MTN number check"],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between py-3.5 border-b border-[#E4E6EF] gap-4"
                >
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[#686E7E]">
                    {k}
                  </span>
                  <span className="text-sm text-black text-right">{v}</span>
                </div>
              ))}
            </div>
          </Reveal>

          {/* Right editorial copy + white dot-flood CTA */}
          <Reveal delay={120} className="lg:col-span-7 lg:pl-10 space-y-7">
            <p className="text-lg sm:text-xl text-[#181A20] leading-[1.55] max-w-[540px]">
              Order affordable mobile data bundles for yourself or your family in a few taps. If you sell data, open a free agent account, set your own prices, share your store link, and withdraw your profits anytime.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <LusionPill to="/register" variant="white">
                Start Selling Now
              </LusionPill>
              <LusionPill to="/track" variant="soft">
                Track an Order
              </LusionPill>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SECTION 3: NETWORKS AND TOOLS (Lusion 2-Column Borderless Project Grid) */}
      <section className="pt-8 pb-24 sm:pb-28 max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px]">
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 sm:mb-16">
          <h2 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-normal text-black leading-[1.06]">
            Networks and tools
          </h2>
          <p className="text-base text-[#686E7E] max-w-sm leading-relaxed">
            Pick a network to sell or buy live bundles, or sign in to manage your storefront.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-14 sm:gap-y-20">
          {NETWORK_CARDS.map((card, idx) => (
            <Reveal key={card.title} delay={idx * 90}>
              <Link to={card.to} className="lusion-project-card block group">
                <div className="relative rounded-[15px] overflow-hidden bg-[#101219] aspect-[16/10.5] mb-4">
                  <img
                    src={card.image}
                    alt={card.title}
                    className={`project-media-img w-full h-full object-cover ${card.imagePos}`}
                    loading="lazy"
                  />
                  {card.logo && (
                    <div
                      className="absolute left-4 bottom-4 rounded-[10px] px-3 py-2 lusion-shadow flex items-center justify-center"
                      style={{ backgroundColor: card.logoBg }}
                    >
                      <img
                        src={card.logo}
                        alt={card.title}
                        className="h-6 w-14 object-contain"
                      />
                    </div>
                  )}
                </div>

                <div className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[#686E7E] mb-2">
                  {card.tag}
                </div>
                <div className="flex items-center gap-3 text-black">
                  <ThinArrow className="project-arrow w-6 h-6 shrink-0" />
                  <h3 className="font-display text-2xl sm:text-[32px] font-normal leading-tight">
                    {card.title}
                  </h3>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>

        <div className="mt-16 flex justify-center">
          <LusionPill to="/register" variant="white">
            Create Free Agent Account
          </LusionPill>
        </div>
      </section>

      {/* SECTION 4: OBSIDIAN CONTRAST BAND (#000000) */}
      <section
        id="obsidian-showcase"
        className="bg-black text-white py-24 sm:py-32"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px] space-y-16">
          <Reveal className="space-y-5 max-w-[920px]">
            <p className="font-mono text-xs uppercase tracking-[0.1em] text-[#9BA0AE]">
              Built for Ghana
            </p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-normal leading-[1.06]">
              Run your own data shop or buy for yourself in seconds.
            </h2>
          </Reveal>

          {/* 3-Column Hairline Metrics (Live Backend Stats) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            <Reveal className="py-7 border-y border-[#2B2E3A]">
              <div className="font-display text-4xl sm:text-5xl font-normal text-white mb-2">
                <StatCounter
                  target={stats.ordersDelivered}
                  fallback={142800}
                  isLoading={isLoading}
                />
              </div>
              <p className="text-sm text-[#9BA0AE]">
                Bundles delivered across Ghana
              </p>
            </Reveal>

            <Reveal delay={90} className="py-7 border-y border-[#2B2E3A]">
              <div className="font-display text-4xl sm:text-5xl font-normal text-white mb-2">
                <StatCounter
                  target={stats.activeAgents}
                  fallback={5000}
                  isLoading={isLoading}
                />
              </div>
              <p className="text-sm text-[#9BA0AE]">
                Active agents and sub-agents selling daily
              </p>
            </Reveal>

            <Reveal delay={180} className="py-7 border-y border-[#2B2E3A]">
              <div className="font-display text-4xl sm:text-5xl font-normal text-white mb-2">
                <StatCounter
                  target={stats.successRate}
                  fallback={99.4}
                  isLoading={isLoading}
                  suffix="%"
                  decimals={1}
                />
              </div>
              <p className="text-sm text-[#9BA0AE]">
                Fulfillment reliability across MTN, Telecel, and AT
              </p>
            </Reveal>
          </div>

          <Reveal className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <p className="text-base sm:text-lg text-[#9BA0AE] max-w-xl leading-relaxed">
              Agents set custom prices for every bundle, invite sub-agents, and withdraw profits straight to Mobile Money.
            </p>
            <LusionPill to="/register" variant="white">
              Open Agent Account
            </LusionPill>
          </Reveal>
        </div>
      </section>

      {/* SECTION 5: PURE WHITE LUSION FOOTER */}
      <footer className="bg-white text-black pt-20 pb-12">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[72px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-16">
            {/* Left Contact and Links */}
            <div className="lg:col-span-6 grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <div className="font-display text-base font-medium tracking-[0.08em]">
                  DATAGUY
                </div>
                <div className="text-sm text-[#686E7E] leading-7">
                  <p>Accra, Ghana</p>
                  <p>support@dataguy.shop</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 text-sm">
                <Link to="/track" className="hover:text-[#1A2FFB] transition-colors">
                  Track Order
                </Link>
                <Link to="/login" className="hover:text-[#1A2FFB] transition-colors">
                  Agent Login
                </Link>
                <Link to="/register" className="hover:text-[#1A2FFB] transition-colors">
                  Become an Agent
                </Link>
                <Link to="/support" className="hover:text-[#1A2FFB] transition-colors">
                  Support
                </Link>
                <Link to="/terms" className="hover:text-[#1A2FFB] transition-colors">
                  Terms of Service
                </Link>
                <Link to="/privacy" className="hover:text-[#1A2FFB] transition-colors">
                  Privacy Policy
                </Link>
              </div>
            </div>

            {/* Right Quick Track Input (Lusion borderless #F0F1FA 18px box) */}
            <div className="lg:col-span-6 space-y-5">
              <h3 className="font-display text-3xl sm:text-4xl font-normal leading-[1.1]">
                Track an order
                <br />
                anytime
              </h3>
              <form onSubmit={handleQuickTrack} className="relative max-w-lg">
                <input
                  type="text"
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Enter your order ID or phone number"
                  className="w-full h-14 pl-5 pr-14 rounded-[18px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:ring-2 focus:ring-black/15"
                />
                <button
                  type="submit"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-black hover:bg-black hover:text-white transition-colors cursor-pointer"
                  aria-label="Track order"
                >
                  <ThinArrow className="w-5 h-5" />
                </button>
              </form>
            </div>
          </div>

          <div className="pt-7 border-t border-[#E4E6EF] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#686E7E]">
            <p>Copyright 2026 DataGuy Ghana. All rights reserved.</p>
            <p className="font-mono">MTN, Telecel, and AT bundles.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
