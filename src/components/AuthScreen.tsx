import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CreditCard, Eye, EyeOff, Loader2, Lock, Phone, User } from '@/src/components/ui/icons';
import { AiraLogo } from '@/src/components/AiraLogo';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/card';
import { validateCredentials } from '@/src/utils/healthLogic';

interface AuthScreenProps {
  googleSignInEnabled: boolean;
  smsConfigured: boolean;
  initialError?: string | null;
  onBack: () => void;
  onAuthenticated: (token: string) => Promise<boolean> | void;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.05 21.2 7.23 24 12 24Z"
      />
      <path fill="#FBBC05" d="M5.03 14.02A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.16l4.01-3.14Z" />
      <path
        fill="#EA4335"
        d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.23 0 3.05 2.8 1.02 6.84l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AuthScreen({
  googleSignInEnabled,
  smsConfigured,
  initialError,
  onBack,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [step, setStep] = useState<'details' | 'verify'>('details');

  const [fullName, setFullName] = useState('');
  const [idCardNumber, setIdCardNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);

  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const resetTransient = () => {
    setError(null);
    setDevCode(null);
  };

  const switchMode = (next: 'register' | 'login') => {
    setMode(next);
    setStep('details');
    resetTransient();
  };

  const requestOtp = async () => {
    setError(null);
    const validation = validateCredentials({
      idCardNumber,
      phoneNumber,
      passcode: '000000',
      fullName,
      isRegister: true,
    });
    if (!validation.valid) {
      setError(validation.error ?? 'Please check your details.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not send the verification code.');
        return;
      }
      setDevCode(typeof data.devCode === 'string' ? data.devCode : null);
      setStep('verify');
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otpCode)) {
      setError('Enter the 6-digit code from the SMS.');
      return;
    }
    if (!/^\d{6}$/.test(passcode)) {
      setError('Choose a 6-digit passcode to secure your account.');
      return;
    }

    setLoading(true);
    try {
      const verifyRes = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber, code: otpCode }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        setError(verifyData.error ?? 'Incorrect verification code.');
        return;
      }

