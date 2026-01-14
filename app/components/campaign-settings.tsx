"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Settings2 } from "lucide-react";

type CampaignRow = {
  id: string;
  message_text: string;
  schedule_cron: string;
};

const TEST_CAMPAIGN_ID = "00000000-0000-0000-0000-000000000001";

export function CampaignSettings() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    return createClient(url, key);
  }, []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [messageText, setMessageText] = useState("");
  const [scheduleCron, setScheduleCron] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { data, error } = await supabase
          .from("campaigns")
          .select("id,message_text,schedule_cron")
          .eq("id", TEST_CAMPAIGN_ID)
          .single();

        if (error) throw error;
        const row = data as CampaignRow;

        if (!cancelled) {
          setMessageText(row.message_text ?? "");
          setScheduleCron(row.schedule_cron ?? "");
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? "Failed to load campaign.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  async function onSave() {
    setSaving(true);
    setError(null);
    try {
      const { error } = await supabase
        .from("campaigns")
        .update({
          message_text: messageText,
          schedule_cron: scheduleCron,
        })
        .eq("id", TEST_CAMPAIGN_ID);

      if (error) throw error;
      alert("Saved!");
    } catch (e: any) {
      setError(e?.message ?? "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-zinc-600">
            Campaign Configuration
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Editing campaign{" "}
            <span className="font-mono">{TEST_CAMPAIGN_ID}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-zinc-100 p-3 text-zinc-900">
          <Settings2 className="h-5 w-5" aria-hidden />
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-rose-600">{error}</p>
      ) : null}

      <div className="mt-6 grid gap-4">
        <label className="grid gap-2">
          <span className="text-xs font-medium text-zinc-700">
            Message Text
          </span>
          <textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type the message your bot should send…"
            rows={4}
            className="w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
            disabled={loading || saving}
          />
        </label>

        <label className="grid gap-2">
          <span className="text-xs font-medium text-zinc-700">
            Schedule (CRON)
          </span>
          <input
            value={scheduleCron}
            onChange={(e) => setScheduleCron(e.target.value)}
            placeholder="e.g. */5 * * * *"
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
            disabled={loading || saving}
          />
        </label>

        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            {loading ? "Loading campaign…" : " "}
          </p>
          <button
            type="button"
            onClick={onSave}
            disabled={loading || saving}
            className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </section>
  );
}

