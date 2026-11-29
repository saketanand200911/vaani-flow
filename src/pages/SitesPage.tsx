import { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import type { SiteMaterial } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { UI_TEXT } from '../i18n/translations';

export default function SitesPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [materials, setMaterials] = useState<SiteMaterial[]>([]);

  const loadMaterials = useCallback(async () => {
    const res = await apiFetch<{ materials: SiteMaterial[] }>('/api/sites/materials');
    setMaterials(res.materials);
  }, []);

  useEffect(() => {
    loadMaterials();
    const handler = () => loadMaterials();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadMaterials]);

  async function cycleStatus(item: SiteMaterial) {
    const next =
      item.status === 'needed' ? 'to_order' : item.status === 'to_order' ? 'done' : 'needed';
    await apiFetch(`/api/sites/materials/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    loadMaterials();
  }

  if (!user) return null;
  const uniqueSites = Array.from(new Set(materials.map((m) => m.siteName)));

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="vf-page-title flex items-center gap-2 font-extrabold text-[#292820]">
          <ClipboardList className="h-6 w-6 text-[#294B38]" /> {t.sites}
        </h1>

        <VoiceCommandBar role={user.role} language={voiceLang} showOrb onExecuted={() => loadMaterials()} />

        <div className="grid gap-4 md:grid-cols-2">
          {uniqueSites.map((site) => (
            <div key={site} className="vf-card p-4 sm:p-5">
              <h2 className="mb-3 font-bold text-[#292820]">{site}</h2>
              <div className="space-y-2">
                {materials
                  .filter((m) => m.siteName === site)
                  .map((mat) => (
                    <div
                      key={mat.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#292820]">{mat.itemName}</span>
                        <span className="ml-1.5 text-[#77736B]">
                          ({mat.qty} {mat.unit})
                        </span>
                        {mat.dueDate && <span className="ml-2 font-semibold text-[#668875]">{mat.dueDate}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => cycleStatus(mat)}
                        className={`min-h-[38px] shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase ${
                          mat.status === 'done'
                            ? 'bg-[#DCE9DD] text-[#294B38]'
                            : mat.status === 'to_order'
                              ? 'bg-amber-100 text-amber-800'
                              : 'border border-[#B7A394] bg-white text-[#294B38]'
                        }`}
                      >
                        {mat.status.replace('_', ' ')}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
