'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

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
  const [role, setRole] = useState('user');
  const isRs = mode === 'signup' && role === 'rs';

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    const formData = new FormData(e.currentTarget);
    const body = Object.fromEntries(formData.entries());

    // A Real Estate sign up sends files, so it goes as form data. Login stays JSON.
    const res = mode === 'signup'
      ? await fetch('/api/auth/signup', { method: 'POST', body: formData })
      : await fetch('/api/auth/login', {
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
              <select
                id="role"
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="mt-1 rounded-md border p-2 w-full"
              >
                <option value="user">A buyer, renter or owner</option>
                <option value="agent">A real estate agent</option>
                <option value="rs">A Real Estate company (RS account)</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Only Real Estate (RS) accounts and admins can publish ads and listings.
              </p>
            </div>
          )}
          {isRs && (
            <div className="space-y-4 rounded-lg border bg-gray-50 p-4">
              <div>
                <h2 className="font-semibold">Real Estate company registration</h2>
                <p className="text-xs text-gray-600 mt-1">
                  Tell us about your company. We ask for your license papers and your company figures.
                </p>
              </div>
              <div>
                <Label htmlFor="agency">Company name</Label>
                <Input id="agency" name="agency" required />
              </div>
              <div>
                <Label htmlFor="bio">Company background</Label>
                <Textarea
                  id="bio"
                  name="bio"
                  required
                  minLength={20}
                  placeholder="What your company does, how long it has worked, and the areas it serves."
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="license_number">License number</Label>
                  <Input id="license_number" name="license_number" required />
                </div>
                <div>
                  <Label htmlFor="certificate_issuer">Who issued the certificate</Label>
                  <Input id="certificate_issuer" name="certificate_issuer" required placeholder="e.g. Addis Ababa City Trade Bureau" />
                </div>
                <div>
                  <Label htmlFor="certificate_no">Certificate number</Label>
                  <Input id="certificate_no" name="certificate_no" required />
                </div>
                <div>
                  <Label htmlFor="certificate">Eligibility certificate file</Label>
                  <Input id="certificate" name="certificate" type="file" accept="image/*,application/pdf" required />
                  <p className="mt-1 text-xs text-gray-500">A photo or scan of the license paper. JPG, PNG, WebP or PDF, up to 6 MB.</p>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">Company figures</p>
                <p className="text-xs text-gray-500 mb-2">Type 0 if the figure is zero.</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="total_sites">Total number of sites</Label>
                    <Input id="total_sites" name="total_sites" type="number" min={0} step={1} required />
                  </div>
                  <div>
                    <Label htmlFor="active_sites">Sites with active ads</Label>
                    <Input id="active_sites" name="active_sites" type="number" min={0} step={1} required />
                  </div>
                  <div>
                    <Label htmlFor="completed_sales">Satisfied homeowners / completed sales</Label>
                    <Input id="completed_sales" name="completed_sales" type="number" min={0} step={1} required />
                  </div>
                  <div>
                    <Label htmlFor="developing_sites">Sites under development</Label>
                    <Input id="developing_sites" name="developing_sites" type="number" min={0} step={1} required />
                  </div>
                </div>
              </div>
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
