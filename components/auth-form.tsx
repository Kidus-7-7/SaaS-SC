'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/components/language-provider';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          renderButton: (parent: HTMLElement, options: any) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const t = useT().auth;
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
  const isAgent = mode === 'signup' && role === 'agent';
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const handleGoogleCredential = async (credential: string) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const json = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(json.error || 'Google sign-in failed. Try again.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setLoading(false);
      setError('Google sign-in failed. Try again.');
    }
  };

  useEffect(() => {
    if (!googleClientId) return;
    const init = () => {
      if (!window.google || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response: { credential?: string }) => {
          if (response?.credential) handleGoogleCredential(response.credential);
        },
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: mode === 'login' ? 'signin_with' : 'signup_with',
      });
    };
    if (window.google) {
      init();
      return;
    }
    const existing = document.querySelector('script[data-gsi="true"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', init);
      return () => existing.removeEventListener('load', init);
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gsi = 'true';
    script.onload = init;
    document.head.appendChild(script);
    return () => {
      // Keep the script; just remove nothing critical.
    };
  }, [googleClientId, mode]);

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
            ? t.smsSent
            : t.emailSent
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
        ? t.newSms
        : t.newEmail,
    );
  };

  if (step === 'verify') {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="rounded-lg border p-8">
          <h1 className="text-2xl font-bold">
            {via === 'phone' && delivery !== 'email' ? t.verifyPhoneTitle : t.verifyEmailTitle}
          </h1>
          {via === 'phone' && delivery === 'email' ? (
            <>
              <p className="text-sm text-gray-600 mt-1">
                {t.checkEmailFallbackBody}{' '}
                <span className="font-medium text-gray-900">{pendingPhone}</span>.{' '}
                <span className="font-medium text-gray-900">{pendingEmail}</span>{' '}
                {t.enterToOpen}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-600 mt-1">
              {t.checkPhoneBody}{' '}
              <span className="font-medium text-gray-900">{pendingPhone}</span>. {t.enterToOpen}
            </p>
          )}
          {via === 'phone' && pendingEmail && delivery !== 'email' && (
            <p className="text-xs text-gray-500 mt-1">{t.sameCodeAlsoWent} {pendingEmail}.</p>
          )}

          <form onSubmit={verify} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="code">{t.codeLabel}</Label>
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {notice && <p className="text-sm text-green-700">{notice}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t.pleaseWait : t.confirmPhone}
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between text-sm">
            <button type="button" onClick={resend} disabled={loading} className="font-medium underline">
              {t.sendNewCode}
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
              {via === 'phone' ? t.useAnotherNumber : t.useAnotherEmail}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${isRs ? 'max-w-2xl' : 'max-w-md'} mx-auto px-4 py-14`}>
      <div className="rounded-lg border p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{mode === 'login' ? t.loginTitle : t.signupTitle}</h1>
        <p className="text-sm text-gray-600 mt-1">
          {mode === 'login' ? t.loginSubtitle : t.signupSubtitle}
        </p>

        {googleClientId && (
          <div className="mt-6 space-y-3">
            <div ref={googleButtonRef} className="flex justify-center" />
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-gray-500">{t.or || 'or'}</span>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5">
          {mode === 'signup' && (
            <div className={isRs ? 'grid sm:grid-cols-2 gap-4' : 'space-y-4'}>
              <div>
                <Label htmlFor="full_name">{t.fullName}</Label>
                <Input id="full_name" name="full_name" required />
              </div>
              <div>
                <Label htmlFor="phone">{t.mobileNumber}</Label>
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
                  {t.mobileHint}
                </p>
              </div>
            </div>
          )}
          <div className={isRs ? 'grid sm:grid-cols-2 gap-4' : 'space-y-4'}>
            <div>
              <Label htmlFor="email">{t.email}</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div>
              <Label htmlFor="password">{t.password}</Label>
              <Input id="password" name="password" type="password" minLength={6} required />
              <p className="mt-1 text-xs text-gray-500">{t.passwordHint}</p>
            </div>
          </div>
          {mode === 'signup' && (
            <div>
              <Label htmlFor="role">{t.roleLabel}</Label>
              <select
                id="role"
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="mt-1 rounded-md border p-2 w-full bg-white"
              >
                <option value="user">{t.roleBuyer}</option>
                <option value="agent">{t.roleAgent}</option>
                <option value="rs">{t.roleRs}</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                {t.roleHint}
              </p>
            </div>
          )}
          {isAgent && (
            <div className="space-y-4 rounded-xl border bg-gray-50/80 p-5">
              <div>
                <h2 className="text-lg font-semibold">{t.agentPhotoSection}</h2>
                <p className="text-xs text-gray-600 mt-0.5">{t.agentPhotoHint}</p>
              </div>
              <div>
                <Label htmlFor="photo">{t.agentPhotoLabel}</Label>
                <Input
                  id="photo"
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  className="bg-white"
                />
                <p className="mt-1 text-xs text-gray-500">{t.agentPhotoRequired}</p>
              </div>
            </div>
          )}
          {isRs && (
            <div className="space-y-6 rounded-xl border bg-gray-50/80 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">{t.rsSectionTitle}</h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {t.rsSectionSubtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.companyDetails}</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="agency">{t.companyName}</Label>
                    <Input id="agency" name="agency" required />
                  </div>
                  <div>
                    <Label htmlFor="website">
                      {t.companyWebsite} <span className="font-normal text-gray-400">{t.optional}</span>
                    </Label>
                    <div className="relative">
                      <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                      <Input
                        id="website"
                        name="website"
                        type="text"
                        inputMode="url"
                        autoComplete="url"
                        placeholder="https://www.yourcompany.com"
                        className="pl-9"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <Label htmlFor="bio">{t.companyBackground}</Label>
                  <Textarea
                    id="bio"
                    name="bio"
                    required
                    minLength={20}
                    rows={3}
                    placeholder="What your company does, how long it has worked, and the areas it serves."
                  />
                </div>
              </div>

              <div className="space-y-4 border-t pt-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.rsMediaTitle}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{t.rsMediaHint}</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="logo">{t.rsLogoLabel}</Label>
                    <Input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" required className="bg-white" />
                    <p className="mt-1 text-xs text-gray-500">{t.rsLogoRequired}</p>
                  </div>
                  <div>
                    <Label htmlFor="cover">{t.rsCoverLabel}</Label>
                    <Input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" required className="bg-white" />
                    <p className="mt-1 text-xs text-gray-500">{t.rsCoverRequired}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.licenseAndCertificate}</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="license_number">{t.licenseNumber}</Label>
                    <Input id="license_number" name="license_number" required />
                  </div>
                  <div>
                    <Label htmlFor="certificate_no">{t.certificateNumber}</Label>
                    <Input id="certificate_no" name="certificate_no" required />
                  </div>
                  <div>
                    <Label htmlFor="certificate_issuer">{t.certificateIssuer}</Label>
                    <Input
                      id="certificate_issuer"
                      name="certificate_issuer"
                      required
                      placeholder="e.g. Addis Ababa City Trade Bureau"
                    />
                  </div>
                  <div>
                    <Label htmlFor="certificate">{t.eligibilityCertificate}</Label>
                    <Input id="certificate" name="certificate" type="file" accept="image/*,application/pdf" required className="bg-white" />
                    <p className="mt-1 text-xs text-gray-500">
                      {t.certificateHint}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t pt-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.companyFigures}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{t.figuresHint}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="total_sites">{t.totalSites}</Label>
                    <Input id="total_sites" name="total_sites" type="number" min={0} step={1} required className="bg-white" />
                  </div>
                  <div>
                    <Label htmlFor="active_sites">{t.activeSites}</Label>
                    <Input id="active_sites" name="active_sites" type="number" min={0} step={1} required className="bg-white" />
                  </div>
                  <div>
                    <Label htmlFor="completed_sales">{t.completedSales}</Label>
                    <Input id="completed_sales" name="completed_sales" type="number" min={0} step={1} required className="bg-white" />
                  </div>
                  <div>
                    <Label htmlFor="developing_sites">{t.developingSites}</Label>
                    <Input id="developing_sites" name="developing_sites" type="number" min={0} step={1} required className="bg-white" />
                  </div>
                </div>
              </div>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t.pleaseWait : mode === 'login' ? t.submitLogin : t.submitSignup}
          </Button>
        </form>

        {mode === 'login' && (
          <p className="text-sm text-gray-600 mt-4 text-center">
            <Link href="/forgot-password" className="font-medium underline">{t.forgotPassword}</Link>
          </p>
        )}

        <p className="text-sm text-gray-600 mt-5 text-center">
          {mode === 'login' ? (
            <>{t.newHere} <Link href="/signup" className="font-medium underline">{t.createAccount}</Link></>
          ) : (
            <>{t.alreadyHaveAccount} <Link href="/login" className="font-medium underline">{t.logInLink}</Link></>
          )}
        </p>
      </div>

      {mode === 'login' && (
        <div className="mt-4 rounded-lg border bg-gray-50 p-4 text-xs text-gray-600">
          <p className="font-medium text-gray-900 mb-1">{t.demoAccounts}</p>
          <p>Admin: admin@addisbalebet.com / admin123</p>
          <p>Agent: sara@addisbalebet.com / agent123</p>
          <p>Buyer: buyer@addisbalebet.com / buyer123</p>
        </div>
      )}
    </div>
  );
}
