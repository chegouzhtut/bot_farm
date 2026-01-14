import { createClient } from "@supabase/supabase-js";
import { Activity, CheckCircle2, Clock3 } from "lucide-react";
import { CampaignSettings } from "./components/campaign-settings";

type CampaignLog = {
  id: string;
  campaign_id: string;
  user_id: number;
  status: "sent" | "done" | "snoozed";
  created_at: string;
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function StatusPill({ status }: { status: CampaignLog["status"] }) {
  const cfg =
    status === "done"
      ? {
          label: "Done",
          Icon: CheckCircle2,
          className: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20",
        }
      : status === "snoozed"
        ? {
            label: "Snooze",
            Icon: Clock3,
            className: "bg-amber-500/10 text-amber-700 ring-amber-500/20",
          }
        : {
            label: "Sent",
            Icon: Activity,
            className: "bg-blue-500/10 text-blue-700 ring-blue-500/20",
          };

  const Icon = cfg.Icon;
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        cfg.className,
      ].join(" ")}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {cfg.label}
    </span>
  );
}

export default async function Home() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h1 className="text-2xl font-semibold tracking-tight">
            Bot Farm Control Center
          </h1>
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6">
            <p className="text-sm text-zinc-700">
              Missing Supabase env vars. Ensure{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              and{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              are set.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const supabase = createClient(url, anonKey);

  const [{ count: totalClicks, error: countError }, { data: logs, error: logsError }] =
    await Promise.all([
      supabase.from("campaign_logs").select("*", { count: "exact", head: true }),
      supabase
        .from("campaign_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const hasError = Boolean(countError || logsError);
  const safeTotalClicks = typeof totalClicks === "number" ? totalClicks : 0;
  const safeLogs = (logs ?? []) as CampaignLog[];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <header className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Bot Farm Control Center
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Live signals from <span className="font-medium">campaign_logs</span>
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-700">
            <Activity className="h-4 w-4" aria-hidden />
            Admin Dashboard
          </div>
        </header>

        <section className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="md:col-span-3">
            <CampaignSettings />
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-600">Total Clicks</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">
                  {safeTotalClicks.toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900 p-3 text-white">
                <CheckCircle2 className="h-5 w-5" aria-hidden />
              </div>
            </div>
            {hasError ? (
              <p className="mt-4 text-xs text-rose-600">
                Failed to fetch data from Supabase (check server logs).
              </p>
            ) : (
              <p className="mt-4 text-xs text-zinc-500">
                Count of rows in <code className="font-medium">campaign_logs</code>
              </p>
            )}
          </div>

          <div className="md:col-span-2 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-600">Recent Activity</p>
                <p className="mt-1 text-xs text-zinc-500">Last 10 entries</p>
              </div>
              <div className="rounded-2xl bg-zinc-100 p-3 text-zinc-900">
                <Activity className="h-5 w-5" aria-hidden />
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-xl border border-zinc-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  <tr>
                    <th className="px-4 py-3">User ID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 bg-white">
                  {safeLogs.length === 0 ? (
                    <tr>
                      <td className="px-4 py-6 text-zinc-600" colSpan={3}>
                        No activity yet. Click a button in Telegram to generate logs.
                      </td>
                    </tr>
                  ) : (
                    safeLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-zinc-50">
                        <td className="px-4 py-3 font-mono text-xs text-zinc-800">
                          {log.user_id}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={log.status} />
                        </td>
                        <td className="px-4 py-3 text-zinc-700">
                          {formatTime(log.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
// force update
