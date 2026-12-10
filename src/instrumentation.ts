// Runs once when the server starts. On the VPS the app is one long-running container, so a simple
// in-process timer sends queued texts (instant replies after hours, follow-ups) every minute and keeps
// the RingCentral webhook subscription alive. It also sends queued Connect lead events (does nothing
// while CONNECT_LEAD_WEBHOOK_URL / CONNECT_LEAD_SECRET are empty), and makes sure every text sent from the website has a lead.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DISABLE_WORKER === "1") return;
  const g = globalThis as unknown as { __jgWorker?: boolean };
  if (g.__jgWorker) return; // dev hot reload
  g.__jgWorker = true;

  const { processDueTexts } = await import("./lib/sms");
  const { ensureInboundSubscription } = await import("./lib/ringcentral");
  const { noteInbound, pollInbound, removeDirectTextLeads, sweepTextsWithoutLead } = await import("./lib/inbound");
  const { processConnectOutbox } = await import("./lib/connect");

  const tick = () => processDueTexts().catch((e) => console.error("text queue failed", e));
  setInterval(tick, 60_000);
  setTimeout(tick, 10_000);

  const connectTick = () => processConnectOutbox().catch((e) => console.error("[connect] outbox run failed", e));
  setInterval(connectTick, 60_000);
  setTimeout(connectTick, 20_000);

  const keepSubscription = () =>
    ensureInboundSubscription()
      .then((r) => {
        console.log(`[ringcentral] ${r}`);
        noteInbound({ webhook: r, webhookError: "" });
      })
      .catch((e) => {
        console.error("[ringcentral] subscription check failed", e);
        noteInbound({ webhookError: String(e instanceof Error ? e.message : e).slice(0, 400) });
      });
  setInterval(keepSubscription, 3600_000);
  setTimeout(keepSubscription, 30_000);

  const poll = () =>
    pollInbound()
      .then(() => noteInbound({ pollError: "", polledAt: new Date().toISOString() }))
      .catch((e) => {
        console.error("[ringcentral] inbound check failed", e);
        noteInbound({ pollError: String(e instanceof Error ? e.message : e).slice(0, 400) });
      });
  setInterval(poll, 60_000);
  setTimeout(poll, 45_000);

  // Leads wrongly made from direct texts on 2026-11-24 (before only website texts counted): remove them once
  setTimeout(() => removeDirectTextLeads().catch((e) => console.error("[inbound] direct-text lead clean-up failed", e)), 15_000);

  // Every website text becomes a lead (and so reaches Connect): catch any that have none
  const sweep = (days: number) => () => sweepTextsWithoutLead(days).catch((e) => console.error("[inbound] lead safety net failed", e));
  setInterval(sweep(1), 60_000);
  setTimeout(sweep(7), 75_000); // first run after start-up looks back a week
}