      const registerRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          idCardNumber,
          phoneNumber,
          passcode,
          verificationToken: verifyData.verificationToken,
        }),
      });
      const registerData = await registerRes.json();
      if (!registerRes.ok) {
        setError(registerData.error ?? 'Registration failed.');
        return;
      }

      const entered = await onAuthenticated(registerData.token);
      if (entered === false) {
        setError('Account created, but we could not load your health space. Please sign in.');
        setMode('login');
        setStep('details');
      }
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber, passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Phone number or passcode is incorrect.');
        return;
      }
      const entered = await onAuthenticated(data.token);
      if (entered === false) {
        setError('Signed in, but we could not load your health space. Please try again.');
      }
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    setError(null);
    if (!googleSignInEnabled) {
      setError(
        'Google sign-in is not enabled on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the .env file and restart.',
      );
      return;
    }
    window.location.assign('/api/auth/google/start');
  };

  return (
    <div className="min-h-screen aira-canvas flex flex-col px-5 py-6 lg:px-12">
      <header className="w-full max-w-[1040px] mx-auto flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="w-11" />
      </header>

      <main className="flex-1 flex items-center justify-center pb-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] aira-glass rounded-[28px] p-6 sm:p-8"
        >
          <div className="flex items-center gap-3.5 pb-5 mb-5 border-b border-[#EAE5F5]">
            <AiraLogo size={44} />
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#7C6CF6]">AIRA HEALTH</p>
              <h1 className="text-lg font-semibold text-[#14131B] truncate">
                {mode === 'register'
                  ? step === 'verify'
                    ? 'Verify Your Phone'
                    : 'Create Your Account'
                  : 'Welcome Back'}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFEBF9]/80 mb-5" role="tablist">
            {(['register', 'login'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                onClick={() => switchMode(tab)}
                className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  mode === tab ? 'bg-white text-[#14131B] shadow-sm' : 'text-[#68637A] hover:text-[#14131B]'
                }`}
              >
                {tab === 'register' ? 'Register' : 'Sign in'}
              </button>
            ))}
          </div>

          {mode === 'register' && step === 'details' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void requestOtp();
              }}
              className="space-y-4"
            >
              <Field label="Full name" htmlFor="auth-name" icon={<User className="w-4 h-4 text-[#8C879E]" />}>
                <Input
                  id="auth-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="pl-10"
                  required
                />
              </Field>

              <Field
                label="Rwandan National ID (16 digits)"
                htmlFor="auth-id"
                icon={<CreditCard className="w-4 h-4 text-[#8C879E]" />}
              >
                <Input
                  id="auth-id"
                  inputMode="numeric"
                  value={idCardNumber}
                  onChange={(e) => setIdCardNumber(e.target.value.replace(/[^\d\s]/g, '').slice(0, 22))}
                  placeholder="1 1998 8 0012345 1 02"
                  className="pl-10 font-mono placeholder:font-sans"
                  required
                />
              </Field>

              <Field
                label="Rwandan phone number"
                htmlFor="auth-phone"
                icon={<Phone className="w-4 h-4 text-[#8C879E]" />}
              >
                <Input
                  id="auth-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0788 123 456"
                  className="pl-10"
                  required
                />
              </Field>

              {error && <ErrorNote message={error} />}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-2xl bg-[#111115] hover:bg-[#24232B] text-white font-semibold"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send verification code'}
              </Button>
            </form>
          )}

          {mode === 'register' && step === 'verify' && (
            <form onSubmit={verifyAndRegister} className="space-y-4">
              <p className="text-xs text-[#5E5A6E]">
                {smsConfigured
                  ? `We sent a 6-digit code to ${phoneNumber}.`
                  : 'SMS is in development mode on this server — use the code shown below.'}
              </p>

              {devCode && (
                <div className="rounded-2xl bg-[#F5F1FE] border border-[#E2D8FA] px-4 py-3">
                  <p className="text-[11px] font-medium text-[#6B677C]">Development code</p>
                  <p className="text-lg font-bold tracking-[0.3em] text-[#14131B] font-mono">{devCode}</p>
                </div>
              )}

              <div>
                <label htmlFor="auth-otp" className="block text-xs font-medium text-[#4D495C] mb-1.5">
                  SMS verification code
                </label>
                <Input
                  id="auth-otp"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  className="tracking-[0.3em] font-mono placeholder:tracking-normal placeholder:font-sans"
                  required
                />
              </div>

              <div>
                <label htmlFor="auth-passcode" className="block text-xs font-medium text-[#4D495C] mb-1.5">
                  Create a 6-digit passcode
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    id="auth-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    inputMode="numeric"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit passcode"
                    className="pl-10 pr-11 tracking-[0.25em] font-mono placeholder:tracking-normal placeholder:font-sans"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-[#78738A] hover:text-[#14131B] cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && <ErrorNote message={error} />}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-2xl bg-[#111115] hover:bg-[#24232B] text-white font-semibold"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify & create account'}
              </Button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    resetTransient();
                  }}
                  className="font-medium text-[#6B677C] hover:text-[#14131B] cursor-pointer"
                >
                  Change details
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void requestOtp()}
                  className="font-medium text-[#7C6CF6] hover:underline cursor-pointer disabled:opacity-50"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <Field
                label="Rwandan phone number"
                htmlFor="login-phone"
                icon={<Phone className="w-4 h-4 text-[#8C879E]" />}
              >
                <Input
                  id="login-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0788 123 456"
                  className="pl-10"
                  required
                />
              </Field>

              <div>
                <label htmlFor="login-passcode" className="block text-xs font-medium text-[#4D495C] mb-1.5">
                  6-digit passcode
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    id="login-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    inputMode="numeric"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit passcode"
                    className="pl-10 pr-11 tracking-[0.25em] font-mono placeholder:tracking-normal placeholder:font-sans"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-[#78738A] hover:text-[#14131B] cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && <ErrorNote message={error} />}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-2xl bg-[#111115] hover:bg-[#24232B] text-white font-semibold"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign in'}
              </Button>
            </form>
          )}

          <div className="relative my-5 flex items-center">
            <div className="flex-1 border-t border-[#E6E0F4]" />
            <span className="px-3 text-[11px] text-[#847F96]">or</span>
            <div className="flex-1 border-t border-[#E6E0F4]" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full h-11 rounded-2xl text-xs font-semibold gap-2.5"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </Button>
        </motion.div>
      </main>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  icon,
  children,
}: {
  label: string;
  htmlFor: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-[#4D495C] mb-1.5">
        {label}
      </label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2">{icon}</span>
        {children}
      </div>
    </div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#B91C1C] flex items-start gap-2"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}
