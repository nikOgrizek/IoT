import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Droplets,
  Leaf,
  LogOut,
  Sprout,
  Sun,
  Thermometer,
  Wifi,
  Zap,
} from "lucide-react";
import {
  api,
  clearToken,
  getToken,
  normalizeHistory,
  setToken,
  type SensorReading,
} from "@/lib/garden-api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Verda — IoT Garden Monitor" },
      {
        name: "description",
        content:
          "Live greenhouse telemetry dashboard powered by serverless functions.",
      },
      { property: "og:title", content: "Verda — IoT Garden Monitor" },
      {
        property: "og:description",
        content:
          "Live greenhouse telemetry dashboard powered by serverless functions.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) {
      setAuthed(true);
      api.profile().then((p) => setEmail(p?.email ?? null)).catch(() => {});
    }
  }, []);

  return (
    <main className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
      <div className="relative mx-auto max-w-7xl px-6 py-10">
        <Header
          authed={authed}
          email={email}
          onLogout={async () => {
            await api.logout();
            clearToken();
            setAuthed(false);
            setEmail(null);
          }}
        />

        {!authed ? (
          <AuthPanel
            onAuthed={(e) => {
              setAuthed(true);
              setEmail(e);
            }}
          />
        ) : (
          <GardenConsole />
        )}

        <footer className="mt-16 border-t border-border/50 pt-6 text-center text-xs text-muted-foreground">
          Verda · serverless garden telemetry · {new Date().getFullYear()}
        </footer>
      </div>
    </main>
  );
}

function Header({
  authed,
  email,
  onLogout,
}: {
  authed: boolean;
  email: string | null;
  onLogout: () => void;
}) {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--gradient-leaf)] glow">
          <Leaf className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Verda</h1>
          <p className="text-xs text-muted-foreground">
            Greenhouse · IoT · Serverless
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground md:inline-flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          FaaS · localhost:9100
        </span>
        {authed && (
          <>
            {email && (
              <span className="hidden text-sm text-muted-foreground md:inline">
                {email}
              </span>
            )}
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm transition hover:bg-secondary"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </>
        )}
      </div>
    </header>
  );
}

