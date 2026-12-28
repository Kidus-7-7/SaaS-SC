'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'form' | 'verify'>('form');
  const [via, setVia] = useState<'phone' | 'email'>('phone');
  const [delivery, setDelivery] = useState<'sms' | 'email'>('sms');
  const [pendingPhone, setPendingPhone] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());

    const res = await fetch(mode === 'login' ? '/api/auth/login' : '/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setLoading(false);

    if (json.verification_required) {
      const channel = json.via === 'email' ? 'email' : 'phone';
      setVia(channel);
      setDelivery(json.delivery === 'email' ? 'email' : 'sms');
      setPendingPhone(String(json.phone || body.phone || ''));
      setPendingEmail(json.email || String(body.email || ''));
      setStep('verify');
      setError(res.ok ? null : json.error || null);
      setNotice(
        res.ok
          ? channel === 'phone' && json.delivery !== 'email'
            ? 'We sent a six digit code by text message. Enter it below.'
            : 'We sent a six digit code to your email. Enter it below.'
          : null,
      );
      return;
    }

    if (!res.ok) {
      setError(json.error || 'Something went wrong.');
      return;
    }
    router.push('/dashboard');
    router.refresh();
  };

  const verify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const code = Object.fromEntries(new FormData(e.currentTarget).entries()).code;

    const res = await fetch(via === 'phone' ? '/api/auth/verify-phone' : '/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(via === 'phone' ? { phone: pendingPhone, code } : { email: pendingEmail, code }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || 'The code did not work.');
      return;
    }
    router.push('/dashboard');
    router.refresh();
  };

  const resend = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    const res = await fetch(via === 'phone' ? '/api/auth/resend-phone-code' : '/api/auth/resend-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(via === 'phone' ? { phone: pendingPhone, email: pendingEmail } : { email: pendingEmail }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || 'Could not send a new code.');
      return;
    }
    setDelivery(json.delivery === 'email' ? 'email' : delivery);
    setNotice(
      via === 'phone' && json.delivery !== 'email'
        ? 'A new text message is on the way. It can take a minute.'
        : 'A new code is on the way to your email. It can take a minute.',
    );
  };

  if (step === 'verify') {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="rounded-lg border p-8">
          <h1 className="text-2xl font-bold">
            {via === 'phone' && delivery !== 'email' ? 'Check your phone' : 'Check your email'}
          </h1>
          {via === 'phone' && delivery === 'email' ? (
            <>
              <p className="text-sm text-gray-600 mt-1">
                We could not send a text message to{' '}
                <span className="font-medium text-gray-900">{pendingPhone}</span>. We sent a six digit code to{' '}
                <span className="font-medium text-gray-900">{pendingEmail}</span> instead. Enter it to open your account.
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-600 mt-1">
              We sent a six digit code by text message to{' '}
              <span className="font-medium text-gray-900">{pendingPhone}</span>. Enter it to open your account.
            </p>
          )}
          {via === 'phone' && pendingEmail && delivery !== 'email' && (
            <p className="text-xs text-gray-500 mt-1">The same code also went to {pendingEmail}.</p>
          )}

          <form onSubmit={verify} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="code">Code</Label>
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {notice && <p className="text-sm text-green-700">{notice}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Please wait...' : 'Confirm phone'}
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between text-sm">
            <button type="button" onClick={resend} disabled={loading} className="font-medium underline">
              Send a new code
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('form');
                setError(null);
                setNotice(null);
              }}
              className="text-gray-600 underline"
            >
              {via === 'phone' ? 'Use another number' : 'Use another email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="rounded-lg border p-8">
        <h1 className="text-2xl font-bold">{mode === 'login' ? 'Log in' : 'Create your account'}</h1>
        <p className="text-sm text-gray-600 mt-1">
          {mode === 'login' ? 'Welcome back to Addis Balebet.' : 'Post listings, save homes and message agents.'}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <Label htmlFor="full_name">Full name</Label>
                <Input id="full_name" name="full_name" required />
              </div>
              <div>
                <Label htmlFor="phone">Mobile number</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="0911 234 567"
                  pattern="[0-9+][0-9 ]{8,16}"
                  title="An Ethiopian mobile number, for example 0911 234 567"
                />
                <p className="mt-1 text-xs text-gray-500">
                  We send a code by text message to this number. If no text message can be sent, the code goes to
                  your email. One number, one account.
                </p>
              </div>
            </>
          )}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" minLength={6} required />
          </div>
          {mode === 'signup' && (
            <div>
              <Label htmlFor="role">I am signing up as</Label>
              <select id="role" name="role" defaultValue="user" className="mt-1 rounded-md border p-2 w-full">
                <option value="user">A buyer, renter or owner</option>
                <option value="agent">A real estate agent</option>
              </select>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
          </Button>
        </form>

        <p className="text-sm text-gray-600 mt-5 text-center">
          {mode === 'login' ? (
            <>New here? <Link href="/signup" className="font-medium underline">Create an account</Link></>
          ) : (
            <>Already have an account? <Link href="/login" className="font-medium underline">Log in</Link></>
          )}
        </p>
      </div>

      {mode === 'login' && (
        <div className="mt-4 rounded-lg border bg-gray-50 p-4 text-xs text-gray-600">
          <p className="font-medium text-gray-900 mb-1">Demo accounts</p>
          <p>Admin: admin@addisbalebet.com / admin123</p>
          <p>Agent: sara@addisbalebet.com / agent123</p>
          <p>Buyer: buyer@addisbalebet.com / buyer123</p>
        </div>
      )}
    </div>
  );
}
