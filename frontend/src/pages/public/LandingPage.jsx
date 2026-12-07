import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Reveal,
  LusionPill,
  LusionScrollBar,
  LusionPreloader,
  SectionSpine,
  MaskedHeading,
  LiquidWaveDivider,
  VelocityMarquee,
  HeroPhysicsNodes,
  InteractivePillPit,
  HairlineAccordion,
  BarcodeGraphic,
  PerforatedTicketCard,
  ParallaxColumn,
} from "../../components/ui";
import { useCountUp } from "../../hooks";
import { ordersApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";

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

function ThinArrow({ className = "w-5 h-5" }) {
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

const MARQUEE_ITEMS = [
  "MTN NON-EXPIRY",
  "TELECEL DIRECT",
  "AT ISHARE",
  "AT BIG TIME",
  "INSTANT MOMO",
  "AGENT STOREFRONTS",
  "USSD READY",
];

const HOW_IT_WORKS_STEPS = [
  {
    meta: "STEP 01 · 15 SECONDS",
    title: "Pick a bundle",
    desc: "Choose MTN, Telecel, or AT data packages from any agent store link or USSD menu.",
  },
  {
    meta: "STEP 02 · MOBILE MONEY",
    title: "Pay once by MoMo",
    desc: "Approve the Mobile Money or card prompt right on your phone. No wallet top-up needed for buyers.",
  },
  {
    meta: "STEP 03 · AUTOMATED",
    title: "We verify it live",
    desc: "Payment is confirmed automatically and MTN numbers are checked before delivery starts.",
  },
  {
    meta: "STEP 04 · STRAIGHT TO SIM",
    title: "Delivered to your line",
    desc: "Your bundle lands directly on the recipient phone and you can follow live status anytime.",
  },
];

const SHOWCASE_CARDS = [
  {
    badge: "MOST REQUESTED",
    badgeTone: "bg-black text-white",
    meta: "MTN GHANA · NON-EXPIRY · VERIFIED",
    title: "MTN DATA BUNDLES",
    stamp: "MTN",
    image: "/assets/photo-hero-mobile.jpg",
    imagePos: "object-top",
    logo: "/assets/logo-mtn.png",
    logoBg: "#FFCC00",
    to: "/register",
  },
  {
    badge: "DIRECT TOP-UP",
    badgeTone: "bg-white text-black",
    meta: "TELECEL GHANA · FAST DISPATCH",
    title: "TELECEL DATA BUNDLES",
    stamp: "TEL",
    image: "/assets/photo-customer-lifestyle.jpg",
    imagePos: "object-center",
    logo: "/assets/logo-telecel.png",
    logoBg: "#FFFFFF",
    to: "/register",
  },
  {
    badge: "TWO PLANS",
    badgeTone: "bg-white text-black",
    meta: "AT GHANA · ISHARE & BIG TIME",
    title: "AT DATA PACKAGES",
    stamp: "AT",
    image: "/assets/photo-agent-studio.jpg",
    imagePos: "object-top",
    logo: "/assets/logo-at.png",
    logoBg: "#FFFFFF",
    to: "/register",
  },
  {
    badge: "RESELLER TOOLS",
    badgeTone: "bg-[#1A2FFB] text-white",
    meta: "CUSTOM MARKUPS · SUB-AGENTS · WALLET",
    title: "AGENT STOREFRONT PORTAL",
    stamp: "PRO",
    image: "/assets/hero-lusion-3d.jpg",
    imagePos: "object-center",
    logo: null,
    logoBg: "#FFFFFF",
    to: "/login",
  },
];

const FEATURE_PIT_PILLS = [
  { label: "NO EXPIRY", solid: true },
  { label: "PAY WITH MOMO", solid: false },
  { label: "SET YOUR OWN PRICES", solid: false },
  { label: "INSTANT WALLET", solid: true },
  { label: "MTN / TELECEL / AT", solid: false },
  { label: "SUB-AGENT NETWORK", solid: true },
  { label: "LIVE TRACKING", solid: false },
  { label: "USSD READY", solid: false },
  { label: "NO APP NEEDED", solid: true },
];

const NEVER_ON_BILL = [
  { label: "Monthly platform subscription", tag: "GHS 0" },
  { label: "Hidden storefront setup fees", tag: "GHS 0" },
  { label: "Minimum daily sales quota", tag: "NONE" },
  { label: "Approval wait or paperwork", tag: "INSTANT" },
  { label: "Manual order reconciliation", tag: "AUTOMATED" },
  { label: "Sub-agent invite limit", tag: "UNLIMITED" },
];

const HOME_FAQS = [
  {
    q: "Who is DataGuy built for?",
    a: "Anyone in Ghana buying affordable MTN, Telecel, or AT data bundles, and anyone who wants to sell data online with their own branded store link and custom profit margins.",
  },
  {
    q: "How fast do data bundles arrive?",
    a: "Most orders confirm and dispatch right after Mobile Money approval. Typical delivery takes a few minutes, and you can follow live status on the Track Order page.",
  },
  {
    q: "How do agents earn money on DataGuy?",
    a: "You set your own selling price above our base wholesale rate for each bundle. Every time a customer buys through your link or USSD code, your profit credits straight to your wallet for Mobile Money withdrawal.",
  },
  {
    q: "Can I recruit sub-agents under my store?",
    a: "Yes. Share your invite link from your dashboard, set sub-agent wholesale prices, and earn a parent commission automatically on every bundle your sub-agents sell.",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkHeader, setDarkHeader] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [trackInput, setTrackInput] = useState("");
  const [dailyBundles, setDailyBundles] = useState(25);
  const [markupPerBundle, setMarkupPerBundle] = useState(1.5);

  const { data: statsData, isLoading } = useQuery({
    queryKey: ["publicStats"],
    queryFn: () => ordersApi.getPublicStats(),
    staleTime: 5 * 60 * 1000,
  });

  const stats = statsData?.data || {};
  const weeklyProfit = dailyBundles * markupPerBundle * 7;
  const monthlyProfit = dailyBundles * markupPerBundle * 30;

  // Flip fixed header contrast cleanly over any dark or cobalt full-bleed band
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
      const darkBands = document.querySelectorAll("[data-dark-band='true']");
      let overDark = false;
      darkBands.forEach((band) => {
        const rect = band.getBoundingClientRect();
        if (rect.top <= 72 && rect.bottom >= 72) {
          overDark = true;
        }
      });
      setDarkHeader(overDark);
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

  const leftCards = SHOWCASE_CARDS.filter((_, idx) => idx % 2 === 0);
  const rightCards = SHOWCASE_CARDS.filter((_, idx) => idx % 2 === 1);

  return (
    <div className="min-h-screen bg-white text-black relative">
      <LusionPreloader />
      <LusionScrollBar />

      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/15"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Fixed Editorial Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
          scrolled
            ? darkHeader && !menuOpen
              ? "bg-black/82 backdrop-blur-md"
              : "bg-white/90 backdrop-blur-md border-b border-[#E4E6EF]/70"
            : "bg-transparent pointer-events-none"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px] py-4 sm:py-5 flex items-center justify-between gap-4">
          <Link
            to="/"
            className={`pointer-events-auto inline-flex items-baseline gap-1 font-display text-lg sm:text-xl font-semibold tracking-[-0.02em] transition-colors duration-300 ${
              darkHeader && !menuOpen ? "text-white" : "text-black"
            }`}
          >
            <span>DataGuy</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.08em] opacity-60">
              GH
            </span>
          </Link>

          <p
            className={`hidden xl:block font-mono text-[10px] uppercase tracking-[0.1em] transition-colors duration-300 ${
              darkHeader && !menuOpen ? "text-white/75" : "text-[#686E7E]"
            }`}
          >
            MTN, TELECEL & AT BUNDLES · INSTANT MOBILE MONEY
          </p>

          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 relative">
            <div className="hidden sm:block">
              <LusionPill to="/register" variant="dark" className="py-2.5 px-5">
                Start Selling
              </LusionPill>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#F0F1FA] hover:bg-[#E4E6EF] text-black text-xs font-medium uppercase tracking-[0.06em] whitespace-nowrap transition-colors duration-200 cursor-pointer"
              aria-expanded={menuOpen}
              aria-label="Toggle navigation menu"
            >
              <span>{menuOpen ? "Close" : "Menu"}</span>
              <span
                className={`grid grid-cols-2 gap-[3px] transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.1,1)] ${
                  menuOpen ? "rotate-45" : "rotate-0"
                }`}
              >
                <span className="w-1 h-1 rounded-full bg-black" />
                <span className="w-1 h-1 rounded-full bg-black" />
                <span className="w-1 h-1 rounded-full bg-black" />
                <span className="w-1 h-1 rounded-full bg-black" />
              </span>
            </button>

            {/* Staggered Floating Menu Stack */}
            <div
              className={`absolute right-0 top-[calc(100%+12px)] w-[290px] z-50 flex flex-col gap-2.5 ${
                menuOpen
                  ? "lusion-menu-open pointer-events-auto"
                  : "pointer-events-none"
              }`}
            >
              <div
                className="lusion-menu-card bg-white rounded-[14px] p-5 lusion-shadow border border-[#E4E6EF] flex flex-col gap-3"
                style={{ transitionDelay: menuOpen ? "0ms" : "90ms" }}
              >
                {[
                  { label: "Home", to: "/", active: true },
                  { label: "Track Order", to: "/track" },
                  { label: "Agent Login", to: "/login" },
                  { label: "Become an Agent", to: "/register" },
                  { label: "Support and FAQ", to: "/support" },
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
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1A2FFB]" />
                    )}
                  </Link>
                ))}
              </div>

              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="lusion-menu-card bg-black text-white rounded-[14px] px-5 py-4 flex items-center justify-between hover:bg-[#1A2FFB] transition-colors"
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

      {/* SECTION 1: OPEN INTERACTIVE PHYSICS HERO */}
      <section className="pt-20 sm:pt-24 pb-8 bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          {/* Meta Prompt Row */}
          <div className="flex items-center justify-between gap-4 pt-2 pb-1">
            <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.09em] text-[#686E7E]">
              (03) NETWORKS, (01) PLATFORM
            </span>
            <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.09em] text-[#686E7E] text-right">
              GO ON, PUSH THE NODES AROUND
            </span>
          </div>

          {/* Interactive 2D Physics Floating Carrier & Data Nodes */}
          <HeroPhysicsNodes className="my-1 sm:my-2" />

          {/* Bottom Asymmetric Display Statement + Stacked CTAs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end pt-2 sm:pt-4">
            <div className="lg:col-span-7">
              <MaskedHeading
                as="h1"
                lines={["Mobile data,", "sorted."]}
                className="font-display text-[52px] sm:text-[78px] lg:text-[104px] font-normal tracking-[-0.04em] leading-[0.94] text-black"
              />
            </div>

            <div className="lg:col-span-5 lg:pl-8 space-y-5 animate-fade-in-up animation-delay-150">
              <p className="text-[15px] sm:text-base text-[#181A20] leading-[1.6] max-w-[380px]">
                Affordable MTN, Telecel, and AT bundles delivered straight to your SIM in minutes. Paid by Mobile Money, or sold through your own agent storefront.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <LusionPill to="/register" variant="dark" className="py-3.5 px-6">
                  Start Selling Free
                </LusionPill>
                <Link
                  to="/track"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-full border border-black/80 text-xs font-medium uppercase tracking-[0.06em] text-black hover:bg-black hover:text-white transition-colors"
                >
                  Track an Order
                </Link>
              </div>
            </div>
          </div>

          {/* Minimal Scroll Cue */}
          <div className="mt-8 sm:mt-10 flex items-center justify-center gap-2.5">
            <span className="relative w-px h-6 bg-[#D1D4E0] overflow-hidden">
              <span className="absolute inset-0 w-px bg-black animate-scroll-line" />
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#686E7E]">
              Scroll to explore
            </span>
          </div>
        </div>
      </section>

      {/* SECTION 2: FULL-BLEED SCROLL-VELOCITY KINETIC MARQUEE */}
      <div data-dark-band="true">
        <VelocityMarquee
          items={MARQUEE_ITEMS}
          className="bg-[#1A2FFB] text-white"
          dotClassName="bg-white/85"
          baseSpeed={54}
        />
      </div>

      {/* SECTION 3: (WHAT WE DO) EDITORIAL STATEMENT WITH INLINE PILLS */}
      <section className="py-20 sm:py-28 bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <SectionSpine label="WHAT WE DO">
            <Reveal>
              <p className="font-display text-3xl sm:text-5xl lg:text-[54px] font-normal tracking-[-0.03em] leading-[1.16] text-black max-w-[920px]">
                Pick your network{" "}
                <span className="inline-flex items-center gap-1.5 align-middle mx-1 px-3 py-1 rounded-full bg-[#F0F1FA] border border-[#E4E6EF] animate-soft-float">
                  <img
                    src="/assets/logo-mtn.png"
                    alt="MTN"
                    className="h-5 sm:h-7 w-auto object-contain rounded-sm"
                  />
                  <img
                    src="/assets/logo-telecel.png"
                    alt="Telecel"
                    className="h-5 sm:h-7 w-auto object-contain"
                  />
                  <img
                    src="/assets/logo-at.png"
                    alt="AT"
                    className="h-5 sm:h-7 w-auto object-contain"
                  />
                </span>
                , pay once with Mobile Money{" "}
                <span className="inline-flex items-center gap-1.5 align-middle mx-1 px-3.5 py-1 rounded-full bg-black text-white font-mono text-xs sm:text-sm uppercase tracking-[0.08em] hover:bg-[#1A2FFB] transition-colors">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1A2FFB]" />
                  MoMo
                </span>{" "}
                and watch your data land straight on your SIM, verified and tracked live.{" "}
                <span className="text-[#1A2FFB]">Stop overpaying for data.</span>
              </p>
            </Reveal>
          </SectionSpine>
        </div>
      </section>

      {/* SECTION 4: (HOW IT WORKS) DRAWING HAIRLINE TIMELINE */}
      <section className="pb-20 sm:pb-28 bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <SectionSpine label="HOW IT WORKS">
            <div>
              {HOW_IT_WORKS_STEPS.map((step, idx) => (
                <Reveal key={step.meta} delay={idx * 70}>
                  <div className="group">
                    <div className="h-px bg-black/25 hairline-draw" />
                    <div className="py-8 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-baseline group-hover:bg-[#F8F9FD] transition-colors px-2 -mx-2 rounded-[12px]">
                      <div className="md:col-span-3 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.08em] text-[#686E7E]">
                        {step.meta}
                      </div>
                      <div className="md:col-span-5 font-display text-2xl sm:text-[34px] font-normal tracking-[-0.02em] text-black group-hover:text-[#1A2FFB] transition-colors leading-tight">
                        {step.title}
                      </div>
                      <div className="md:col-span-4 text-sm text-[#686E7E] leading-relaxed">
                        {step.desc}
                      </div>
                    </div>
                  </div>
                </Reveal>
              ))}
              <Reveal delay={280}>
                <div className="h-px bg-black/25 hairline-draw" />
              </Reveal>
            </div>
          </SectionSpine>
        </div>
      </section>

      {/* SECTION 5: (NETWORKS & TOOLS) STAGGERED DUAL-COLUMN PARALLAX SHOWCASE */}
      <section className="py-20 sm:py-28 bg-[#F0F1FA]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <SectionSpine label="NETWORKS & TOOLS">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-16">
              <MaskedHeading
                as="h2"
                lines={["Live across every", "network daily."]}
                className="font-display text-4xl sm:text-6xl lg:text-[64px] font-normal tracking-[-0.03em] leading-[1.02] text-black"
              />
              <Link
                to="/register"
                className="inline-flex items-center gap-2 self-start md:self-auto px-5 py-2.5 rounded-full border border-black/80 text-xs font-medium uppercase tracking-[0.06em] text-black hover:bg-black hover:text-white transition-colors whitespace-nowrap"
              >
                <span>Open free store (3 networks)</span>
                <ThinArrow className="w-3.5 h-3.5" />
              </Link>
            </div>
          </SectionSpine>

          {/* Staggered Asymmetric 2-Column Editorial Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14 gap-y-12 sm:gap-y-16 items-start">
            {/* Left Column */}
            <div className="space-y-12 sm:space-y-16">
              {leftCards.map((card, idx) => (
                <Reveal key={card.title} delay={idx * 90}>
                  <ShowcaseCard card={card} />
                </Reveal>
              ))}
            </div>

            {/* Right Column (Offset downward + subtle scroll parallax) */}
            <ParallaxColumn speed={-34} className="space-y-12 sm:space-y-16 md:mt-20">
              {rightCards.map((card, idx) => (
                <Reveal key={card.title} delay={120 + idx * 90}>
                  <ShowcaseCard card={card} />
                </Reveal>
              ))}
            </ParallaxColumn>
          </div>
        </div>
      </section>

      {/* ORGANIC LIQUID WAVE TRANSITION: #F0F1FA INTO ELECTRIC COBALT #1A2FFB */}
      <LiquidWaveDivider
        topColor="#F0F1FA"
        bottomColor="#1A2FFB"
        variant="splash"
      />

      {/* SECTION 6: HIGH-IMPACT COBALT STATEMENT + INTERACTIVE GRAVITY PILL PIT */}
      <section
        data-dark-band="true"
        className="bg-[#1A2FFB] text-white pt-6 pb-16 sm:pt-10 sm:pb-24 overflow-hidden"
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <div className="text-center mb-4 sm:mb-8">
            <p className="inline-block font-mono text-[11px] uppercase tracking-[0.14em] text-black bg-white px-3 py-1 rounded-full -rotate-2 mb-5">
              Built for Ghana
            </p>
            <Reveal>
              <h2 className="font-condensed text-[64px] sm:text-[116px] lg:text-[152px] uppercase leading-[0.86] tracking-[0.01em] text-white">
                BUY FAST.
                <br />
                SELL SMART.
                <br />
                <span className="text-black">REPEAT.</span>
              </h2>
            </Reveal>
          </div>

          <InteractivePillPit
            pills={FEATURE_PIT_PILLS}
            tone="cobalt"
            caption="(GRAB ONE. THROW IT.)"
          />
        </div>
      </section>

      {/* SECTION 7: 50/50 TRANSPARENT SPEC LABEL ("READ THE SPEC.") */}
      <section className="bg-white border-b border-[#E4E6EF]">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Visual Panel */}
          <div className="lg:col-span-6 relative min-h-[360px] lg:min-h-[580px] overflow-hidden bg-[#101219] group">
            <img
              src="/assets/hero-lusion-3d.jpg"
              alt="DataGuy live bundle fulfillment architecture"
              className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <p className="font-condensed text-2xl sm:text-3xl uppercase tracking-[0.04em] text-white -rotate-1">
                VERIFIED PAYMENT, DIRECT TO SIM
              </p>
            </div>
          </div>

          {/* Right Thermal Receipt Spec Column */}
          <div className="lg:col-span-6 px-5 sm:px-10 lg:px-14 py-14 sm:py-20 flex flex-col justify-center">
            <Reveal className="space-y-6 max-w-[520px]">
              <p className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#686E7E]">
                (BACK OF THE ORDER)
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-normal tracking-[-0.03em] leading-[1.02] text-black">
                Read the
                <br />
                spec.
              </h2>
              <p className="text-sm sm:text-[15px] text-[#686E7E] leading-relaxed">
                Every order is verified, logged, and tracked end to end. No guesswork, no hidden deductions, and live telemetry on every bundle.
              </p>

              {/* Authentic Bold-Ruled Receipt Card */}
              <div className="receipt-spec p-5 sm:p-6">
                <div className="pb-3 receipt-thick-rule flex items-baseline justify-between gap-2">
                  <span className="font-condensed text-2xl sm:text-3xl uppercase tracking-[0.02em] text-black">
                    DATAGUY DELIVERY SPEC
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#1A2FFB]">
                    LIVE
                  </span>
                </div>

                <div className="divide-y divide-black/25 text-xs font-mono">
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-[#686E7E] uppercase">NETWORKS</span>
                    <span className="text-black text-right font-medium">
                      MTN · TELECEL · AT
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-[#686E7E] uppercase">CHECKOUT</span>
                    <span className="text-black text-right font-medium">
                      MOMO & CARD VERIFIED
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4 receipt-mid-rule">
                    <span className="text-[#686E7E] uppercase">ORDERS DELIVERED</span>
                    <span className="text-black text-right font-semibold">
                      <StatCounter
                        target={stats.ordersDelivered}
                        fallback={142800}
                        isLoading={isLoading}
                      />
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-[#686E7E] uppercase">ACTIVE AGENTS</span>
                    <span className="text-black text-right font-medium">
                      <StatCounter
                        target={stats.activeAgents}
                        fallback={5000}
                        isLoading={isLoading}
                      />{" "}
                      SELLING DAILY
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4 receipt-thick-rule">
                    <span className="text-[#686E7E] uppercase">RELIABILITY</span>
                    <span className="text-[#1A2FFB] text-right font-semibold">
                      <StatCounter
                        target={stats.successRate}
                        fallback={99.4}
                        isLoading={isLoading}
                        suffix="%"
                        decimals={1}
                      />{" "}
                      FULFILLED
                    </span>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-between gap-4 flex-wrap">
                  <BarcodeGraphic code="DG-GH-MTN-TEL-AT" />
                  <p className="font-mono text-[9px] uppercase tracking-[0.06em] text-[#686E7E] max-w-[180px] leading-relaxed">
                    DIRECT NETWORK DISPATCH. LIVE TRACKING INCLUDED ON EVERY ORDER.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 8: (THE AGENT PASS) PERFORATED TICKET + NEVER-ON-YOUR-BILL LEDGER */}
      <section className="py-20 sm:py-28 bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px] space-y-12">
          <SectionSpine label="THE AGENT PASS">
            <div className="space-y-4">
              <MaskedHeading
                as="h2"
                lines={["One portal.", "That's it."]}
                className="font-display text-4xl sm:text-6xl lg:text-[64px] font-normal tracking-[-0.03em] leading-[1.02] text-black"
              />
              <p className="text-base text-[#686E7E] max-w-lg leading-relaxed">
                No plans to compare, no monthly fees, no lock-in. Open your reseller account in 60 seconds, set your own prices, and withdraw profits to Mobile Money anytime.
              </p>
            </div>
          </SectionSpine>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <Reveal className="lg:col-span-7">
              <PerforatedTicketCard
                eyebrow="ADMIT ONE · ALL NETWORKS"
                titleLines={["AGENT", "STOREFRONT", "PASS"]}
                accentWordIndex={1}
                specs={[
                  { label: "YOUR PRICES", value: "Custom markup per bundle" },
                  { label: "PAYOUTS", value: "Direct to Mobile Money" },
                  { label: "STOREFRONT", value: "Shareable /buy link + USSD" },
                  { label: "TEAM", value: "Recruit unlimited sub-agents" },
                ]}
                stubLabel="SETUP FEE (GHS)"
                stubValue="0"
                stubSub="Keep 100% of every cedi you add above base wholesale cost."
                notchBg="#FFFFFF"
                stubAction={
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center w-full py-3 px-5 rounded-full bg-white text-black text-xs font-medium uppercase tracking-[0.06em] hover:bg-[#1A2FFB] hover:text-white transition-colors"
                  >
                    Create Free Account
                  </Link>
                }
              />
            </Reveal>

            <Reveal delay={120} className="lg:col-span-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] pb-3 border-b border-black/80">
                (NEVER ON YOUR BILL)
              </p>
              <div className="divide-y divide-[#E4E6EF]">
                {NEVER_ON_BILL.map((item) => (
                  <div
                    key={item.label}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <span className="text-sm sm:text-base text-[#686E7E] line-through decoration-black/35">
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#1A2FFB] font-medium shrink-0">
                      {item.tag}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#686E7E] mt-4">
                Start selling immediately from your phone.{" "}
                <Link
                  to="/support"
                  className="text-black underline underline-offset-4 hover:text-[#1A2FFB] transition-colors"
                >
                  Read common questions
                </Link>
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 9: 50/50 COBALT RESELLER SPLIT HERO + LIVE EARNINGS CALCULATOR */}
      <section data-dark-band="true" className="bg-[#1A2FFB] text-white">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 px-5 sm:px-10 lg:px-[64px] py-16 sm:py-24 flex flex-col justify-center space-y-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/75">
              (FOR AGENTS & CAMPUS RESELLERS)
            </p>
            <MaskedHeading
              as="h2"
              lines={["Run your own", "data shop."]}
              className="font-display text-4xl sm:text-6xl lg:text-[66px] font-normal tracking-[-0.03em] leading-[1.0] text-white"
            />
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
              Share your link on WhatsApp statuses, campus groups, or social bio. Customers pay online, Hubnet delivers automatically, and your wallet grows in real time.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {[
                "Custom prices",
                "MoMo payouts",
                "Sub-agent commissions",
                "Live promo alerts",
              ].map((pill) => (
                <span
                  key={pill}
                  className="px-3.5 py-1.5 rounded-full border border-white/40 text-xs text-white/95"
                >
                  {pill}
                </span>
              ))}
            </div>

            <div className="pt-2">
              <LusionPill to="/register" variant="white" className="py-3.5 px-6">
                Become an Agent
              </LusionPill>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-[540px] overflow-hidden bg-black">
            <img
              src="/assets/photo-agent-studio.jpg"
              alt="DataGuy reseller running a mobile data shop"
              className="w-full h-full object-cover object-top"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* Interactive Profit Estimator Strip (Inspired by Figma 05 Hostel Captains Calculator) */}
      <section className="py-16 sm:py-20 bg-[#F0F1FA]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <Reveal className="lg:col-span-7 bg-white rounded-[20px] border border-black/15 p-6 sm:p-8 lusion-shadow flex flex-col justify-between gap-7">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#686E7E] mb-2">
                  (ESTIMATE)
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-normal text-black">
                  What you could earn
                </h3>
                <p className="text-sm text-[#686E7E] mt-1">
                  Drag the sliders to test your daily bundle volume and markup.
                </p>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-[#181A20]">Bundles sold per day</span>
                    <span className="font-mono font-semibold text-black tabular-nums">
                      {dailyBundles} bundles
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="150"
                    step="5"
                    value={dailyBundles}
                    onChange={(e) => setDailyBundles(Number(e.target.value))}
                    aria-label="Bundles sold per day"
                    className="w-full dataguy-slider"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-[#181A20]">Your profit per bundle</span>
                    <span className="font-mono font-semibold text-black tabular-nums">
                      {formatCurrency(markupPerBundle)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="5"
                    step="0.25"
                    value={markupPerBundle}
                    onChange={(e) => setMarkupPerBundle(Number(e.target.value))}
                    aria-label="Profit per bundle in Ghana Cedis"
                    className="w-full dataguy-slider"
                  />
                </div>
              </div>
            </Reveal>

            <Reveal
              delay={100}
              className="lg:col-span-5 bg-black text-white rounded-[20px] p-6 sm:p-8 flex flex-col justify-between gap-6"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
                  (PROJECTED PROFIT)
                </p>
                <div className="mt-4">
                  <p className="text-xs text-[#9BA0AE]">Estimated per month</p>
                  <p className="font-condensed text-5xl sm:text-[64px] leading-none text-white tabular-nums mt-1">
                    {formatCurrency(monthlyProfit)}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between text-sm">
                  <span className="text-[#9BA0AE]">Estimated per week</span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatCurrency(weeklyProfit)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA0AE]">
                  WITHDRAW DIRECTLY TO MOMO
                </span>
                <LusionPill to="/register" variant="white" className="py-2.5 px-5">
                  Start Earning
                </LusionPill>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECTION 10: (FAQ) SMOOTH HEIGHT-ANIMATED ACCORDION */}
      <section className="py-20 sm:py-28 bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          <SectionSpine label="FAQ">
            <div className="space-y-8">
              <MaskedHeading
                as="h2"
                lines={["Good questions."]}
                className="font-display text-4xl sm:text-6xl font-normal tracking-[-0.03em] text-black"
              />
              <HairlineAccordion items={HOME_FAQS} defaultOpenIndex={0} />
              <div>
                <Link
                  to="/support"
                  className="inline-flex items-center gap-2 text-sm font-medium text-black underline underline-offset-4 hover:text-[#1A2FFB] transition-colors"
                >
                  <span>All questions and support</span>
                  <ThinArrow className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </SectionSpine>
        </div>
      </section>

      {/* ORGANIC LIQUID WAVE TRANSITION: #FFFFFF INTO OBSIDIAN #000000 FOOTER */}
      <LiquidWaveDivider
        topColor="#FFFFFF"
        bottomColor="#000000"
        variant="footer"
      />

      {/* SECTION 11: MONUMENTAL OBSIDIAN FOOTER */}
      <footer
        data-dark-band="true"
        className="bg-black text-white pt-10 sm:pt-14 pb-8 overflow-hidden"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[64px]">
          {/* Top Headline + Underline Quick Track Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end pb-14 border-b border-white/15">
            <div className="lg:col-span-6 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#1A2FFB]">
                TRACKING AN ORDER?
              </p>
              <h2 className="font-display text-4xl sm:text-6xl font-normal tracking-[-0.03em] leading-[1.02] text-white">
                Let's sort
                <br />
                your data.
              </h2>
              <p className="text-xs text-[#9BA0AE] pt-1">
                Enter your recipient phone number or order ID for live delivery updates.
              </p>
            </div>

            <form
              onSubmit={handleQuickTrack}
              className="lg:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-end gap-4"
            >
              <div className="flex-1">
                <input
                  type="text"
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Phone number or order ID"
                  className="w-full h-12 bg-transparent border-b border-white/35 text-sm sm:text-base text-white placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>
              <button
                type="submit"
                className="px-7 py-3.5 rounded-full bg-white text-black text-xs font-medium uppercase tracking-[0.06em] hover:bg-[#1A2FFB] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                Track Order
              </button>
            </form>
          </div>

          {/* 4-Column Footer Navigation */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-12 text-sm">
            <div className="col-span-2 md:col-span-1 space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
                (DATAGUY)
              </p>
              <p className="text-xs text-[#C4C8D4] leading-relaxed max-w-[220px]">
                Fast MTN, Telecel, and AT mobile data bundles across Ghana with Mobile Money checkout.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
                PLATFORM
              </p>
              <div className="flex flex-col gap-2 text-xs text-white/85">
                <Link to="/track" className="hover:text-[#1A2FFB] transition-colors">
                  Track Order
                </Link>
                <Link to="/register" className="hover:text-[#1A2FFB] transition-colors">
                  Become an Agent
                </Link>
                <Link to="/login" className="hover:text-[#1A2FFB] transition-colors">
                  Agent Login
                </Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
                COMPANY
              </p>
              <div className="flex flex-col gap-2 text-xs text-white/85">
                <Link to="/support" className="hover:text-[#1A2FFB] transition-colors">
                  Support and FAQ
                </Link>
                <Link to="/terms" className="hover:text-[#1A2FFB] transition-colors">
                  Terms of Service
                </Link>
                <Link to="/privacy" className="hover:text-[#1A2FFB] transition-colors">
                  Privacy Policy
                </Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#9BA0AE]">
                CONTACT
              </p>
              <div className="flex flex-col gap-2 text-xs text-[#C4C8D4]">
                <span>Accra, Ghana</span>
                <a
                  href="mailto:support@dataguy.shop"
                  className="hover:text-white transition-colors"
                >
                  support@dataguy.shop
                </a>
              </div>
            </div>
          </div>

          {/* Monumental Edge-to-Edge Two-Tone Wordmark */}
          <div className="pt-2 pb-4 select-none overflow-hidden">
            <div className="font-condensed text-[23vw] sm:text-[21vw] lg:text-[236px] leading-[0.82] tracking-[-0.02em] uppercase text-center whitespace-nowrap">
              <span className="text-white">DATA</span>
              <span className="text-[#1A2FFB]">GUY</span>
            </div>
          </div>

          {/* Bottom Legal Hairline Bar */}
          <div className="pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9BA0AE]">
            <p>COPYRIGHT 2026 DATAGUY · ACCRA, GHANA</p>
            <p>MOBILE MONEY & CARD · MTN · TELECEL · AT</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ShowcaseCard({ card }) {
  return (
    <Link to={card.to} className="lusion-project-card block group">
      <div className="relative rounded-[18px] overflow-hidden bg-[#101219] aspect-[4/3] mb-4 lusion-shadow">
        <img
          src={card.image}
          alt={card.title}
          className={`project-media-img w-full h-full object-cover ${card.imagePos}`}
          loading="lazy"
        />
        <span
          className={`absolute top-4 left-4 px-3 py-1 rounded-full font-mono text-[10px] font-medium uppercase tracking-[0.08em] ${card.badgeTone} shadow-sm`}
        >
          {card.badge}
        </span>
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

      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E] mb-1">
        {card.meta}
      </p>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-condensed text-2xl sm:text-[30px] uppercase leading-tight text-black group-hover:text-[#1A2FFB] transition-colors">
          {card.title}
        </h3>
        <span className="font-condensed text-xl sm:text-2xl uppercase text-[#1A2FFB] shrink-0">
          {card.stamp}
        </span>
      </div>
    </Link>
  );
}
