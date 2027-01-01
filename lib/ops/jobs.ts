import { createJob, getJob, markJobCompleted, markJobFailed, markJobPending, cancelJobRow, expireFinishedAds } from '@/lib/db';

/** Background jobs the Operations Center can list, retry and cancel. */

/** Record one outgoing email as a job. Returns the job id. */
export function recordEmailJob(input: { to: string; subject: string; text: string }): string {
  try {
    return createJob({
      kind: 'email',
      title: `Email to ${input.to}: ${input.subject}`,
      payload: JSON.stringify({ to: input.to, subject: input.subject, text: input.text }),
      status: 'pending',
    });
  } catch {
    return '';
  }
}

export function finishEmailJob(id: string, result: { ok: boolean; reason?: string }) {
  if (!id) return;
  try {
    if (result.ok) markJobCompleted(id, 'Sent');
    else markJobFailed(id, result.reason || 'The email was not sent');
  } catch {
    // A failed job record must not break the email path.
  }
}

/** Try a failed (or cancelled) email job again. */
export async function retryJob(id: string): Promise<{ ok: boolean; error?: string }> {
  const job = getJob(id);
  if (!job) return { ok: false, error: 'Job not found.' };
  if (job.status === 'completed') return { ok: false, error: 'This job is already completed.' };
  if (job.kind !== 'email') return { ok: false, error: 'Only failed email jobs can be retried.' };
  let payload: { to?: string; subject?: string; text?: string } = {};
  try {
    payload = JSON.parse(String(job.payload || '{}'));
  } catch {
    return { ok: false, error: 'The job details are broken.' };
  }
  if (!payload.to || !payload.subject) return { ok: false, error: 'The job has no email details.' };
  if (!markJobPending(id)) return { ok: false, error: 'Could not start the job again.' };
  const { deliverEmailRaw } = await import('@/lib/email');
  const result = await deliverEmailRaw({ to: payload.to, subject: payload.subject, text: payload.text || '' });
  if (result.ok) {
    markJobCompleted(id, 'Sent on retry');
    return { ok: true };
  }
  markJobFailed(id, result.reason || 'The email was not sent');
  return { ok: false, error: result.reason || 'The email was not sent' };
}

/** Cancel a waiting or failed job so it will not run again. */
export function cancelJob(id: string): { ok: boolean; error?: string } {
  const job = getJob(id);
  if (!job) return { ok: false, error: 'Job not found.' };
  if (job.status === 'completed') return { ok: false, error: 'Completed jobs cannot be cancelled.' };
  if (job.status === 'cancelled') return { ok: false, error: 'This job is already cancelled.' };
  if (!cancelJobRow(id)) return { ok: false, error: 'Could not cancel this job.' };
  return { ok: true };
}

/** Expire active ads that used all their paid shown days and record it as a job. */
export function runAdScheduleJob(): { expired: number; jobId: string } {
  const expired = expireFinishedAds();
  const jobId = createJob({
    kind: 'ad_schedule',
    title: 'Ad schedule check',
    status: 'completed',
    attempts: 1,
    result: expired > 0 ? `${expired} finished ad(s) moved to ended` : 'All active ads still have shown days left',
  });
  return { expired, jobId };
}