function AuthPanel({ onAuthed }: { onAuthed: (email: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (mode === "register") {
        await api.register(email, password);
      }
      const { token } = await api.login(email, password);
      setToken(token);
      onAuthed(email);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-16 grid items-center gap-12 lg:grid-cols-2">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1 text-xs text-muted-foreground">
          <Sprout className="h-3.5 w-3.5 text-primary" />
          Live greenhouse telemetry
        </div>
        <h2 className="mt-6 text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
          Listen to what your <span className="text-gradient">garden</span> is
          saying.
        </h2>
        <p className="mt-5 max-w-md text-base text-muted-foreground">
          Verda streams temperature, humidity, soil moisture and light from your
          ESP32 sensors through a serverless pipeline — and alerts you the
          moment a plant needs help.
        </p>
        <div className="mt-8 grid grid-cols-2 gap-3 max-w-md">
          {[
            { icon: Thermometer, label: "Temperature", c: "var(--sun)" },
            { icon: Droplets, label: "Humidity", c: "var(--water)" },
            { icon: Sprout, label: "Soil moisture", c: "var(--leaf)" },
            { icon: Sun, label: "Light", c: "var(--sun)" },
          ].map((m) => (
            <div
              key={m.label}
              className="glass flex items-center gap-3 rounded-2xl p-3"
            >
              <m.icon className="h-5 w-5" style={{ color: m.c }} />
              <span className="text-sm">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={submit}
        className="glass rounded-3xl p-8"
      >
        <div className="mb-6 flex rounded-full bg-secondary p-1 text-sm">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 rounded-full px-4 py-2 capitalize transition ${
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="space-y-4">
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="gardener@verda.io"
          />
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
          />
        </div>
        {err && (
          <p className="mt-4 rounded-xl bg-destructive/15 px-3 py-2 text-sm text-destructive">
            {err}
          </p>
        )}
        <button
          disabled={busy}
          className="mt-6 w-full rounded-2xl bg-[var(--gradient-leaf)] py-3 font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50 glow"
        >
          {busy ? "Working…" : mode === "login" ? "Enter garden" : "Plant my account"}
        </button>
      </form>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border bg-input/60 px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30"
        required
      />
    </label>
  );
}

function GardenConsole() {
  const [deviceId, setDeviceId] = useState("esp32-1");
  const [history, setHistory] = useState<SensorReading[]>([]);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [h, s] = await Promise.all([
        api.history(deviceId, 30),
        api.statistics(deviceId, 50).catch(() => null),
      ]);
      setHistory(normalizeHistory(h));
      setStats(s);
    } catch (e) {
      setToast(`History: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const latest = history[0];

  const chartData = useMemo(
    () =>
      [...history]
        .slice(0, 20)
        .reverse()
        .map((r, i) => ({
          i,
          t: r.ts ? new Date(r.ts).toLocaleTimeString() : `#${i}`,
          temperature: Number(r.temperature),
          humidity: Number(r.humidity),
          soilMoisture: Number(r.soilMoisture),
          light: Number(r.light),
        })),
    [history],
  );

  return (
    <section className="mt-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">
            Garden <span className="text-gradient">console</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Live readings from <span className="font-mono text-primary">{deviceId}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm">
            <Wifi className="h-4 w-4 text-primary" />
            <input
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-32 bg-transparent font-mono text-sm outline-none"
            />
          </div>
          <button
            onClick={load}
            className="rounded-full border border-border bg-card px-4 py-2 text-sm transition hover:bg-secondary"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          icon={Thermometer}
          label="Temperature"
          unit="°C"
          value={latest?.temperature}
          color="var(--sun)"
        />
        <Metric
          icon={Droplets}
          label="Humidity"
          unit="%"
          value={latest?.humidity}
          color="var(--water)"
        />
        <Metric
          icon={Sprout}
          label="Soil moisture"
          unit="%"
          value={latest?.soilMoisture}
          color="var(--leaf)"
        />
        <Metric
          icon={Sun}
          label="Light"
          unit="lx"
          value={latest?.light}
          color="var(--sun)"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="glass rounded-3xl p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Telemetry stream</h3>
            <span className="text-xs text-muted-foreground">
              last {chartData.length} readings
            </span>
          </div>
          <div className="h-72 w-full">
            {chartData.length === 0 ? (
              <Empty />
            ) : (
              <ResponsiveContainer>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.82 0.22 140)" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="oklch(0.82 0.22 140)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.75 0.15 220)" stopOpacity={0.7} />
                      <stop offset="100%" stopColor="oklch(0.75 0.15 220)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.4 0.05 155 / 0.3)"
                  />
                  <XAxis dataKey="t" stroke="oklch(0.72 0.04 140)" fontSize={11} />
                  <YAxis stroke="oklch(0.72 0.04 140)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.18 0.03 155)",
                      border: "1px solid oklch(0.4 0.05 155 / 0.5)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="temperature"
                    stroke="oklch(0.82 0.22 140)"
                    fill="url(#g1)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="humidity"
                    stroke="oklch(0.75 0.15 220)"
                    fill="url(#g2)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <IngestForm
          deviceId={deviceId}
          onSent={() => {
            setToast("Reading sent ✓");
            load();
          }}
          onError={(m) => setToast(m)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass rounded-3xl p-6">
          <h3 className="mb-4 text-lg font-semibold">Recent readings</h3>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card/80 text-xs uppercase tracking-wider text-muted-foreground backdrop-blur">
                <tr className="text-left">
                  <th className="py-2">Time</th>
                  <th>°C</th>
                  <th>RH%</th>
                  <th>Soil</th>
                  <th>Light</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      No readings yet.
                    </td>
                  </tr>
                )}
                {history.map((r, i) => (
                  <tr key={i} className="border-t border-border/40 font-mono">
                    <td className="py-2 text-muted-foreground">
                      {r.ts ? new Date(r.ts).toLocaleTimeString() : "—"}
                    </td>
                    <td>{r.temperature}</td>
                    <td>{r.humidity}</td>
                    <td>{r.soilMoisture}</td>
                    <td>{r.light}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass rounded-3xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Aggregated statistics</h3>
          </div>
          {!stats ? (
            <p className="text-sm text-muted-foreground">
              No statistics available.
            </p>
          ) : (
            <pre className="max-h-72 overflow-auto rounded-xl bg-input/40 p-4 text-xs text-muted-foreground">
              {JSON.stringify(stats, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full glass px-5 py-3 text-sm shadow-lg">
          {toast}
        </div>
      )}
    </section>
  );
}

function Empty() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Waiting for the first sensor reading…
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  unit,
  color,
}: {
  icon: typeof Thermometer;
  label: string;
  value: number | undefined;
  unit: string;
  color: string;
}) {
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-5 w-5" style={{ color }} />
      </div>
      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-4xl font-semibold tracking-tight">
          {value ?? "—"}
        </span>
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

function IngestForm({
  deviceId,
  onSent,
  onError,
}: {
  deviceId: string;
  onSent: () => void;
  onError: (m: string) => void;
}) {
  const [temperature, setT] = useState(24);
  const [humidity, setH] = useState(55);
  const [soilMoisture, setS] = useState(40);
  const [light, setL] = useState(600);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.ingest({
        deviceId,
        temperature: Number(temperature),
        humidity: Number(humidity),
        soilMoisture: Number(soilMoisture),
        light: Number(light),
      });
      onSent();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, number, (n: number) => void, string][] = [
    ["Temperature", temperature, setT, "°C"],
    ["Humidity", humidity, setH, "%"],
    ["Soil moisture", soilMoisture, setS, "%"],
    ["Light", light, setL, "lx"],
  ];

  return (
    <form onSubmit={submit} className="glass rounded-3xl p-6">
      <h3 className="mb-1 text-lg font-semibold">Send reading</h3>
      <p className="mb-4 text-xs text-muted-foreground">
        POST <span className="font-mono text-primary">/sensor-data</span>
      </p>
      <div className="space-y-3">
        {rows.map(([label, value, set, unit]) => (
          <div key={label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-mono">
                {value}
                <span className="text-muted-foreground"> {unit}</span>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={label === "Light" ? 2000 : 100}
              value={value}
              onChange={(e) => set(Number(e.target.value))}
              className="w-full accent-[color:var(--primary)]"
            />
          </div>
        ))}
      </div>
      <button
        disabled={busy}
        className="mt-5 w-full rounded-2xl bg-[var(--gradient-leaf)] py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Sending…" : "Transmit to greenhouse"}
      </button>
    </form>
  );
}
