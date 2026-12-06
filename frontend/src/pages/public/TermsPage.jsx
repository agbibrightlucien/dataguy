import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card, Reveal } from "../../components/ui";

export default function TermsPage() {
  const navigate = useNavigate();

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

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 py-14 space-y-10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Legal
          </p>
          <h1 className="text-4xl font-normal tracking-[-0.03em] text-black mt-2">
            Terms of Use
          </h1>
          <p className="text-xs font-mono text-[#686E7E] mt-2">
            Last updated: May 24, 2026
          </p>
        </div>

        <Reveal as={Card} className="p-7 sm:p-10">
          <div className="space-y-8 text-sm text-[#2B2E3A] leading-relaxed">
            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                1. Acceptance of Terms
              </h2>
              <p>
                By using or registering on DataGuy, you agree to these Terms of Use. If you do not agree, please do not use the service.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                2. Data Sales and Delivery
              </h2>
              <p>
                DataGuy handles purchases and reselling of mobile data bundles for MTN, Telecel, AT iShare, and AT Big Time. Most orders arrive quickly, though delivery speed depends on network uptime and wholesale providers. DataGuy is not responsible for delays caused by third-party carrier outages.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                3. User and Agent Responsibilities
              </h2>
              <p>
                Customers must enter the right recipient phone number before paying. Agents and sub-agents must also follow these rules:
              </p>
              <ul className="list-disc list-inside space-y-1.5 pl-1 text-[#686E7E]">
                <li>Provide your real name, email address, and phone number during sign-up.</li>
                <li>Take responsibility for all orders and pricing changes made in your dashboard.</li>
                <li>Keep your password safe to prevent unauthorized wallet withdrawals.</li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                4. Refund and Cancellation Policy
              </h2>
              <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-black mb-1">
                  Important Notice
                </p>
                <p className="text-sm text-[#2B2E3A]">
                  Refunds are{" "}
                  <strong className="font-medium text-black">
                    only available if the data bundle cannot be delivered
                  </strong>{" "}
                  to the recipient number. Once a bundle is delivered by the network operator, the sale is final and cannot be reversed.
                </p>
              </div>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                5. Accuracy of Recipient Information
              </h2>
              <p>
                DataGuy sends bundles to the exact phone number entered on the checkout form. We cannot reverse transfers sent to a mistyped number.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                6. Updates to These Terms
              </h2>
              <p>
                We may update these terms, bundle availability, or prices when operator rates change. Continued use of DataGuy means you accept the updated terms.
              </p>
            </section>
          </div>
        </Reveal>
      </main>

      <footer className="bg-white border-t border-[#E4E6EF] py-8">
        <div className="max-w-3xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#686E7E]">
          <p>DataGuy. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-black transition-colors">
              Privacy
            </Link>
            <Link to="/support" className="hover:text-black transition-colors">
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
