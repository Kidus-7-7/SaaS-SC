'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useT } from '@/components/language-provider';
import { exportRows } from '@/lib/admin-export';

export type AdminUserRow = {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: string;
  rs_status?: string | null;
  email_verified?: number | null;
  phone_verified?: number | null;
  is_super_admin?: number | null;
  created_at: string;
};

export type DomainBanRow = {
  id: string;
  domain: string;
  reason?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
};

type ActionModal =
  | { type: 'edit'; user: AdminUserRow }
  | { type: 'delete'; user: AdminUserRow }
  | { type: 'ban'; domain: string }
  | { type: 'unban'; ban: DomainBanRow };

function fmtWhen(value: string | null | undefined): string {
  if (!value) return '—';
  const iso = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

function emailDomain(email: string): string {
  const at = String(email || '').lastIndexOf('@');
  return at > 0 ? email.slice(at + 1).toLowerCase() : '';
}

export function UsersPanel({
  users,
  domainBans,
}: {
  users: AdminUserRow[];
  domainBans: DomainBanRow[];
}) {
  const router = useRouter();
  const t = useT().admin;
  const r = t.recovery;
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [banDraft, setBanDraft] = useState('');
  const [modal, setModal] = useState<ActionModal | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [domain, setDomain] = useState('');
  const [reason, setReason] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const bannedDomains = useMemo(() => new Set(domainBans.map((b) => String(b.domain).toLowerCase())), [domainBans]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'verified' && Number(u.email_verified ?? 1) === 0) return false;
      if (statusFilter === 'unverified' && Number(u.email_verified ?? 1) !== 0) return false;
      if (!q) return true;
      return `${u.full_name} ${u.email} ${u.phone || ''}`.toLowerCase().includes(q);
    });
  }, [users, search, roleFilter, statusFilter]);

  const roleLabel = (role: string) => {
    if (role === 'agent') return r.roleAgent;
    if (role === 'rs') return r.roleRs;
    if (role === 'admin') return r.roleAdmin;
    return r.roleBuyer;
  };

  const statusLabel = (u: AdminUserRow) => (Number(u.email_verified ?? 1) === 0 ? r.statusUnverified : r.statusVerified);
  const roleBadge = (u: AdminUserRow) => (u.role === 'admin' && Number(u.is_super_admin || 0) === 1 ? `${roleLabel(u.role)} · ${r.superAdmin}` : roleLabel(u.role));

  const exportUsers = (format: 'csv' | 'json') => {
    exportRows(
      format,
      'users',
      [
        { key: 'name', label: t.name },
        { key: 'email', label: t.email },
        { key: 'phone', label: 'Phone' },
        { key: 'role', label: t.role },
        { key: 'status', label: r.statusCol },
        { key: 'joined', label: t.joined },
      ],
      filtered.map((u) => ({
        name: u.full_name,
        email: u.email,
        phone: u.phone || '',
        role: roleBadge(u),
        status: statusLabel(u),
        joined: u.created_at,
      })),
    );
  };

  const openEdit = (u: AdminUserRow) => {
    setModal({ type: 'edit', user: u });
    setNewEmail(u.email);
    setReason('');
    setAck(false);
    setError('');
    setNotice('');
  };

  const openDelete = (u: AdminUserRow) => {
    setModal({ type: 'delete', user: u });
    setReason('');
    setAck(false);
    setError('');
    setNotice('');
  };

  const openBan = (value: string) => {
    setModal({ type: 'ban', domain: value });
    setDomain(value);
    setReason('');
    setAck(false);
    setError('');
    setNotice('');
  };

  const openUnban = (ban: DomainBanRow) => {
    setModal({ type: 'unban', ban });
    setReason('');
    setAck(false);
    setError('');
    setNotice('');
  };

  const closeModal = () => {
    if (busy) return;
    setModal(null);
    setError('');
  };

  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim());
  const canConfirm = Boolean(modal) && !busy && ack && reason.trim().length >= 5
    && (modal?.type !== 'edit' || emailLooksValid)
    && (modal?.type !== 'ban' || domain.trim().length > 0);

  const submit = async () => {
    if (!modal || !canConfirm) return;
    setBusy(true);
    setError('');
    try {
      let payload: Record<string, unknown> = {};
      let success = r.banDone;
      if (modal.type === 'edit') {
        payload = { action: 'update_user_email', id: modal.user.id, email: newEmail.trim().toLowerCase(), reason: reason.trim(), confirm: true };
        success = r.editDone;
      } else if (modal.type === 'delete') {
        payload = { action: 'delete_user', id: modal.user.id, reason: reason.trim(), confirm: true };
        success = r.deleteDone;
      } else if (modal.type === 'ban') {
        payload = { action: 'ban_email_domain', domain: domain.trim(), reason: reason.trim(), confirm: true };
        success = r.banDone;
      } else {
        payload = { action: 'unban_email_domain', id: modal.ban.id, reason: reason.trim(), confirm: true };
        success = r.unbanDone;
      }
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || r.failed);
        return;
      }
      setModal(null);
      setNotice(success);
      router.refresh();
    } catch {
      setError(r.failed);
    } finally {
      setBusy(false);
    }
  };

  const modalTitle = modal ? (modal.type === 'edit' ? r.editTitle : modal.type === 'delete' ? r.deleteTitle : modal.type === 'ban' ? r.banTitle : r.unbanTitle) : '';
  const modalDetail = modal ? (modal.type === 'edit' ? r.editExplain : modal.type === 'delete' ? r.deleteExplain : modal.type === 'ban' ? r.banExplain : r.unbanExplain) : '';
  const destructive = modal?.type === 'delete' || modal?.type === 'ban';

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-amber-200 bg-amber-50/60 p-4">
        <h3 className="text-base font-bold">{r.title}</h3>
        <p className="mt-0.5 text-sm text-gray-700">{r.intro}</p>
      </div>

      {notice && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</div>}

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1 text-sm">
          <span className="text-xs font-medium text-gray-700">{r.searchPlaceholder}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={r.searchPlaceholder}
            className="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
          />
        </label>
        <label className="text-sm">
          <span className="text-xs font-medium text-gray-700">{t.role}</span>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm">
            <option value="all">{r.allRoles}</option>
            <option value="user">{r.roleBuyer}</option>
            <option value="agent">{r.roleAgent}</option>
            <option value="rs">{r.roleRs}</option>
            <option value="admin">{r.roleAdmin}</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="text-xs font-medium text-gray-700">{r.statusCol}</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm">
            <option value="all">{r.allStatuses}</option>
            <option value="verified">{r.statusVerified}</option>
            <option value="unverified">{r.statusUnverified}</option>
          </select>
        </label>
        <button type="button" onClick={() => exportUsers('csv')} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{r.exportCsv}</button>
        <button type="button" onClick={() => exportUsers('json')} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{r.exportJson}</button>
        <span className="text-xs text-gray-600">{r.showing}: {filtered.length} {r.of} {users.length}</span>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-gray-600">{r.noUsersMatch}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">{t.name}</th>
                <th className="p-3">{t.email}</th>
                <th className="p-3">{t.role}</th>
                <th className="p-3">{r.statusCol}</th>
                <th className="p-3">{t.joined}</th>
                <th className="p-3">{r.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const dom = emailDomain(u.email);
                const domBanned = dom ? bannedDomains.has(dom) : false;
                return (
                  <tr key={u.id} className="border-t align-middle">
                    <td className="whitespace-nowrap p-3">{u.full_name}</td>
                    <td className="whitespace-nowrap p-3">
                      {u.email}
                      {domBanned && <span className="ml-2 rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">{r.bannedBadge}</span>}
                    </td>
                    <td className="whitespace-nowrap p-3 capitalize">{roleBadge(u)}{u.role === 'rs' ? ` (${u.rs_status || 'pending'})` : ''}</td>
                    <td className="whitespace-nowrap p-3">{statusLabel(u)}</td>
                    <td className="whitespace-nowrap p-3">{new Date(u.created_at).toLocaleDateString()}</td>
                    <td className="whitespace-nowrap p-3">
                      {u.role === 'admin' ? (
                        <span className="text-xs text-gray-600">{r.managedInOps}</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => openEdit(u)} className="rounded-md border bg-white px-2 py-1 text-xs font-medium hover:bg-gray-50">{r.editEmail}</button>
                          {dom && !domBanned && (
                            <button type="button" onClick={() => openBan(dom)} className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100">{r.banDomain}</button>
                          )}
                          <button type="button" onClick={() => openDelete(u)} className="rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100">{r.deleteAccount}</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t pt-4">
        <h4 className="font-semibold">{r.banListTitle}</h4>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="font-medium">{r.domainLabel}</span>
            <input
              value={banDraft}
              onChange={(e) => setBanDraft(e.target.value)}
              maxLength={180}
              placeholder={r.domainPlaceholder}
              className="mt-1 block w-64 rounded-md border px-3 py-1.5 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={!banDraft.trim() || bannedDomains.has(emailDomain(banDraft.trim().includes('@') ? banDraft.trim() : `x@${banDraft.trim()}`))}
            onClick={() => openBan(banDraft.trim())}
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            {r.banDomain}
          </button>
        </div>
        {domainBans.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">{r.noBans}</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-gray-50 text-left">
                <tr>
                  <th className="p-3">{r.domainCol}</th>
                  <th className="p-3">{r.reasonCol}</th>
                  <th className="p-3">{r.bannedByCol}</th>
                  <th className="p-3">{r.timeCol}</th>
                  <th className="p-3">{r.actions}</th>
                </tr>
              </thead>
              <tbody>
                {domainBans.map((b) => (
                  <tr key={b.id} className="border-t">
                    <td className="whitespace-nowrap p-3 font-medium">{b.domain}</td>
                    <td className="p-3">{b.reason || '—'}</td>
                    <td className="whitespace-nowrap p-3">{b.created_by_name || b.created_by || '—'}</td>
                    <td className="whitespace-nowrap p-3">{fmtWhen(b.created_at)}</td>
                    <td className="whitespace-nowrap p-3">
                      <button type="button" onClick={() => openUnban(b)} className="rounded-md border bg-white px-2 py-1 text-xs font-medium hover:bg-gray-50">{r.unban}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div role="dialog" aria-modal="true" aria-label={modalTitle} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-lg border bg-white p-5 text-left shadow-xl">
            <h3 className="text-lg font-bold">{modalTitle}</h3>
            <p className="text-sm text-gray-700">
              {modal.type === 'edit' || modal.type === 'delete' ? <strong>{modal.user.full_name} ({modal.user.email})</strong> : modal.type === 'ban' ? null : <strong>{modal.ban.domain}</strong>}
            </p>
            <p className="text-sm text-gray-600">{modalDetail}</p>

            {modal.type === 'edit' && (
              <label className="block text-sm">
                <span className="font-medium">{r.newEmail}</span>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  maxLength={254}
                  autoComplete="off"
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
            )}

            {modal.type === 'ban' && (
              <label className="block text-sm">
                <span className="font-medium">{r.domainLabel}</span>
                <input
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  maxLength={180}
                  placeholder={r.domainPlaceholder}
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
            )}

            <label className="block text-sm">
              <span className="font-medium">{r.reason}</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder={r.reasonPlaceholder}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
              <span className="mt-0.5 block text-xs text-gray-500">{r.reasonHint}</span>
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5" />
              <span>{r.ack}</span>
            </label>

            {error && <p className="text-sm font-medium text-red-700">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" disabled={busy} onClick={closeModal} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => void submit()}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 ${destructive ? 'border-red-300 bg-red-600 hover:bg-red-700' : 'border-amber-300 bg-amber-600 hover:bg-amber-700'}`}
              >
                {busy ? r.working : r.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
