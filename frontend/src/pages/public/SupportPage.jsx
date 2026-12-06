import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Clock, Search } from "lucide-react";
import {
  Card,
  Button,
  Reveal,
  LusionPill,
  SectionSpine,
  MaskedHeading,
  HairlineAccordion,
  LiquidWaveDivider,
} from "../../components/ui";

const FAQS = [
  {
    q: "How long does it take for a data bundle to arrive?",
    a: "Most data bundles arrive within a few minutes. If a mobile carrier is busy, delivery can take 5 to 15 minutes. You can follow your order live on the Track Order page.",
  },
  {
    q: "My payment went through, but I have not received my data. What should I do?",
    a: "Open the Track Order page, enter the recipient phone number or Order ID, and tap Verify Payment. The system checks your payment again and pushes delivery right away.",
  },
  {
    q: "Can I get a refund if I entered the wrong phone number?",
    a: "Once a bundle is delivered to a phone number, the network cannot reverse it. Please double-check the recipient number before paying.",
  },
  {
    q: "How do I become an agent or sub-agent?",
    a: "Use the Start Selling button on the home page to create a free account. You get your own store link and dashboard to set your prices right away.",
  },
  {
    q: "How do agent commissions and withdrawals work?",
    a: "Every time someone buys from your store link or USSD code, your profit above base wholesale cost credits straight to your DataGuy wallet. You can withdraw to Mobile Money anytime.",
  },
  {
    q: "What happens when an Admin promotion is live?",
    a: "During an Admin price override promotion, promo prices temporarily apply across all storefronts so customers get the discount. Your saved prices stay safe and return automatically when the promotion ends.",
  },
];

export default function SupportPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (item) =>
        item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="min-h-screen bg-white text-black flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E4E6EF]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 h-16 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-baseline gap-1 font-display text-lg font-semibold tracking-[-0.02em] text-black"
          >
            <span>DataGuy</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.08em] opacity-60">
              GH
            </span>
          </Link>
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/");
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.08em] text-black bg-[#F0F1FA] px-4 py-2 rounded-full hover:bg-black hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-10 py-14 sm:py-20 space-y-16 page-enter">
        {/* Editorial Hero Header (matches Figma 07 FAQ) */}
        <SectionSpine label="FAQ & SUPPORT">
          <div className="space-y-4">
            <MaskedHeading
              as="h1"
              lines={["Good", "questions."]}
              className="font-display text-5xl sm:text-7xl font-normal tracking-[-0.03em] leading-[0.98] text-black"
            />
            <p className="text-base text-[#686E7E] max-w-xl leading-relaxed">
              Search common answers below or reach our support team directly about order delays, payment checks, or agent accounts.
            </p>
          </div>
        </SectionSpine>

        {/* Left Sticky Search + Right Hairline Accordion */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
            <div>
              <label
                htmlFor="faq-search"
                className="font-mono text-[10px] uppercase tracking-[0.09em] text-[#686E7E] block mb-2"
              >
                Filter questions
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#686E7E] absolute left-0 top-1/2 -translate-y-1/2" />
                <input
                  id="faq-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-7 pb-2.5 pt-1 bg-transparent border-b border-black/35 text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:border-black transition-colors"
                />
              </div>
            </div>

            <p className="text-xs text-[#686E7E] leading-relaxed">
              Can not find what you need? Email our team at{" "}
              <a
                href="mailto:support@dataguy.shop"
                className="text-black underline underline-offset-4 hover:text-[#1A2FFB] transition-colors"
              >
                support@dataguy.shop
              </a>{" "}
              and we will respond within 24 hours.
            </p>

            <div className="pt-2 space-y-3">
              <Reveal as={Card} className="p-5 bg-[#F0F1FA] shadow-none space-y-3">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-black" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686E7E]">
                    Support Hours
                  </span>
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-[#686E7E]">MON TO FRI</span>
                    <span className="text-black">8:00 AM - 8:00 PM</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E4E6EF] pt-2">
                    <span className="text-[#686E7E]">SAT TO SUN</span>
                    <span className="text-black">10:00 AM - 5:00 PM</span>
                  </div>
                </div>
              </Reveal>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <LusionPill href="mailto:support@dataguy.shop" variant="dark" className="py-3 px-5">
                  <Mail className="w-3.5 h-3.5" />
                  Email Support
                </LusionPill>
                <Link to="/track">
                  <Button variant="outline">Track Order</Button>
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            {filteredFaqs.length > 0 ? (
              <HairlineAccordion
                key={query}
                items={filteredFaqs}
                defaultOpenIndex={0}
              />
            ) : (
              <div className="py-12 border-t border-black/80 text-center space-y-2">
                <p className="font-display text-xl text-black">
                  No matching questions
                </p>
                <p className="text-sm text-[#686E7E]">
                  Try another keyword or email support@dataguy.shop directly.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <LiquidWaveDivider
        topColor="#FFFFFF"
        bottomColor="#000000"
        variant="footer"
      />

      <footer className="bg-black text-white py-8">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#9BA0AE]">
          <p>COPYRIGHT 2026 DATAGUY · ACCRA, GHANA</p>
          <div className="flex items-center gap-5">
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
