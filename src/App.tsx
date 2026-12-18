import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OnboardingScreen } from '@/src/components/OnboardingScreen';
import { AuthScreen } from '@/src/components/AuthScreen';
import { DashboardScreen } from '@/src/components/DashboardScreen';
import { SymptomVoiceScreen } from '@/src/components/SymptomVoiceScreen';
import { BookingScreen } from '@/src/components/BookingScreen';
import { AssistantPickerScreen } from '@/src/components/AssistantPickerScreen';
import { DEFAULT_ASSISTANT_ID } from '@/src/data/assistants';
import type { DashboardPayload } from '@/src/types/health';

type AppView = 'onboarding' | 'auth' | 'dashboard' | 'symptom' | 'booking' | 'assistants';

interface ServerConfig {
  googleSignInEnabled: boolean;
  smsConfigured: boolean;
}

const SESSION_STORAGE_KEY = 'aira.sessionToken';
const ASSISTANT_STORAGE_KEY = 'aira.assistantId';

function readStoredAssistant(): string {
  if (typeof window === 'undefined') return DEFAULT_ASSISTANT_ID;
  return window.localStorage.getItem(ASSISTANT_STORAGE_KEY) ?? DEFAULT_ASSISTANT_ID;
}

function bootstrap(): { token: string | null; error: string | null; autostart: boolean } {
  if (typeof window === 'undefined') {
    return { token: null, error: null, autostart: false };
  }
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('authToken');
  const urlError = params.get('authError');
  const autostart = params.get('autostart') === '1';

  if (urlToken || urlError) {
    window.history.replaceState({}, '', window.location.pathname);
  }

  const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
  const token = urlToken ?? stored;
  if (urlToken) {
    window.localStorage.setItem(SESSION_STORAGE_KEY, urlToken);
  }

  return { token, error: urlError, autostart };
}

export default function App() {
  const bootRef = useRef<ReturnType<typeof bootstrap> | null>(null);
  if (!bootRef.current) {
    bootRef.current = bootstrap();
  }
  const boot = bootRef.current;

  const [view, setView] = useState<AppView>(() =>
    boot.token ? 'dashboard' : boot.autostart ? 'auth' : 'onboarding',
  );
  const [authError] = useState<string | null>(boot.error);
  const [authToken, setAuthToken] = useState<string | null>(boot.token);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(Boolean(boot.token));
  const [config, setConfig] = useState<ServerConfig>({
    googleSignInEnabled: false,
    smsConfigured: false,
  });
  const [bookingSpecialty, setBookingSpecialty] = useState<string | undefined>(undefined);
  const [assistantId, setAssistantId] = useState<string>(() => readStoredAssistant());

  const handleSelectAssistant = useCallback((id: string) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ASSISTANT_STORAGE_KEY, id);
    }
    setAssistantId(id);
  }, []);

  const clearSession = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    setAuthToken(null);
    setDashboard(null);
  }, []);

  const loadDashboard = useCallback(async (token: string): Promise<boolean> => {
    setLoadingDashboard(true);
    try {
      const res = await fetch('/api/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return false;
      const payload = (await res.json()) as DashboardPayload;
      setDashboard(payload);
      return true;
    } catch {
      return false;
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (active && cfg) setConfig(cfg as ServerConfig);
      })
      .catch(() => {
        /* Keep defaults; the app still works with phone sign-in. */
      });

    if (boot.token) {
      loadDashboard(boot.token).then((ok) => {
        if (active && !ok) {
          clearSession();
          setView('auth');
        }
      });
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = useCallback(
    async (token: string): Promise<boolean> => {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SESSION_STORAGE_KEY, token);
      }
      setAuthToken(token);
      const ok = await loadDashboard(token);
      if (ok) {
        setView('dashboard');
        return true;
      }
      clearSession();
      return false;
    },
    [clearSession, loadDashboard],
  );

  const handleRefreshDashboard = useCallback(async () => {
    if (authToken) {
      await loadDashboard(authToken);
    }
  }, [authToken, loadDashboard]);

  const handleSignOut = useCallback(() => {
    clearSession();
    setView('onboarding');
  }, [clearSession]);

  const handleOpenBooking = useCallback((specialty?: string) => {
    setBookingSpecialty(specialty);
    setView('booking');
  }, []);

  if (view === 'onboarding') {
    return (
      <OnboardingScreen
        onGetStarted={() => setView('auth')}
        onOpenSignIn={() => setView('auth')}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        googleSignInEnabled={config.googleSignInEnabled}
        smsConfigured={config.smsConfigured}
        initialError={authError}
        onBack={() => setView('onboarding')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!authToken) {
    return (
      <AuthScreen
        googleSignInEnabled={config.googleSignInEnabled}
        smsConfigured={config.smsConfigured}
        onBack={() => setView('onboarding')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (loadingDashboard && !dashboard) {
    return (
      <div className="min-h-screen aira-canvas flex items-center justify-center p-6">
        <div className="aira-glass rounded-3xl px-8 py-6 text-center">
          <p className="text-sm font-semibold text-[#14131B]">Loading your health space…</p>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="min-h-screen aira-canvas flex items-center justify-center p-6">
        <div className="aira-glass rounded-3xl px-8 py-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#14131B]">We could not load your health space.</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-medium text-[#7C6CF6] hover:underline cursor-pointer"
          >
            Sign in again
          </button>
        </div>
      </div>
    );
  }

  if (view === 'symptom') {
    return (
      <SymptomVoiceScreen
        authToken={authToken}
        onBack={() => setView('dashboard')}
        onCheckSaved={handleRefreshDashboard}
        onFindDoctor={(specialty) => handleOpenBooking(specialty)}
      />
    );
  }

  if (view === 'booking') {
    return (
      <BookingScreen
        authToken={authToken}
        initialSpecialty={bookingSpecialty}
        onBack={() => setView('dashboard')}
        onBooked={handleRefreshDashboard}
      />
    );
  }

  if (view === 'assistants') {
    return (
      <AssistantPickerScreen
        selectedAssistantId={assistantId}
        onSelect={handleSelectAssistant}
        onBack={() => setView('dashboard')}
      />
    );
  }

  return (
    <DashboardScreen
      data={dashboard}
      authToken={authToken}
      assistantId={assistantId}
      onRefresh={handleRefreshDashboard}
      onOpenSymptomCheck={() => setView('symptom')}
      onOpenBooking={() => handleOpenBooking()}
      onOpenAssistantPicker={() => setView('assistants')}
      onSignOut={handleSignOut}
    />
  );
}
