'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/components/language-provider';

export function ForgotPasswordForm() {
  const router = useRouter();
  const t = useT().auth;
  const [step, setStep] = useState<'identify' | 'reset'>('identify');
  const [identifier, setIdentifier] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sendCode = async (value: string, goToReset: boolean) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: value }),
    });
    const json = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.forgotCouldNotSend);
      return;
    }
    setIdentifier(json.identifier || value);
    const contact = json.contact || json.identifier || value;
    const sent = json.delivery === 'email' ? t.forgotEmailSentTo : t.forgotSmsSentTo;
    setNotice(`${sent} ${contact}. ${t.forgotEnterCode}`);
    if (goToReset) setStep('reset');
  };

  const submitIdentify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    await sendCode(String(raw.identifier || '').trim(), true);
  };

  const submitReset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const code = String(raw.code || '').trim();
    const password = String(raw.password || '');
    const confirm = String(raw.confirm || '');
    if (password !== confirm) {
      setError(t.forgotPasswordsDiffer);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code, password }),
    });
    const json = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.forgotCouldNotReset);
      return;
    }
    router.push('/dashboard');
    router.refresh();
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="rounded-lg border p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{t.forgotTitle}</h1>
        <p className="text-sm text-gray-600 mt-1">{t.forgotSubtitle}</p>

        {step === 'identify' ? (
          <form onSubmit={submitIdentify} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="identifier">{t.forgotIdentifier}</Label>
              <Input
                id="identifier"
                name="identifier"
                required
                autoComplete="username"
                placeholder={t.forgotIdentifierPlaceholder}
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t.forgotSending : t.forgotSendCode}
            </Button>
          </form>
        ) : (
          <form onSubmit={submitReset} className="mt-6 space-y-4">
            {notice && <p className="text-sm text-green-700">{notice}</p>}
            <div>
              <Label htmlFor="code">{t.forgotCodeLabel}</Label>
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
            </div>
            <div>
              <Label htmlFor="password">{t.forgotNewPassword}</Label>
              <Input id="password" name="password" type="password" minLength={6} autoComplete="new-password" required />
              <p className="mt-1 text-xs text-gray-500">{t.passwordHint}</p>
            </div>
            <div>
              <Label htmlFor="confirm">{t.forgotConfirmPassword}</Label>
              <Input id="confirm" name="confirm" type="password" minLength={6} autoComplete="new-password" required />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t.forgotResetting : t.forgotResetButton}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => sendCode(identifier, false)} disabled={loading} className="font-medium underline">
                {t.forgotResend}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('identify');
                  setError(null);
                  setNotice(null);
                }}
                className="text-gray-600 underline"
              >
                {t.forgotUseAnother}
              </button>
            </div>
          </form>
        )}

        <p className="text-sm text-gray-600 mt-5 text-center">
          <Link href="/login" className="font-medium underline">{t.forgotBackToLogin}</Link>
        </p>
      </div>
    </div>
  );
}
