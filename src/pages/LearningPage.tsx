import { useCallback, useEffect, useState } from 'react';
import type { StaffSop } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import StaffLearningPanel from '../components/StaffLearningPanel';
import { UI_TEXT } from '../i18n/translations';

export default function LearningPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [sops, setSops] = useState<StaffSop[]>([]);

  const loadSops = useCallback(async () => {
    const res = await apiFetch<{ sops: StaffSop[] }>('/api/sops');
    setSops(res.sops);
  }, []);

  useEffect(() => {
    loadSops();
  }, [loadSops]);

  if (!user) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="vf-page-title font-extrabold text-[#202820]">{t.learning}</h1>
        <StaffLearningPanel language={voiceLang} sops={sops} onRefresh={loadSops} />
      </div>
    </AppShell>
  );
}
