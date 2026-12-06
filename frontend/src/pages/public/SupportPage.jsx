import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Clock, HelpCircle } from "lucide-react";
import { Card, Button, Reveal, LusionPill } from "../../components/ui";

export default function SupportPage() {
  const navigate = useNavigate();

  const faqs = [
    {
      q: "How long does it take for a data bundle to arrive?",
      a: "Most data bundles arrive within a few minutes. If a carrier is busy, delivery can take 5 to 15 minutes. You can follow your order live on the Track Order page.",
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
      a: "Use the Start Selling button on the home page to create a free account. You will get your own store link and dashboard to set your prices right away.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black flex flex-col">
      <header className="sticky top-0 z-30 bg-[#F0F1FA]/90 backdrop-blur-md border-b border-[#E4E6EF]">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link
            to="/"
            className="text-sm font-mono uppercase tracking-[0.16em] text-black font-medium"
          >
            DATAGUY
          </Link>
          <button
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/");
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.08em] text-black bg-white px-4 py-2 rounded-full lusion-shadow hover:bg-black hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 py-14 space-y-12">
        <div className="max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Support
          </p>
          <h1 className="text-4xl sm:text-5xl font-normal tracking-[-0.03em] text-black mt-2">
            Need help with an order or account?
          </h1>
          <p className="text-base text-[#686E7E] mt-3 leading-relaxed">
            Reach our support desk by email or check the common questions below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Reveal as={Card} className="p-7 md:col-span-2 flex flex-col justify-between gap-6">
            <div>
              <div className="w-10 h-10 bg-[#F0F1FA] rounded-full flex items-center justify-center mb-5">
                <Mail className="w-4 h-4 text-black" />
              </div>
              <h2 className="text-xl font-normal tracking-[-0.02em] text-black mb-2">
                Email Support
              </h2>
              <p className="text-sm text-[#686E7E] leading-relaxed max-w-md">
                Write to us about order delays, payment checks, or agent portal help. We reply to every message within 24 hours.
              </p>
            </div>
            <div>
              <LusionPill href="mailto:admin@dataguy.shop" variant="dark">
                admin@dataguy.shop
              </LusionPill>
            </div>
          </Reveal>

          <Reveal as={Card} delay={80} className="p-7 flex flex-col justify-between gap-6">
            <div>
              <div className="w-10 h-10 bg-[#F0F1FA] rounded-full flex items-center justify-center mb-5">
                <Clock className="w-4 h-4 text-black" />
              </div>
              <h2 className="text-xl font-normal tracking-[-0.02em] text-black mb-2">
                Support Hours
              </h2>
              <p className="text-sm text-[#686E7E] leading-relaxed">
                Our team checks orders and payments daily.
              </p>
              <div className="mt-5 space-y-2.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-[#686E7E]">MON - FRI</span>
                  <span className="text-black">8:00 AM - 8:00 PM</span>
                </div>
                <div className="flex justify-between border-t border-[#E4E6EF] pt-2.5">
                  <span className="text-[#686E7E]">SAT - SUN</span>
                  <span className="text-black">10:00 AM - 5:00 PM</span>
                </div>
              </div>
            </div>
            <Link to="/track">
              <Button variant="outline" className="w-full">
                Track Your Order
              </Button>
            </Link>
          </Reveal>
        </div>

        <div className="space-y-5">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#686E7E]" />
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#686E7E]">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="bg-white rounded-[20px] lusion-shadow divide-y divide-[#E4E6EF] overflow-hidden">
            {faqs.map((faq, i) => (
              <div key={i} className="p-6 sm:p-7">
                <h3 className="text-base font-medium text-black mb-2">{faq.q}</h3>
                <p className="text-sm text-[#686E7E] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-[#E4E6EF] py-8">
        <div className="max-w-4xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#686E7E]">
          <p>DataGuy. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/terms" className="hover:text-black transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-black transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
