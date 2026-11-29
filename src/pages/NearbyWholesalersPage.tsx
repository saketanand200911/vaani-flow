import { useCallback, useEffect, useState } from 'react';
import {
  MapPin,
  Phone,
  Mail,
  Store,
  Send,
  Navigation,
  CheckCircle2,
  Lock,
  Inbox,
} from 'lucide-react';
import type { UserProfile, WholesalerRequest } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';

type NearbyPartner = UserProfile & { distanceKm: number | null; contactApproved?: boolean };

export default function NearbyWholesalersPage() {
  const { user, voiceLang, updateUser } = useAuth();
  const [filterType, setFilterType] = useState<'wholesalers' | 'shopkeepers' | 'incoming'>('wholesalers');
  const [partners, setPartners] = useState<NearbyPartner[]>([]);
  const [sentRequests, setSentRequests] = useState<WholesalerRequest[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<WholesalerRequest[]>([]);
  const [locStatus, setLocStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [msgMap, setMsgMap] = useState<Record<string, string>>({});
  const [reqError, setReqError] = useState<string | null>(null);
  const [shareLocationOnReq, setShareLocationOnReq] = useState(true);

  const loadData = useCallback(
    async (lat?: number, lng?: number, type: 'wholesalers' | 'shopkeepers' = filterType === 'shopkeepers' ? 'shopkeepers' : 'wholesalers') => {
      const qParts = [`type=${type}`];
      if (lat !== undefined && lng !== undefined) {
        qParts.push(`lat=${lat}`, `lng=${lng}`);
      }
      const [wRes, rRes] = await Promise.all([
        apiFetch<{ wholesalers: NearbyPartner[] }>(`/api/wholesalers/nearby?${qParts.join('&')}`),
        apiFetch<{ requests: WholesalerRequest[]; incoming?: WholesalerRequest[]; sent?: WholesalerRequest[] }>(
          '/api/wholesalers/requests',
        ),
      ]);
      setPartners(wRes.wholesalers);
      setSentRequests(rRes.sent || rRes.requests || []);
      setIncomingRequests(rRes.incoming || []);
    },
    [filterType],
  );

  useEffect(() => {
    const activeType = filterType === 'shopkeepers' ? 'shopkeepers' : 'wholesalers';
    if (user?.latitude && user?.longitude) {
      setCoords({ lat: user.latitude, lng: user.longitude });
      setLocStatus('granted');
      loadData(user.latitude, user.longitude, activeType);
    } else {
      loadData(undefined, undefined, activeType);
    }
  }, [loadData, filterType, user?.latitude, user?.longitude]);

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
        await loadData(lat, lng, filterType === 'shopkeepers' ? 'shopkeepers' : 'wholesalers');
      },
      (err) => {
        setLocStatus('denied');
        setLocError(err.message || 'Location permission denied. Showing registered partners.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function sendContactRequest(partnerId: string, isShopkeeper: boolean) {
    const reason = (msgMap[partnerId] || '').trim();
    if (isShopkeeper && !reason) {
      setReqError('Please speak or type your reason (e.g. "Urgent: 2 carton Maggi needed") before requesting contact.');
      return;
    }
    setReqError(null);
    setSendingId(partnerId);
    try {
      await apiFetch('/api/wholesalers/requests', {
        method: 'POST',
        body: JSON.stringify({
          wholesalerId: partnerId,
          message: reason || `Bulk stock & rate inquiry from ${user?.businessName}`,
          shareLocation: shareLocationOnReq,
          latitude: coords?.lat,
          longitude: coords?.lng,
          address: user?.address,
        }),
      });
      await loadData(coords?.lat, coords?.lng, filterType === 'shopkeepers' ? 'shopkeepers' : 'wholesalers');
    } catch (err) {
      setReqError((err as Error).message);
    } finally {
      setSendingId(null);
    }
  }

  async function updateIncomingStatus(id: string, status: 'accepted' | 'completed') {
    await apiFetch(`/api/wholesalers/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData(coords?.lat, coords?.lng);
  }

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="vf-page-title font-extrabold text-[#292820]">
              Nearby Wholesalers &amp; 3 km Shop Network
            </h1>
            <p className="mt-1 text-sm text-[#77736B]">
              Find registered wholesalers in your trade ({user.subCategory}) or nearby shopkeepers within 3 km for urgent supply shortages.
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
          onExecuted={() => loadData(coords?.lat, coords?.lng)}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterType('wholesalers')}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
              filterType === 'wholesalers'
                ? 'border-[#294B38] bg-[#294B38] text-white'
                : 'border-[#DFD4C7] bg-white text-[#292820] hover:bg-[#F5F1EA]'
            }`}
          >
            Wholesalers (5 km Radius)
          </button>
          <button
            type="button"
            onClick={() => setFilterType('shopkeepers')}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
              filterType === 'shopkeepers'
                ? 'border-[#294B38] bg-[#294B38] text-white'
                : 'border-[#DFD4C7] bg-white text-[#292820] hover:bg-[#F5F1EA]'
            }`}
          >
            Other Shopkeepers (3 km Radius)
          </button>
          <button
            type="button"
            onClick={() => setFilterType('incoming')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition ${
              filterType === 'incoming'
                ? 'border-[#294B38] bg-[#294B38] text-white'
                : 'border-[#DFD4C7] bg-white text-[#292820] hover:bg-[#F5F1EA]'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" /> Incoming Requests ({incomingRequests.length})
          </button>
        </div>

        {locStatus !== 'granted' && (
          <div className="vf-card flex flex-col justify-between gap-3 border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-xs text-[#292820]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#294B38]" />
              <div>
                <div className="font-bold">Location permission required for exact 3 km radius &amp; map</div>
                <div className="mt-0.5 text-[#77736B]">
                  {locError || 'Click "Allow Location Permission" to filter shops within 3 km and see distances.'}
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

        {reqError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
            {reqError}
          </p>
        )}

        {filterType === 'incoming' ? (
          <div className="vf-card p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-[#292820]">
              Incoming Supply &amp; Contact Requests ({incomingRequests.length})
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#DFD4C7] bg-[#F5F1EA] p-6 text-center text-sm text-[#77736B]">
                No incoming requests from nearby shopkeepers yet.
              </p>
            ) : (
              <div className="space-y-3">
                {incomingRequests.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#DFD4C7] bg-[#F5F1EA] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#292820]">{r.shopkeeperBusiness}</span>
                        <span className="rounded-full bg-[#DCE9DD] px-2 py-0.5 text-[10px] font-bold uppercase text-[#294B38]">
                          {r.status}
                        </span>
                      </div>
                      <div className="text-[#55524B]">
                        {r.shopkeeperName} • {r.shopkeeperCategory}
                      </div>
                      <div className="rounded-lg border border-[#DFD4C7] bg-white px-3 py-1.5 text-[#292820]">
                        Reason: &ldquo;{r.message}&rdquo;
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => updateIncomingStatus(r.id, 'accepted')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Allow &amp; Reveal Contact
                        </button>
                      )}
                      {r.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => updateIncomingStatus(r.id, 'completed')}
                          className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-xs font-bold text-[#292820] hover:bg-[#EAE0D4]"
                        >
                          Mark Done
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {partners.map((p) => {
              const existingReq = sentRequests.find((r) => r.wholesalerId === p.id);
              const isShopkeeper = filterType === 'shopkeepers';
              const canViewContact = !isShopkeeper || p.contactApproved;
              const hasCoords = canViewContact && typeof p.latitude === 'number' && typeof p.longitude === 'number';
              const mapLink = hasCoords
                ? `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`
                : null;
              const staticMapUrl =
                hasCoords && mapsApiKey
                  ? `https://maps.googleapis.com/maps/api/staticmap?center=${p.latitude},${p.longitude}&zoom=14&size=600x200&markers=color:green%7C${p.latitude},${p.longitude}&key=${mapsApiKey}`
                  : null;

              return (
                <div key={p.id} className="vf-card flex flex-col justify-between space-y-4 p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-[#294B38]" />
                          <h2 className="text-base font-bold text-[#292820]">{p.businessName}</h2>
                        </div>
                        <p className="mt-0.5 text-xs text-[#77736B]">
                          {p.name} • {p.subCategory}
                        </p>
                      </div>
                      {p.distanceKm !== null && (
                        <span className="rounded-full bg-[#DCE9DD] px-2.5 py-1 text-xs font-bold text-[#294B38]">
                          {p.distanceKm} km away
                        </span>
                      )}
                    </div>

                    {staticMapUrl && (
                      <a
                        href={mapLink || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-xl border border-[#DFD4C7]"
                      >
                        <img
                          src={staticMapUrl}
                          alt={`${p.businessName} location map`}
                          className="h-32 w-full object-cover"
                        />
                      </a>
                    )}

                    {canViewContact ? (
                      <div className="space-y-1.5 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs text-[#292820]">
                        {p.address && (
                          <div className="flex items-start gap-2">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#294B38]" />
                            <span>{p.address}</span>
                          </div>
                        )}
                        {p.phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 text-[#294B38]" />
                            <a href={`tel:${p.phone}`} className="font-semibold hover:underline">
                              {p.phone}
                            </a>
                          </div>
                        )}
                        {p.email && (
                          <div className="flex items-center gap-2">
                            <Mail className="h-3.5 w-3.5 text-[#294B38]" />
                            <a href={`mailto:${p.email}`} className="hover:underline">
                              {p.email}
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
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs text-[#55524B]">
                        <Lock className="h-4 w-4 shrink-0 text-[#294B38]" />
                        <span>
                          Contact &amp; exact location stay private until this shopkeeper accepts your supply request.
                        </span>
                      </div>
                    )}
                  </div>

                  {existingReq ? (
                    <div className="flex items-center justify-between rounded-xl border border-[#DCE9DD] bg-[#DCE9DD]/40 px-3.5 py-2.5 text-xs font-bold text-[#294B38]">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        {existingReq.status === 'accepted'
                          ? 'Approved — Contact Details Unlocked'
                          : `Request Sent (${existingReq.status})`}
                      </span>
                      <span className="text-[11px] font-normal text-[#55524B]">
                        &ldquo;{existingReq.message}&rdquo;
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <VoiceInput
                        type="text"
                        value={msgMap[p.id] || ''}
                        onChange={(e) => setMsgMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        onVoiceValue={(v) => setMsgMap((prev) => ({ ...prev, [p.id]: v }))}
                        placeholder={
                          isShopkeeper
                            ? 'Speak or type reason (e.g., Urgent: 2 carton Maggi chahiye)'
                            : 'Optional note (e.g., Need 50 Maggi & 10kg Atta)'
                        }
                        className="py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={sendingId === p.id}
                        onClick={() => sendContactRequest(p.id, isShopkeeper)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {sendingId === p.id
                          ? 'Sending...'
                          : isShopkeeper
                            ? 'Send Supply Request'
                            : 'Contact Wholesaler'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
