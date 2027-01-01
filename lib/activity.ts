import { addLog, findUserById } from '@/lib/db';

type ActorLike = { id?: string | null; full_name?: string | null; email?: string | null; role?: string | null } | null | undefined;

function actorFields(actor: ActorLike) {
  if (!actor) return { actorId: null, actorName: null, actorRole: null };
  return {
    actorId: actor.id ? String(actor.id) : null,
    actorName: actor.full_name || actor.email || 'Guest',
    actorRole: actor.role || 'guest',
  };
}

/**
 * System log: one create, read, update or delete action on platform data.
 * A failed log write never stops the action.
 */
export function logActivity(
  actor: ActorLike,
  input: { action: string; entity: string; entityId?: string | null; summary: string; detail?: string | null },
) {
  addLog({ kind: 'system', level: 'info', ...actorFields(actor), ...input });
}

/** Same as logActivity, when only the user id is known. */
export function logActivityFor(
  userId: string | null | undefined,
  input: { action: string; entity: string; entityId?: string | null; summary: string; detail?: string | null },
) {
  const actor = userId ? (findUserById(String(userId)) as ActorLike) : null;
  logActivity(actor, input);
}

/** Server log: a server event such as a start-up, a payment result or a failed email. */
export function logServer(input: {
  level?: 'info' | 'warn' | 'error' | 'critical';
  action: string;
  summary: string;
  detail?: string | null;
  actor?: ActorLike;
}) {
  addLog({
    kind: 'server',
    level: input.level || 'info',
    ...actorFields(input.actor),
    action: input.action,
    entity: 'server',
    summary: input.summary,
    detail: input.detail ?? null,
  });
}
