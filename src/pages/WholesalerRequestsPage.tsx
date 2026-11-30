import { useCallback, useEffect, useState } from 'react';
import { MapPin, Phone, Mail, CheckCircle2, Navigation, Store, Inbox } from 'lucide-react';
import type { UserProfile, WholesalerRequest } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';

export default function WholesalerRequestsPage() {
  const { user, voiceLang, updateUser } = useAuth();
  const [requests, setRequests] = useState<WholesalerRequest[]>([]);
  const [locBusy, setLocBusy] = useState(false);
  const [locMsg, setLocMsg] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    const res = await apiFetch<{ requests: WholesalerRequest[] }>('/api/wholesalers/requests');
    setRequests(res.requests);
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (
      user &&
      user.role === 'wholesaler' &&
      user.discoverable !== false &&
      (typeof user.latitude !== 'number' || typeof user.longitude !== 'number') &&
      navigator.geolocation
    ) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const locRes = await apiFetch<{ user: UserProfile }>('/api/location', {
              method: 'PUT',
              body: JSON.stringify({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                locationShared: true,
              }),
            });
            updateUser(locRes.user);
            setLocMsg('Location automatically shared! Shopkeepers within 5 km can now find you.');
          } catch {
            // Silent fallback: user can still click Reveal Shop Location manually
          }
        },
        () => {
          // Permission denied or unavailable; manual button remains available
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, [user?.id, user?.role, user?.discoverable, user?.latitude, user?.longitude, updateUser]);

  if (!user) return null;

  function revealWholesalerLocation() {
    if (!navigator.geolocation) {
      setLocMsg('Geolocation is not supported by your browser.');
      return;
    }
    setLocBusy(true);
    setLocMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const locRes = await apiFetch<{ user: UserProfile }>('/api/location', {
            method: 'PUT',
            body: JSON.stringify({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              locationShared: true,
            }),
          });
          updateUser(locRes.user);
          setLocMsg('Shop location revealed! Nearby shopkeepers in your trade can now see your wholesale store.');
        } finally {
          setLocBusy(false);
        }
      },
      (err) => {
        setLocBusy(false);
        setLocMsg(err.message || 'Location permission denied.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function updateStatus(id: string, status: 'accepted' | 'completed') {
    await apiFetch(`/api/wholesalers/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadRequests();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="vf-page-title font-extrabold text-[#292820]">
              Shopkeeper Requests &amp; Store Location
            </h1>
            <p className="mt-1 text-sm text-[#77736B]">
              Reveal your wholesale hub location for nearby shopkeepers and respond to incoming bulk stock inquiries.
            </p>
          </div>
          <button
            type="button"
            disabled={locBusy}
            onClick={revealWholesalerLocation}
            className="inline-flex items-center gap-2 rounded-xl bg-[#294B38] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#203D2D] disabled:opacity-60"
          >
            <Navigation className="h-4 w-4" />
            {locBusy
              ? 'Updating Location...'
              : user.locationShared
                ? 'Location Revealed (Update)'
                : 'Allow & Reveal Shop Location'}
          </button>
        </div>

        <VoiceCommandBar role={user.role} language={voiceLang} onExecuted={loadRequests} />

        <div className="vf-card flex flex-col justify-between gap-3 bg-[#F5F1EA] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs text-[#292820]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#294B38]" />
            <div>
              <div className="font-bold">
                Visibility Status: {user.discoverable !== false ? 'Visible to Nearby Shopkeepers' : 'Hidden from Shopkeepers'}
              </div>
              <div className="mt-0.5 text-[#77736B]">
                {locMsg || user.address || 'Allow location permission so registered shopkeepers in your trade can find your wholesale shop.'}
              </div>
            </div>
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#B7A394] bg-white px-3.5 py-2 text-xs font-bold text-[#292820]">
            <input
              type="checkbox"
              checked={user.discoverable !== false}
              onChange={async (e) => {
                const res = await apiFetch<{ user: UserProfile }>('/api/location', {
                  method: 'PUT',
                  body: JSON.stringify({ discoverable: e.target.checked }),
                });
                updateUser(res.user);
              }}
              className="h-4 w-4 accent-[#294B38]"
            />
            Allow shopkeepers to see &amp; contact me
          </label>
        </div>

        <div className="vf-card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#292820]">
            <Inbox className="h-5 w-5 text-[#294B38]" /> Incoming Shopkeeper Requests ({requests.length})
          </h2>
          {requests.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DFD4C7] bg-[#F5F1EA] p-6 text-center text-sm text-[#77736B]">
              No shopkeeper requests yet. Once nearby shopkeepers contact you from Nearby Wholesalers, their shop details and shared location appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => {
                const hasMap = typeof r.shopkeeperLat === 'number' && typeof r.shopkeeperLng === 'number';
                const mapUrl = hasMap
                  ? `https://www.google.com/maps/search/?api=1&query=${r.shopkeeperLat},${r.shopkeeperLng}`
                  : null;
                return (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DFD4C7] bg-[#F5F1EA] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Store className="h-4 w-4 text-[#294B38]" />
                        <span className="text-sm font-bold text-[#292820]">{r.shopkeeperBusiness}</span>
                        <span className="rounded-full bg-[#DCE9DD] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                          {r.status}
                        </span>
                      </div>
                      <div className="text-[#55524B]">
                        Owner: <span className="font-semibold">{r.shopkeeperName}</span> • {r.shopkeeperCategory}
                      </div>
                      <div className="rounded-lg bg-white px-3 py-2 text-[#292820] border border-[#DFD4C7]">
                        &ldquo;{r.message}&rdquo;
                      </div>
                      <div className="flex flex-wrap items-center gap-4 pt-1 text-[#294B38]">
                        {r.shopkeeperPhone && (
                          <a href={`tel:${r.shopkeeperPhone}`} className="inline-flex items-center gap-1 font-semibold hover:underline">
                            <Phone className="h-3.5 w-3.5" /> {r.shopkeeperPhone}
                          </a>
                        )}
                        {r.shopkeeperEmail && (
                          <a href={`mailto:${r.shopkeeperEmail}`} className="inline-flex items-center gap-1 hover:underline">
                            <Mail className="h-3.5 w-3.5" /> {r.shopkeeperEmail}
                          </a>
                        )}
                        {mapUrl && (
                          <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold hover:underline">
                            <MapPin className="h-3.5 w-3.5" /> View Shop Location
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, 'accepted')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                        </button>
                      )}
                      {r.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, 'completed')}
                          className="rounded-xl border border-[#B7A394] bg-white px-3.5 py-2 text-xs font-bold text-[#292820] hover:bg-[#EAE0D4]"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
