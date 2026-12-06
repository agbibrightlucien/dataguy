import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Card, Reveal } from "../../components/ui";

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="text-xs font-mono text-[#686E7E] mt-2">
            Last updated: May 24, 2026
          </p>
        </div>

        <Reveal as={Card} className="p-7 sm:p-10">
          <div className="space-y-8 text-sm text-[#2B2E3A] leading-relaxed">
            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                1. Information We Collect
              </h2>
              <p>
                We collect only the information needed to deliver data bundles and run agent accounts:
              </p>
              <ul className="list-disc list-inside space-y-2 pl-1 text-[#686E7E]">
                <li>
                  <strong className="font-medium text-black">Customers:</strong>{" "}
                  Recipient phone number and optional recipient name to route and label the order.
                </li>
                <li>
                  <strong className="font-medium text-black">
                    Agents and Sub-Agents:
                  </strong>{" "}
                  Name, email address, and phone number to create your account, track orders, and manage payouts.
                </li>
                <li>
                  <strong className="font-medium text-black">
                    Payment Details:
                  </strong>{" "}
                  We never store your card numbers or Mobile Money PINs. Payments are handled directly by Paystack and Moolre.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                2. How We Use Your Information
              </h2>
              <ul className="list-disc list-inside space-y-1.5 pl-1 text-[#686E7E]">
                <li>Process data bundle orders and send deliveries to mobile networks.</li>
                <li>Confirm Mobile Money and card payments with payment processors.</li>
                <li>Send order updates and delivery confirmations.</li>
                <li>Verify agent and sub-agent withdrawal requests.</li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                3. Information Sharing
              </h2>
              <p>
                We do not sell or rent user data. Information is shared only when needed to run the service:
              </p>
              <ul className="list-disc list-inside space-y-1.5 pl-1 text-[#686E7E]">
                <li>
                  <strong className="font-medium text-black">
                    Telecom Networks:
                  </strong>{" "}
                  Recipient phone numbers are sent to network fulfillment partners (MTN, Telecel, AT) to credit the bundle.
                </li>
                <li>
                  <strong className="font-medium text-black">
                    Payment Gateways:
                  </strong>{" "}
                  Billing details are passed to Paystack or Moolre to authorize payment.
                </li>
                <li>
                  <strong className="font-medium text-black">
                    Legal Compliance:
                  </strong>{" "}
                  When required by applicable law or regulation.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">
                4. Data Security
              </h2>
              <p>
                We use TLS encryption in transit, hashed passwords, and access controls to protect account records. Agents should keep their login credentials private.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-lg font-medium text-black">5. Contact</h2>
              <p>
                Questions about this policy can be sent directly to{" "}
                <a
                  href="mailto:admin@dataguy.shop"
                  className="font-medium text-black underline underline-offset-4"
                >
                  admin@dataguy.shop
                </a>
                .
              </p>
            </section>
          </div>
        </Reveal>
      </main>

      <footer className="bg-white border-t border-[#E4E6EF] py-8">
        <div className="max-w-3xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#686E7E]">
          <p>DataGuy. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/terms" className="hover:text-black transition-colors">
              Terms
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
