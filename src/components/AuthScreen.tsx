import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Camera,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Phone,
  User,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/card';
import { signInWithGoogle } from '@/src/lib/firebase';
import { validateCredentials } from '@/src/utils/healthLogic';
import type { UserAccount } from '@/src/types/health';

interface AuthScreenProps {
  selectedAssistantId: string;
  initialMode?: 'login' | 'register';
  onBack: () => void;
  onAuthenticated: (token: string, user: UserAccount) => Promise<boolean> | void;
}

function AiraBrandLogo() {
  return (
    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8977FA] via-[#A992FA] to-[#E0A9EF] shadow-[0_6px_18px_rgba(124,108,246,0.28)] flex items-center justify-center shrink-0">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M12 4.5C7.85786 4.5 4.5 7.85786 4.5 12C4.5 16.1421 7.85786 19.5 12 19.5C16.1421 19.5 19.5 16.1421 19.5 12"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 8.5V15.5M8.5 12H15.5"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function GoogleLogoIcon() {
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
      <path
        fill="#FBBC05"
        d="M5.03 14.02A7.2 7.2 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.16l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.23 0 3.05 2.8 1.02 6.84l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AuthScreen({
  selectedAssistantId,
  initialMode = 'register',
  onBack,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [idCardNumber, setIdCardNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [passcode, setPasscode] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      setError('Profile photo must be smaller than 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarUrl(String(reader.result ?? ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateCredentials({
      idCardNumber,
      phoneNumber,
      passcode,
      fullName: mode === 'register' ? fullName : undefined,
      isRegister: mode === 'register',
    });

    if (!validation.valid) {
      setError(validation.error ?? 'Please check your credentials.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          idCardNumber,
          phoneNumber,
          passcode,
          selectedAssistant: selectedAssistantId,
          avatarUrl: mode === 'register' ? avatarUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Authentication failed.');
        return;
      }
      const entered = await onAuthenticated(data.token, data.user);
      if (entered === false) {
        setError('Signed in, but could not load your health space. Please try again.');
      }
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      const idToken = await result.user.getIdToken();
      const res = await fetch('/api/dashboard', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Google sign-in failed.');
        return;
      }
      const entered = await onAuthenticated(idToken, data.user);
      if (entered === false) {
        setError('Signed in with Google, but could not load your health space.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen aira-canvas flex flex-col px-5 py-6 lg:px-12">
      <header className="w-full max-w-[1040px] mx-auto flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to assistant selection"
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
          {/* AIRA HEALTH Logo & Brand Header */}
          <div className="flex items-center gap-3.5 pb-5 mb-5 border-b border-[#EAE5F5]">
            <AiraBrandLogo />
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#7C6CF6]">
                AIRA HEALTH
              </p>
              <h1 className="text-lg font-semibold text-[#14131B] truncate">
                {mode === 'register' ? 'Create Your Health Account' : 'Welcome Back'}
              </h1>
            </div>
          </div>

          {/* Segmented Mode Switch */}
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFEBF9]/80 mb-5"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#14131B] shadow-sm'
                  : 'text-[#68637A] hover:text-[#14131B]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#14131B] shadow-sm'
                  : 'text-[#68637A] hover:text-[#14131B]'
              }`}
            >
              Login
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="auth-avatar-upload"
                    className="relative w-14 h-14 rounded-full bg-[#EFEBF9] border border-[#DFD8F2] flex items-center justify-center overflow-hidden cursor-pointer hover:border-[#8775FA] transition-colors shrink-0"
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Your profile preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera className="w-5 h-5 text-[#7C6CF6]" />
                    )}
                    <input
                      id="auth-avatar-upload"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoPick}
                      className="sr-only"
                    />
                  </label>
                  <div className="min-w-0">
                    <label
                      htmlFor="auth-avatar-upload"
                      className="block text-xs font-medium text-[#14131B] cursor-pointer"
                    >
                      Your Profile Photo
                    </label>
                    <p className="text-[11px] text-[#736E84]">
                      {avatarUrl ? 'Photo selected · Tap to change' : 'Optional · Upload your own photo'}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-medium text-[#4D495C] mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="auth-fullname"
                      type="text"
                      required
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-id-card"
                className="block text-xs font-medium text-[#4D495C] mb-1.5"
              >
                Rwandan National ID (16 digits)
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="auth-id-card"
                  type="text"
                  inputMode="numeric"
                  maxLength={22}
                  required
                  placeholder="1 1998 8 0012345 1 02"
                  value={idCardNumber}
                  onChange={(e) =>
                    setIdCardNumber(e.target.value.replace(/[^\d\s]/g, '').slice(0, 22))
                  }
                  className="pl-10 font-mono placeholder:font-sans"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-phone"
                className="block text-xs font-medium text-[#4D495C] mb-1.5"
              >
                Rwandan Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="auth-phone"
                  type="tel"
                  required
                  placeholder="+250 788 123 456"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-passcode"
                className="block text-xs font-medium text-[#4D495C] mb-1.5"
              >
                6-Digit Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8C879E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  id="auth-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="6-digit passcode"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="pl-10 pr-11 tracking-[0.25em] font-mono placeholder:tracking-normal placeholder:font-sans"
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

            {error && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-[#111115] hover:bg-[#24232B] text-white font-semibold"
            >
              {loading
                ? 'Verifying...'
                : mode === 'register'
                  ? 'Register & Enter Health Space'
                  : 'Sign In'}
            </Button>
          </form>

          <div className="relative my-5 flex items-center">
            <div className="flex-1 border-t border-[#E6E0F4]" />
            <span className="px-3 text-[11px] text-[#847F96]">or</span>
            <div className="flex-1 border-t border-[#E6E0F4]" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full h-11 rounded-2xl text-xs font-semibold gap-2.5"
          >
            <GoogleLogoIcon />
            <span>Continue with Google</span>
          </Button>
        </motion.div>
      </main>
    </div>
  );
}
