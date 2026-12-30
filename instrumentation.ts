/**
 * The app starts the alert job by itself, once an hour.
 *
 * This file runs one time when the server starts. No outside timer service is
 * needed, so it works on the free Railway plan. A run that overlaps another
 * run is skipped, and a failed run is logged.
 *
 * Times can be changed with env vars:
 *   ALERTS_INTERVAL_MS     default 3600000 (one hour)
 *   ALERTS_FIRST_DELAY_MS  default 120000 (two minutes after start)
 *   IN_PROCESS_ALERTS=off  turns the timer off
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;

  // Uploaded pictures and papers live on the data disk. Copy any file from the
  // old public/uploads folder once, so old links keep working after this change.
  try {
    const { copyLegacyUploads } = await import('@/lib/uploads');
    copyLegacyUploads();
  } catch (error) {
    console.error('[uploads] could not copy old uploads:', error instanceof Error ? error.message : error);
  }

  // Server log: the server started (or restarted) and is ready to take requests.
  try {
    const { logServer } = await import('@/lib/activity');
    logServer({ action: 'startup', summary: 'Server started' });
  } catch {
    // A log write must not stop the server from starting.
  }

  if (process.env.IN_PROCESS_ALERTS === 'off') return;
  if (process.env.NODE_ENV !== 'production' && process.env.IN_PROCESS_ALERTS !== 'on') return;

  const intervalMs = Number(process.env.ALERTS_INTERVAL_MS || 60 * 60 * 1000);
  const firstDelayMs = Number(process.env.ALERTS_FIRST_DELAY_MS || 2 * 60 * 1000);
  let busy = false;

  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const { runAllAlerts } = await import('@/lib/alerts');
      const result = await runAllAlerts(30);
      console.log('[alerts] automatic run', JSON.stringify(result));
      try {
        const { logServer } = await import('@/lib/activity');
        logServer({ action: 'alerts', summary: `Automatic alert run: ${result.matched} matches, ${result.sent} emails sent` });
      } catch {
        // Ignore a failed log write.
      }
    } catch (error) {
      console.error('[alerts] automatic run failed:', error instanceof Error ? error.message : error);
      try {
        const { logServer } = await import('@/lib/activity');
        logServer({ level: 'error', action: 'alerts', summary: 'Automatic alert run failed', detail: error instanceof Error ? error.message : String(error) });
      } catch {
        // Ignore a failed log write.
      }
    } finally {
      busy = false;
    }
  };

  setTimeout(tick, firstDelayMs);
  setInterval(tick, intervalMs);
  console.log(`[alerts] timer set: first run in ${Math.round(firstDelayMs / 1000)}s, then every ${Math.round(intervalMs / 1000)}s`);
}
