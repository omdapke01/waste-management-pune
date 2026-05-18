import { useEffect, useMemo, useState } from "react";
import { GeoJSON, MapContainer, TileLayer } from "react-leaflet";
import { useAuth } from "../context/AuthContext";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

function RiskBadge({ riskLabel }) {
  const className =
    riskLabel === "Critical"
      ? "bg-red-900/40 text-red-200 border border-red-500/60"
      : riskLabel === "Medium"
        ? "bg-purple-900/50 text-purple-200 border border-purple-700/80"
        : "bg-slate-800/80 text-slate-200 border border-slate-600/80";
  return (
    <span className={`rounded-sm px-2 py-1 text-xs font-semibold uppercase tracking-wide ${className}`}>
      {riskLabel || "Unknown"}
    </span>
  );
}

export default function PuneMap() {
  const { user, logout } = useAuth();
  const [geojson, setGeojson] = useState(null);
  const [selectedWard, setSelectedWard] = useState(null);
  const [explain, setExplain] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("insights");
  const [opsSummary, setOpsSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [opsMessage, setOpsMessage] = useState("");
  const [reportForm, setReportForm] = useState({
    wardId: "",
    imageUrl: "https://example.com/report.jpg",
    imageBase64: "",
    latitude: 18.5204,
    longitude: 73.8567,
    description: "Citizen report from frontend UI"
  });

  const wardCount = useMemo(() => geojson?.features?.length || 0, [geojson]);
  const wards = useMemo(() => geojson?.features || [], [geojson]);

  const authedFetch = async (path, options = {}) => {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (user?.token) headers.Authorization = `Bearer ${user.token}`;
    return fetch(`${API_BASE}${path}`, { ...options, headers });
  };

  const fetchGeo = async () => {
    const res = await fetch(`${API_BASE}/api/geo/ward-risk`);
    if (!res.ok) throw new Error(`Failed to fetch ward-risk GeoJSON (${res.status})`);
    const data = await res.json();
    setGeojson(data);
    if (!reportForm.wardId && data.features?.[0]?.properties?.wardId) {
      setReportForm((prev) => ({ ...prev, wardId: data.features[0].properties.wardId }));
    }
  };

  const loadOps = async () => {
    if (!user?.token) return;
    const [summaryRes, alertsRes] = await Promise.all([authedFetch("/api/ops/summary"), authedFetch("/api/ops/alerts")]);
    if (summaryRes.ok) setOpsSummary(await summaryRes.json());
    if (alertsRes.ok) {
      const alertData = await alertsRes.json();
      setAlerts(alertData.alerts || []);
    }
  };

  useEffect(() => {
    fetchGeo().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadOps().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.token]);

  const runDailyCheck = async () => {
    const res = await authedFetch("/api/system/run-daily-risk-check", { method: "POST" });
    const data = await res.json();
    setOpsMessage(data.message || (res.ok ? "Daily check done." : "Daily check failed."));
    await loadOps();
    await fetchGeo();
  };

  const submitReport = async () => {
    const res = await authedFetch("/api/reports", {
      method: "POST",
      body: JSON.stringify({
        ...reportForm,
        latitude: Number(reportForm.latitude),
        longitude: Number(reportForm.longitude)
      })
    });
    const data = await res.json();
    setOpsMessage(res.ok ? "Report submitted." : data.message || "Report submit failed");
    await fetchGeo();
  };

  const handleWardClick = async (properties) => {
    const wardId = properties?.wardId;
    setSelectedWard(properties || null);
    setExplain(null);
    if (!wardId) return;
    setReportForm((prev) => ({ ...prev, wardId }));

    setLoadingExplain(true);
    try {
      const res = await fetch(`${API_BASE}/api/geo/ward-risk/${wardId}/explain`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `Failed (${res.status})`);
      setExplain(data);
    } catch (fetchError) {
      setExplain({ error: fetchError.message, topFactors: [] });
    } finally {
      setLoadingExplain(false);
    }
  };

  const styleWard = (feature) => {
    const risk = feature?.properties?.riskLabel;
    let fillColor = "#2f364a";
    if (risk === "Medium") fillColor = "#7a29ff";
    if (risk === "Critical") fillColor = "#dc2626";
    return { fillColor, weight: 1, opacity: 1, color: "#ddd1ff", fillOpacity: 0.62 };
  };

  const onEachWard = (feature, layer) => {
    layer.on({ click: () => handleWardClick(feature?.properties || null) });
  };

  return (
    <div className="h-screen w-screen bg-surface-950 text-slate-100">
      <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_400px]">
        <section className="relative min-h-[60vh]">
          <MapContainer center={[18.5204, 73.8567]} zoom={11} style={{ width: "100%", height: "100%" }}>
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution="&copy; OpenStreetMap contributors &copy; CARTO"
            />
            {geojson && <GeoJSON data={geojson} style={styleWard} onEachFeature={onEachWard} />}
          </MapContainer>

          <div className="absolute left-4 top-4 rounded-md border border-white/10 bg-surface-900/85 px-4 py-3 shadow-glow backdrop-blur">
            <h1 className="text-sm font-semibold uppercase tracking-wide text-purple-200">Pune Civic Risk Grid</h1>
            <p className="mt-1 text-xs text-slate-300">Mapped wards: {wardCount}</p>
            {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
          </div>
        </section>

        <aside className="border-l border-white/10 bg-surface-900/75 p-4 backdrop-blur overflow-y-auto">
          <div className="mb-3 flex items-center gap-2">
            {["insights", "operations", "report"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded px-2 py-1 text-xs uppercase ${
                  tab === t ? "bg-accent-500/70 text-white" : "bg-slate-800 text-slate-300"
                }`}
              >
                {t}
              </button>
            ))}
            <button type="button" onClick={logout} className="ml-auto rounded bg-slate-700 px-2 py-1 text-xs">
              Logout
            </button>
          </div>

          {tab === "insights" && (
            <>
              <h2 className="text-xs font-semibold uppercase tracking-widest text-purple-200">Main Contributing Factors</h2>
              {!selectedWard ? (
                <p className="mt-6 text-sm text-slate-400">Click a ward on the map to inspect risk drivers.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="rounded-md border border-white/10 bg-surface-850/70 p-3">
                    <p className="text-lg font-semibold text-slate-100">{selectedWard.wardName || "Ward"}</p>
                    <p className="mt-1 text-xs text-slate-400">{selectedWard.wardCode || "N/A"} | Pune</p>
                    <div className="mt-3 flex items-center justify-between">
                      <RiskBadge riskLabel={selectedWard.riskLabel} />
                      <span className="text-sm text-purple-200">Score: {Number(selectedWard.riskValue || 0).toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="rounded-md border border-white/10 bg-surface-850/70 p-3">
                    {loadingExplain ? (
                      <p className="text-sm text-slate-300">Computing SHAP factors...</p>
                    ) : explain?.error ? (
                      <p className="text-sm text-red-300">{explain.error}</p>
                    ) : (
                      <ul className="space-y-2">
                        {(explain?.topFactors || []).map((factor) => (
                          <li key={factor.feature} className="rounded-sm border border-white/10 bg-black/25 p-2">
                            <p className="text-sm font-medium text-slate-100">{factor.feature}</p>
                            <p className="text-xs text-purple-200">
                              {Number(factor.contributionPercent || 0).toFixed(1)}% contribution
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "operations" && (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-purple-200">Operations Panel</h2>
              <div className="rounded border border-white/10 bg-surface-850/70 p-3 text-xs text-slate-300">
                <p>User: {user?.email}</p>
                <p>Role: {user?.role}</p>
              </div>
              <div className="rounded border border-white/10 bg-surface-850/70 p-3">
                <p className="text-xs text-slate-400 mb-2">System Actions</p>
                <button type="button" onClick={runDailyCheck} className="rounded bg-purple-700 px-3 py-1 text-sm mr-2">
                  Run Daily Risk Check
                </button>
                <button type="button" onClick={loadOps} className="rounded bg-slate-700 px-3 py-1 text-sm">
                  Refresh Ops
                </button>
                {opsSummary ? (
                  <div className="mt-3 text-xs text-slate-300 space-y-1">
                    <p>Wards: {opsSummary.wardCount}</p>
                    <p>Reports: {opsSummary.reportCount}</p>
                    <p>Active Alerts: {opsSummary.activeAlertCount}</p>
                    <p>Latest Period: {opsSummary.latestPeriod || "-"}</p>
                  </div>
                ) : null}
                {opsMessage ? <p className="mt-2 text-xs text-purple-200">{opsMessage}</p> : null}
              </div>
              <div className="rounded border border-white/10 bg-surface-850/70 p-3">
                <p className="text-xs text-slate-400 mb-2">Recent Alerts</p>
                <div className="max-h-60 overflow-auto space-y-2">
                  {alerts.slice(0, 10).map((a) => (
                    <div key={a._id} className="rounded border border-white/10 p-2 text-xs">
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-slate-400">{a.ward?.wardName || "City-wide"} | {a.severity}</p>
                    </div>
                  ))}
                  {!alerts.length ? <p className="text-xs text-slate-500">No alerts yet.</p> : null}
                </div>
              </div>
            </div>
          )}

          {tab === "report" && (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-purple-200">Report Submission</h2>
              <div className="rounded border border-white/10 bg-surface-850/70 p-3">
                <select
                  className="mb-2 w-full rounded bg-slate-900 p-2 text-sm"
                  value={reportForm.wardId}
                  onChange={(e) => setReportForm((p) => ({ ...p, wardId: e.target.value }))}
                >
                  {wards.map((f) => (
                    <option key={f.properties.wardId} value={f.properties.wardId}>
                      {f.properties.wardName}
                    </option>
                  ))}
                </select>
                <input
                  className="mb-2 w-full rounded bg-slate-900 p-2 text-sm"
                  value={reportForm.imageUrl}
                  onChange={(e) => setReportForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Image URL"
                />
                <input
                  className="mb-2 w-full rounded bg-slate-900 p-2 text-sm"
                  value={reportForm.latitude}
                  onChange={(e) => setReportForm((p) => ({ ...p, latitude: e.target.value }))}
                  placeholder="Latitude"
                />
                <input
                  className="mb-2 w-full rounded bg-slate-900 p-2 text-sm"
                  value={reportForm.longitude}
                  onChange={(e) => setReportForm((p) => ({ ...p, longitude: e.target.value }))}
                  placeholder="Longitude"
                />
                <textarea
                  className="mb-2 w-full rounded bg-slate-900 p-2 text-sm"
                  value={reportForm.description}
                  onChange={(e) => setReportForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Description"
                />
                <button type="button" onClick={submitReport} className="rounded bg-accent-500 px-3 py-1 text-sm">
                  Submit Report
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
