import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { OnboardingScreen } from '@/src/components/OnboardingScreen';
import { AuthScreen } from '@/src/components/AuthScreen';
import { DashboardScreen } from '@/src/components/DashboardScreen';
import { SymptomVoiceScreen } from '@/src/components/SymptomVoiceScreen';
import { getAssistantById } from '@/src/data/assistants';
import { auth, logOut } from '@/src/lib/firebase';
import type { AssistantProfile, DashboardPayload, UserAccount } from '@/src/types/health';

type AppView = 'onboarding' | 'auth' | 'dashboard' | 'voice';

export default function App() {
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'auth';
      }
    }
    return 'onboarding';
  });

  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [selectedAssistantId, setSelectedAssistantId] = useState<AssistantProfile['id']>('aira');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const loadDashboard = useCallback(async (token: string) => {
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

  // Restore Firebase session if the user signed in with Google
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !authToken) {
        const token = await fbUser.getIdToken();
        setAuthToken(token);
        const ok = await loadDashboard(token);
        if (ok) setView('dashboard');
      }
    });
    return () => unsubscribe();
  }, [authToken, loadDashboard]);

  const handleAuthenticated = async (token: string, _user: UserAccount): Promise<boolean> => {
    setAuthToken(token);
    const ok = await loadDashboard(token);
    if (ok) {
      setView('dashboard');
      return true;
    }
    setAuthToken(null);
    return false;
  };

  const handleRefreshDashboard = async () => {
    if (!authToken) return;
    await loadDashboard(authToken);
  };

  const handleSignOut = async () => {
    setAuthToken(null);
    setDashboard(null);
    try {
      await logOut();
    } catch {
      // Ignore if signed in via credential token
    }
    setView('onboarding');
  };

  if (view === 'onboarding') {
    return (
      <OnboardingScreen
        selectedAssistantId={selectedAssistantId}
        onSelectAssistant={(id) => setSelectedAssistantId(id)}
        onGetStarted={() => {
          setAuthMode('register');
          setView('auth');
        }}
        onOpenSignIn={() => {
          setAuthMode('login');
          setView('auth');
        }}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        selectedAssistantId={selectedAssistantId}
        initialMode={authMode}
        onBack={() => setView('onboarding')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (loadingDashboard && !dashboard) {
    return (
      <div className="min-h-screen aira-canvas flex items-center justify-center p-6">
        <div className="aira-glass rounded-3xl px-8 py-6 text-center space-y-2">
          <p className="text-sm font-semibold text-[#14131B]">Preparing your health space</p>
          <p className="text-xs text-[#6B677C]">Syncing vitals & assistant profile...</p>
        </div>
      </div>
    );
  }

  if (view === 'voice' && authToken && dashboard) {
    const assistant = getAssistantById(dashboard.user.selectedAssistant);
    return (
      <SymptomVoiceScreen
        authToken={authToken}
        assistantName={assistant.name}
        recentChecks={dashboard.symptomChecks}
        onBack={() => setView('dashboard')}
        onCheckSaved={handleRefreshDashboard}
      />
    );
  }

  if (authToken && dashboard) {
    return (
      <DashboardScreen
        data={dashboard}
        authToken={authToken}
        onRefresh={handleRefreshDashboard}
        onOpenVoice={() => setView('voice')}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <AuthScreen
      selectedAssistantId={selectedAssistantId}
      initialMode={authMode}
      onBack={() => setView('onboarding')}
      onAuthenticated={handleAuthenticated}
    />
  );
}
