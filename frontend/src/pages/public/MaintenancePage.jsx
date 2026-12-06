import { useState } from "react";
import { Wrench, Mail, Clock, RefreshCw } from "lucide-react";
import { Card, Button } from "../../components/ui";

export default function MaintenancePage() {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      window.location.reload();
    }, 800);
  };

  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black flex flex-col justify-between">
      <header className="w-full max-w-4xl mx-auto px-6 py-6 flex items-center justify-between">
        <span className="text-sm font-mono uppercase tracking-[0.16em] font-medium text-black">
          DATAGUY
        </span>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white rounded-full lusion-shadow text-xs font-mono uppercase text-[#B45309]">
          <span className="w-2 h-2 rounded-full bg-[#B45309]" />
          Service Offline
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-lg p-8 sm:p-10">
          <div className="w-12 h-12 bg-black text-white rounded-2xl flex items-center justify-center mb-6">
            <Wrench className="w-5 h-5" />
          </div>

          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Scheduled Pause
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1 mb-3">
            MTN Maintenance
          </h1>
          <p className="text-sm text-[#686E7E] leading-relaxed mb-7">
            Checkout and bundle delivery are paused briefly while network maintenance is in progress.
          </p>

          <div className="bg-[#F0F1FA] rounded-2xl p-5 mb-7">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E] mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Impacted Network
            </h2>
            <div className="flex items-center justify-between bg-white p-3.5 rounded-xl">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#B45309]" />
                <span className="text-sm font-medium text-black">
                  MTN Network Services
                </span>
              </div>
              <span className="text-[11px] font-mono uppercase text-[#B45309] bg-[#FFF7E6] px-2.5 py-1 rounded-full">
                Maintenance
              </span>
            </div>
            <p className="text-xs text-[#686E7E] mt-3.5 leading-relaxed">
              New orders are paused until the carrier finishes maintenance to prevent stuck transactions.
            </p>
          </div>

          <Button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="w-full"
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`}
            />
            {isRefreshing ? "Checking status..." : "Check Status"}
          </Button>
        </Card>
      </main>

      <footer className="w-full max-w-lg mx-auto px-6 py-8 text-center space-y-3">
        <div className="inline-flex items-center gap-2 text-xs text-[#686E7E]">
          <Mail className="w-3.5 h-3.5 text-black" />
          <span>Need help?</span>
          <a
            href="mailto:admin@dataguy.shop"
            className="font-mono text-black underline underline-offset-4"
          >
            admin@dataguy.shop
          </a>
        </div>
        <p className="text-xs font-mono text-[#686E7E]">
          DataGuy. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
