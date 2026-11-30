import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SupportedLanguage, UserProfile, UserRole } from '../../shared/types';
import { apiFetch, getToken, setToken } from '../api/client';
import type { UiLang } from '../i18n/translations';

export type QuickVoiceLang = SupportedLanguage;

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  uiLang: UiLang;
  setUiLang: (lang: UiLang) => void;
  voiceLang: SupportedLanguage;
  setVoiceLang: (lang: SupportedLanguage) => void;
  voiceName: string;
  setVoiceName: (name: string) => void;
  micStatus: 'unknown' | 'granted' | 'denied';
  requestMicAccess: () => Promise<boolean>;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    businessName?: string;
    staffType?: 'owner' | 'staff';
    upiId?: string;
  }) => Promise<UserProfile>;
  googleLogin: (credential: string, isAccessToken?: boolean) => Promise<UserProfile>;
  demoLogin: (role: UserRole) => Promise<UserProfile>;
  sendPhoneOtp: (phone: string) => Promise<{ otpToken: string; phone: string; delivery: string; devOtp?: string }>;
  verifyPhoneOtp: (payload: {
    phone: string;
    code: string;
    otpToken: string;
    name?: string;
    businessName?: string;
    staffType?: 'owner' | 'staff';
    upiId?: string;
  }) => Promise<UserProfile>;
  updateUser: (user: UserProfile) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [uiLang, setUiLang] = useState<UiLang>('en');
  const [voiceLang, setVoiceLang] = useState<SupportedLanguage>('Hinglish');
  const [voiceName, setVoiceNameState] = useState<string>(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem('vf_voice_name') || 'auto' : 'auto',
  );
  const setVoiceName = (name: string) => {
    setVoiceNameState(name);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('vf_voice_name', name);
    }
  };
  const [micStatus, setMicStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((res) => {
          if (res.state === 'granted') setMicStatus('granted');
          else if (res.state === 'denied') setMicStatus('denied');
        })
        .catch(() => {});
    }

    const tryIpAutoLogin = () =>
      apiFetch<{ authenticated: boolean; token?: string; user?: UserProfile }>('/api/auth/auto-login')
        .then((res) => {
          if (res.authenticated && res.token && res.user) {
            setToken(res.token);
            setUser(res.user);
            setVoiceLang(res.user.language || 'Hinglish');
          }
        })
        .catch(() => {});

    const token = getToken();
    if (!token) {
      tryIpAutoLogin().finally(() => setLoading(false));
      return;
    }
    apiFetch<{ user: UserProfile }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setVoiceLang(res.user.language || 'Hinglish');
      })
      .catch(async () => {
        setToken(null);
        await tryIpAutoLogin();
      })
      .finally(() => setLoading(false));
  }, []);

  async function requestMicAccess(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('denied');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus('granted');
      return true;
    } catch {
      setMicStatus('denied');
      return false;
    }
  }

  async function login(identifier: string, password: string) {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    businessName?: string;
    staffType?: 'owner' | 'staff';
    upiId?: string;
  }) {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function googleLogin(credential: string, isAccessToken = false) {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(isAccessToken ? { accessToken: credential } : { credential }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function demoLogin(role: UserRole) {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function sendPhoneOtp(phone: string) {
    return apiFetch<{ otpToken: string; phone: string; delivery: string; devOtp?: string }>(
      '/api/auth/otp/send',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
    );
  }

  async function verifyPhoneOtp(payload: {
    phone: string;
    code: string;
    otpToken: string;
    name?: string;
    businessName?: string;
    staffType?: 'owner' | 'staff';
    upiId?: string;
  }) {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        uiLang,
        setUiLang,
        voiceLang,
        setVoiceLang,
        voiceName,
        setVoiceName,
        micStatus,
        requestMicAccess,
        login,
        register,
        googleLogin,
        demoLogin,
        sendPhoneOtp,
        verifyPhoneOtp,
        updateUser: setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
