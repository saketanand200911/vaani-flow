import { useState } from 'react';
import { Camera, Loader2, Plus } from 'lucide-react';
import { apiFetch } from '../api/client';

export interface ScannedItem {
  detectedLabel: string;
  confidence: number;
  name: string;
  brand?: string;
  priceInr: number;
  gstPercent?: number;
  gstAmount?: number;
  category: string;
}

interface Props {
  actionLabel: string;
  onAddItem: (item: ScannedItem) => Promise<void> | void;
}

export default function ProductScanner({ actionLabel, onAddItem }: Props) {
  const [scanning, setScanning] = useState(false);
  const [engine, setEngine] = useState<string | null>(null);
  const [results, setResults] = useState<ScannedItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setError(null);
    setResults([]);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ engine: string; items: ScannedItem[] }>('/api/vision/detect', {
          method: 'POST',
          body: JSON.stringify({ imageBase64: reader.result }),
        });
        setEngine(res.engine);
        setResults(res.items);
        if (res.items.length === 0) {
          setError('No product detected clearly. Try a closer photo.');
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="vf-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#202820]">
            <Camera className="h-4 w-4 text-[#294B38]" /> Scan Product Photo (YOLOv8 + Vision AI)
          </h3>
          <p className="text-xs text-[#777F77]">
            Upload or snap a grocery item photo to auto-detect name &amp; MRP price.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]">
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {scanning ? 'Scanning...' : 'Scan Photo'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {error && <p className="mt-3 text-xs text-amber-800">{error}</p>}

      {results.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase text-[#777F77]">
            Detected via {engine}
          </div>
          {results.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-xl border border-[#DCE9DD] bg-[#F4F7F2] px-3 py-2 text-xs"
            >
              <div>
                <div className="font-bold text-[#202820]">{item.name}</div>
                <div className="text-[#777F77]">
                  {item.brand ? `${item.brand} • ` : ''}
                  {item.category} • ₹{item.priceInr} + {item.gstPercent ?? 12}% GST (₹
                  {item.gstAmount ?? Math.round(item.priceInr * 0.12 * 100) / 100})
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddItem(item)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#294B38] px-3 py-1.5 font-bold text-white hover:bg-[#203D2D]"
              >
                <Plus className="h-3.5 w-3.5" /> {actionLabel}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
