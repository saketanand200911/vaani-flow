import { useCallback, useEffect, useState } from 'react';
import { Package, Plus, Search, Pencil, Trash2, X, Check } from 'lucide-react';
import type { InventoryItem } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import VoiceCommandBar from '../components/VoiceCommandBar';
import { VoiceInput } from '../components/VoiceInput';
import ProductScanner from '../components/ProductScanner';
import { UI_TEXT } from '../i18n/translations';

interface CatalogHit {
  name: string;
  brand: string;
  category: string;
  packSizeG: string;
  priceInr: number;
}

export default function InventoryPage() {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [name, setName] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('kg');
  const [price, setPrice] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogHit[]>([]);

  // Edit modal state
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editUnit, setEditUnit] = useState('kg');
  const [editSellPrice, setEditSellPrice] = useState('');
  const [editCostPrice, setEditCostPrice] = useState('');
  const [editLowStock, setEditLowStock] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  function openEdit(item: InventoryItem) {
    setEditItem(item);
    setEditName(item.name);
    setEditStock(String(item.stock));
    setEditUnit(item.unit);
    setEditSellPrice(String(item.sellPrice));
    setEditCostPrice(String(item.costPrice));
    setEditLowStock(String(item.lowStockThreshold ?? 10));
  }

  function closeEdit() {
    setEditItem(null);
  }

  async function handleSaveEdit() {
    if (!editItem) return;
    setEditSaving(true);
    try {
      await apiFetch(`/api/inventory/${editItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          stock: Number(editStock),
          unit: editUnit,
          sellPrice: Number(editSellPrice),
          costPrice: Number(editCostPrice),
          lowStockThreshold: Number(editLowStock),
        }),
      });
      closeEdit();
      loadInventory();
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Is item ko delete karna chahte ho?')) return;
    await apiFetch(`/api/inventory/${id}`, { method: 'DELETE' });
    loadInventory();
  }

  async function handleCatalogSearch(q: string) {
    setCatalogQuery(q);
    if (!q.trim()) {
      setCatalogHits([]);
      return;
    }
    const res = await apiFetch<{ items: CatalogHit[] }>(`/api/catalog?q=${encodeURIComponent(q)}`);
    setCatalogHits(res.items.slice(0, 6));
  }

  async function quickAddFromCatalog(hit: CatalogHit) {
    await apiFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        name: hit.name,
        stock: 20,
        unit: 'pcs',
        sellPrice: hit.priceInr,
        costPrice: Math.round(hit.priceInr * 0.85),
      }),
    });
    setCatalogQuery('');
    setCatalogHits([]);
    loadInventory();
  }

  const loadInventory = useCallback(async () => {
    const res = await apiFetch<{ items: InventoryItem[] }>('/api/inventory');
    setInventory(res.items);
  }, []);

  useEffect(() => {
    loadInventory();
    const handler = () => loadInventory();
    window.addEventListener('vaani:data-updated', handler);
    return () => window.removeEventListener('vaani:data-updated', handler);
  }, [loadInventory]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({
        name,
        stock: Number(stock) || 0,
        unit,
        sellPrice: Number(price) || 0,
        costPrice: Math.round((Number(price) || 0) * 0.8),
      }),
    });
    setName('');
    setStock('');
    setPrice('');
    loadInventory();
  }

  if (!user) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="vf-page-title font-extrabold text-[#292820]">{t.inventory}</h1>

        <VoiceCommandBar role={user.role} language={voiceLang} showOrb onExecuted={() => loadInventory()} />

        {/* ── Edit Modal ── */}
        {editItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-[#202820]">Item Edit करें</h2>
                <button onClick={closeEdit} className="text-[#777F77] hover:text-[#202820]">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#777F77]">Item Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#777F77]">Stock (Qty)</label>
                    <input
                      type="number"
                      value={editStock}
                      onChange={(e) => setEditStock(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#777F77]">Unit</label>
                    <select
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                    >
                      <option value="kg">kg</option>
                      <option value="pcs">pcs</option>
                      <option value="gm">gm</option>
                      <option value="packet">packet</option>
                      <option value="litre">litre</option>
                      <option value="box">box</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#777F77]">Sell Price (₹)</label>
                    <input
                      type="number"
                      value={editSellPrice}
                      onChange={(e) => setEditSellPrice(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#777F77]">Cost Price (₹)</label>
                    <input
                      type="number"
                      value={editCostPrice}
                      onChange={(e) => setEditCostPrice(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#777F77]">Low Stock Alert (Qty)</label>
                  <input
                    type="number"
                    value={editLowStock}
                    onChange={(e) => setEditLowStock(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE9DD] bg-white px-3 py-2 text-sm text-[#202820] focus:border-[#668875] focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-5 flex gap-3">
                <button
                  onClick={closeEdit}
                  className="flex-1 rounded-xl border border-[#DCE9DD] py-2 text-sm font-semibold text-[#777F77] hover:bg-[#F4F7F2]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={editSaving}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2 text-sm font-semibold text-white hover:bg-[#203D2D] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {editSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}

        <ProductScanner
          actionLabel="Add Stock"
          onAddItem={async (item) => {
            await apiFetch('/api/inventory', {
              method: 'POST',
              body: JSON.stringify({
                name: item.name,
                stock: 20,
                unit: 'pcs',
                sellPrice: item.priceInr,
                costPrice: Math.round(item.priceInr * 0.85),
              }),
            });
            loadInventory();
          }}
        />

        <div className="vf-card p-4 sm:p-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#292820]">
            <Search className="h-4 w-4 text-[#668875]" /> Quick-Add from Indian Grocery Catalog (4,512 Products)
          </h2>
          <VoiceInput
            type="text"
            placeholder="Speak or search: Hide & Seek, Dark Fantasy, Good Day, Maggi..."
            value={catalogQuery}
            onChange={(e) => handleCatalogSearch(e.target.value)}
            onVoiceValue={(v) => handleCatalogSearch(v)}
          />
          {catalogHits.length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {catalogHits.map((hit, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#292820]">{hit.name}</div>
                    <div className="text-[#77736B]">
                      {hit.brand} • {hit.category} • MRP ₹{hit.priceInr}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickAddFromCatalog(hit)}
                    className="rounded-lg bg-[#294B38] px-2.5 py-1 font-bold text-white hover:bg-[#203D2D]"
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="vf-card p-4 sm:p-5">
          <form onSubmit={handleAdd} className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="sm:col-span-2">
              <VoiceInput
                type="text"
                placeholder="Speak item name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                onVoiceValue={(v) => setName(v)}
              />
            </div>
            <input
              type="number"
              placeholder="Qty"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
            />
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
            >
              <option value="kg">kg</option>
              <option value="pcs">pcs</option>
              <option value="gm">gm</option>
              <option value="packet">packet</option>
            </select>
            <input
              type="number"
              placeholder="Sell Price (₹)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-sm font-semibold text-white hover:bg-[#203D2D]"
            >
              <Plus className="h-4 w-4" /> {t.addItem}
            </button>
          </form>

          <div className="space-y-2.5">
            {inventory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <Package className="h-4 w-4 text-[#294B38]" />
                  <div>
                    <div className="font-bold text-[#292820]">{item.name}</div>
                    <div className="text-xs text-[#77736B]">
                      Sell: ₹{item.sellPrice}/{item.unit}
                      {user.staffType !== 'staff' ? ` • Cost: ₹${item.costPrice}/${item.unit}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      item.stock <= 0
                        ? 'bg-red-100 text-red-700'
                        : item.stock <= item.lowStockThreshold
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-[#DCE9DD] text-[#294B38]'
                    }`}
                  >
                    {item.stock} {item.unit}
                  </span>
                  <button
                    onClick={() => openEdit(item)}
                    title="Edit item"
                    className="rounded-lg p-1.5 text-[#668875] hover:bg-[#DCE9DD] hover:text-[#294B38] transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    title="Delete item"
                    className="rounded-lg p-1.5 text-[#aaa] hover:bg-red-50 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
