import { Outlet, Link } from "react-router-dom";

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#F0F1FA] text-black flex flex-col">
      {/* Minimal Lusion Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-between">
        <Link
          to="/"
          className="font-display text-lg font-medium tracking-[0.08em] text-black"
        >
          DATAGUY
        </Link>
        <Link
          to="/track"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-xs font-medium uppercase tracking-[0.06em] text-black lusion-shadow hover:bg-[#1A2FFB] hover:text-white transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          Track Order
        </Link>
      </header>

      {/* Editorial Split Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 pb-12">
        <div className="w-full max-w-5xl bg-white rounded-[24px] p-4 sm:p-5 lusion-shadow grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left Editorial Portrait */}
          <div className="hidden lg:flex lg:col-span-5 relative rounded-[18px] overflow-hidden bg-[#101219] min-h-[540px]">
            <img
              src="/assets/photo-hero-mobile.jpg"
              alt="DataGuy agent using mobile phone"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-7 text-white">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/70 mb-2">
                MTN, Telecel, and AT
              </p>
              <h2 className="font-display text-2xl font-normal leading-snug">
                Sell data bundles with your own storefront link and keep every markup.
              </h2>
            </div>
          </div>

          {/* Right Form Area */}
          <div className="lg:col-span-7 flex flex-col justify-center px-3 sm:px-6 lg:pr-8 py-4 sm:py-6">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
