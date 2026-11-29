import { useCallback, useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Store, Send, Navigation, CheckCircle2 } from 'lucide-react';
import type { UserProfile, WholesalerRequest } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';

type NearbyWholesaler = UserProfile & { distanceKm: number | null };

export default function NearbyWholesalersPage() {
  const { user, voiceLang, updateUser } = useAuth();
  const [wholesalers, setWholesalers] = useState<NearbyWholesaler[]>([]);
  const [sentRequests, setSentRequests] = useState<WholesalerRequest[]>([]);
  const [locStatus, setLocStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [msgMap, setMsgMap] = useState<Record<string, string>>({});
  const [shareLocationOnReq, setShareLocationOnReq] = useState(true);

  const loadWholesalers = useCallback(async (lat?: number, lng?: number) => {
    const q = lat !== undefined && lng !== undefined ? `?lat=${lat}&lng=${lng}` : '';
    const [wRes, rRes] = await Promise.all([
      apiFetch<{ wholesalers: NearbyWholesaler[] }>(`/api/wholesalers/nearby${q}`),
      apiFetch<{ requests: WholesalerRequest[] }>('/api/wholesalers/requests'),
    ]);
    setWholesalers(wRes.wholesalers);
    setSentRequests(rRes.requests);
  }, []);

  useEffect(() => {
    if (user?.latitude && user?.longitude) {
      setCoords({ lat: user.latitude, lng: user.longitude });
      setLocStatus('granted');
      loadWholesalers(user.latitude, user.longitude);
    } else {
      loadWholesalers();
    }
  }, [loadWholesalers, user?.latitude, user?.longitude]);

  if (!user) return null;

  function requestLocationPermission() {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported in this browser.');
      setLocStatus('denied');
      return;
    }
    setLocStatus('requesting');
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setLocStatus('granted');
        try {
          const locRes = await apiFetch<{ user: UserProfile }>('/api/location', {
            method: 'PUT',
            body: JSON.stringify({ latitude: lat, longitude: lng, locationShared: true }),
          });
          updateUser(locRes.user);
        } catch {
          // ignore
        }
        await loadWholesalers(lat, lng);
      },
      (err) => {
        setLocStatus('denied');
        setLocError(err.message || 'Location permission denied. Showing registered wholesalers in your trade.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function sendContactRequest(wholesalerId: string) {
    setSendingId(wholesalerId);
    try {
      await apiFetch('/api/wholesalers/requests', {
        method: 'POST',
        body: JSON.stringify({
          wholesalerId,
          message: msgMap[wholesalerId] || `Bulk stock & rate inquiry from ${user?.businessName}`,
          shareLocation: shareLocationOnReq,
          latitude: coords?.lat,
          longitude: coords?.lng,
          address: user?.address,
        }),
      });
      await loadWholesalers(coords?.lat, coords?.lng);
    } finally {
      setSendingId(null);
    }
  }

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="vf-page-title font-extrabold text-[#292820]">
              Nearby Registered Wholesalers
            </h1>
            <p className="mt-1 text-sm text-[#77736B]">
              Registered wholesalers matching your trade ({user.subCategory}). Allow location to sort by nearest distance &amp; view map pins.
            </p>
          </div>
          <button
            type="button"
            onClick={requestLocationPermission}
            disabled={locStatus === 'requesting'}
            className="inline-flex items-center gap-2 rounded-xl bg-[#294B38] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#203D2D] disabled:opacity-60"
          >
            <Navigation className="h-4 w-4" />
            {locStatus === 'requesting'
              ? 'Requesting Location...'
              : locStatus === 'granted'
                ? 'Location Active (Refresh)'
                : 'Allow Location Permission'}
          </button>
        </div>

        <VoiceCommandBar
          role={user.role}
          language={voiceLang}
          onExecuted={() => loadWholesalers(coords?.lat, coords?.lng)}
        />

        {locStatus !== 'granted' && (
          <div className="vf-card flex flex-col justify-between gap-3 border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-xs text-[#292820]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#294B38]" />
              <div>
                <div className="font-bold">Location permission required for exact distance &amp; nearby map</div>
                <div className="mt-0.5 text-[#77736B]">
                  {locError || 'Click "Allow Location Permission" so we can match nearby registered wholesalers in your trade.'}
                </div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#292820]">
              <input
                type="checkbox"
                checked={shareLocationOnReq}
                onChange={(e) => setShareLocationOnReq(e.target.checked)}
                className="h-4 w-4 accent-[#294B38]"
              />
              Share my shop location when sending requests
            </label>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {wholesalers.map((w) => {
            const existingReq = sentRequests.find((r) => r.wholesalerId === w.id);
            const hasCoords = typeof w.latitude === 'number' && typeof w.longitude === 'number';
            const mapLink = hasCoords
              ? `https://www.google.com/maps/search/?api=1&query=${w.latitude},${w.longitude}`
              : null;
            const staticMapUrl =
              hasCoords && mapsApiKey
                ? `https://maps.googleapis.com/maps/api/staticmap?center=${w.latitude},${w.longitude}&zoom=14&size=600x200&markers=color:green%7C${w.latitude},${w.longitude}&key=${mapsApiKey}`
                : null;

            return (
              <div key={w.id} className="vf-card flex flex-col justify-between space-y-4 p-5">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-[#294B38]" />
                        <h2 className="text-base font-bold text-[#292820]">{w.businessName}</h2>
                      </div>
                      <p className="mt-0.5 text-xs text-[#77736B]">
                        Contact: {w.name} • {w.subCategory}
                      </p>
                    </div>
                    {w.distanceKm !== null && (
                      <span className="rounded-full bg-[#DCE9DD] px-2.5 py-1 text-xs font-bold text-[#294B38]">
                        {w.distanceKm} km away
                      </span>
                    )}
                  </div>

                  {staticMapUrl && (
                    <a href={mapLink || '#'} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-[#DFD4C7]">
                      <img
                        src={staticMapUrl}
                        alt={`${w.businessName} location map`}
                        className="h-32 w-full object-cover"
                      />
                    </a>
                  )}

                  <div className="space-y-1.5 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs text-[#292820]">
                    {w.address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#294B38]" />
                        <span>{w.address}</span>
                      </div>
                    )}
                    {w.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[#294B38]" />
                        <a href={`tel:${w.phone}`} className="font-semibold hover:underline">
                          {w.phone}
                        </a>
                      </div>
                    )}
                    {w.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#294B38]" />
                        <a href={`mailto:${w.email}`} className="hover:underline">
                          {w.email}
                        </a>
                      </div>
                    )}
                    {mapLink && (
                      <div className="pt-1">
                        <a
                          href={mapLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#294B38] hover:underline"
                        >
                          <Navigation className="h-3 w-3" /> Open in Google Maps
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {existingReq ? (
                  <div className="flex items-center justify-between rounded-xl border border-[#DCE9DD] bg-[#DCE9DD]/40 px-3.5 py-2.5 text-xs font-bold text-[#294B38]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Request Sent ({existingReq.status})
                    </span>
                    <span className="text-[11px] font-normal text-[#55524B]">
                      {existingReq.shopkeeperAddress ? 'Location shared' : 'Contact shared'}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={msgMap[w.id] || ''}
                      onChange={(e) => setMsgMap((prev) => ({ ...prev, [w.id]: e.target.value }))}
                      placeholder="Optional note (e.g., Need 50 Maggi & 10kg Atta)"
                      className="flex-1 rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingId === w.id}
                      onClick={() => sendContactRequest(w.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingId === w.id ? 'Sending...' : 'Contact Wholesaler'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
