import { Activity, ChevronRight, Map, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-gray-300 selection:bg-purple-500/30">
      <nav className="flex items-center justify-between px-8 py-6 border-b border-white/5">
        <div className="text-2xl font-bold tracking-tighter text-white">
          Civic<span className="text-purple-600">Pulse</span>
        </div>
        <div className="flex gap-4">
          <Link to="/login" className="px-5 py-2 text-sm font-medium transition-colors hover:text-white">
            Log In
          </Link>
          <Link
            to="/register"
            className="px-5 py-2 text-sm font-medium text-white transition-all bg-purple-600 rounded-md hover:bg-purple-700 hover:shadow-[0_0_20px_rgba(147,51,234,0.3)]"
          >
            Get Access
          </Link>
        </div>
      </nav>

      <main className="flex flex-col items-center justify-center px-4 pt-32 pb-24 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 text-xs font-semibold tracking-wide text-purple-400 uppercase border rounded-full border-purple-500/30 bg-purple-500/10">
          <span className="relative flex w-2 h-2">
            <span className="absolute inline-flex w-full h-full bg-purple-400 rounded-full opacity-75 animate-ping" />
            <span className="relative inline-flex w-2 h-2 bg-purple-500 rounded-full" />
          </span>
          Live Intelligence for Pune City
        </div>
        <h1 className="max-w-4xl mb-6 text-5xl font-extrabold tracking-tight text-white md:text-7xl">
          Predict outbreaks before
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-purple-600">
            they happen.
          </span>
        </h1>
        <p className="max-w-2xl mb-10 text-lg leading-relaxed text-gray-400 md:text-xl">
          An AI-driven civic intelligence platform fusing climate trends, waste management data, and epidemiological
          forecasting to protect urban populations.
        </p>
        <div className="flex gap-4">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 px-8 py-4 text-base font-medium text-white transition-all bg-purple-600 rounded-md hover:bg-purple-700 hover:shadow-[0_0_30px_rgba(147,51,234,0.4)]"
          >
            Open Dashboard <ChevronRight size={18} />
          </Link>
        </div>
      </main>

      <section className="px-8 py-24 bg-black/50 border-y border-white/5">
        <div className="max-w-6xl mx-auto">
          <h2 className="mb-16 text-3xl font-bold text-center text-white">The Significance of Predictive Health</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="p-8 transition-colors border border-white/5 rounded-xl bg-white/[0.02] hover:bg-white/[0.04]">
              <div className="flex items-center justify-center w-12 h-12 mb-6 bg-purple-500/10 rounded-lg text-purple-500">
                <Map size={24} />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-white">Hyper-Local Geofencing</h3>
              <p className="text-sm leading-relaxed text-gray-400">
                Ward-level mapping using spatial ML models to pinpoint exact civic vulnerabilities across Pune.
              </p>
            </div>
            <div className="p-8 transition-colors border border-white/5 rounded-xl bg-white/[0.02] hover:bg-white/[0.04]">
              <div className="flex items-center justify-center w-12 h-12 mb-6 bg-purple-500/10 rounded-lg text-purple-500">
                <Activity size={24} />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-white">Climate-Health Fusion</h3>
              <p className="text-sm leading-relaxed text-gray-400">
                Aggregating PM2.5, rainfall, and temperature metrics to forecast vector-borne disease risk.
              </p>
            </div>
            <div className="p-8 transition-colors border border-white/5 rounded-xl bg-white/[0.02] hover:bg-white/[0.04]">
              <div className="flex items-center justify-center w-12 h-12 mb-6 bg-purple-500/10 rounded-lg text-purple-500">
                <ShieldAlert size={24} />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-white">Automated Alerts</h3>
              <p className="text-sm leading-relaxed text-gray-400">
                Continuous cron-driven risk scoring with automatic critical alert generation for response teams.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
