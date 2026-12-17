import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Edit3, RefreshCw, Database } from 'lucide-react';
import {
  adminDeleteCoupon,
  adminDeleteProduct,
  adminFetchAllOrders,
  adminFetchContactMessages,
  adminFetchCoupons,
  adminFetchUsers,
  adminSeedCatalog,
  adminUpdateOrderStatus,
  adminUpdateSiteConfig,
  adminUpsertCollection,
  adminUpsertCoupon,
  adminUpsertProduct,
} from '../services/firestoreService';
import type {
  CategorySlug,
  ContactMessageRecord,
  Coupon,
  EditorialCollection,
  GarmentModelType,
  GarmentSize,
  OrderRecord,
  OrderStatus,
  Product,
  SiteConfig,
  UserProfile,
} from '../types/store';
import { IMG_OBSIDIAN_HOODIE } from '../data/seedCatalog';
import { formatInr } from '../utils/audio';

interface AdminDashboardModalProps {
  open: boolean;
  isAdmin: boolean;
  products: Product[];
  collections: EditorialCollection[];
  siteConfig: SiteConfig;
  onClose: () => void;
  onRefreshCatalog: () => Promise<void>;
}

type AdminTab = 'analytics' | 'products' | 'orders' | 'coupons' | 'customers' | 'banners';

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  open,
  isAdmin,
  products,
  collections,
  siteConfig,
  onClose,
  onRefreshCatalog,
}) => {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategory, setPCategory] = useState<CategorySlug>('HOODIES');
  const [pPrice, setPPrice] = useState(7999);
  const [pComparePrice, setPComparePrice] = useState(9999);
  const [pStock, setPStock] = useState(20);
  const [pModelType, setPModelType] = useState<GarmentModelType>('hoodie');
  const [pColorHex, setPColorHex] = useState('#151517');
  const [pImageUrl, setPImageUrl] = useState(IMG_OBSIDIAN_HOODIE);
  const [pIsNew, setPIsNew] = useState(true);
  const [pIsBest, setPIsBest] = useState(false);

  // Coupon Form State
  const [cCode, setCCode] = useState('');
  const [cPct, setCPct] = useState(15);
  const [cMax, setCMax] = useState(3000);
  const [cMin, setCMin] = useState(4000);

  // Site Config & Collection Form State
  const [cfgForm, setCfgForm] = useState<SiteConfig>(siteConfig);
  const [editingCol, setEditingCol] = useState<EditorialCollection | null>(null);

  useEffect(() => {
    setCfgForm(siteConfig);
  }, [siteConfig]);

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      const [ords, cps, usrs, msgs] = await Promise.all([
        adminFetchAllOrders().catch(() => []),
        adminFetchCoupons().catch(() => []),
        adminFetchUsers().catch(() => []),
        adminFetchContactMessages().catch(() => []),
      ]);
      setOrders(ords);
      setCoupons(cps);
      setCustomers(usrs);
      setMessages(msgs);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && isAdmin) {
      void loadAdminData();
    }
  }, [open, isAdmin]);

  if (!open) return null;

  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-[85] bg-black/90 flex items-center justify-center p-6">
        <div className="bg-[#0D0D0F] border border-white/15 p-8 max-w-md text-center space-y-4">
          <h2 className="font-display text-3xl text-[#F4F0E8]">Access Restricted</h2>
          <p className="text-xs text-[#B9B9B9]">
            Administrative permissions are verified server-side and via Firestore security rules.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const totalRevenue = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((s, o) => s + o.totalInr, 0);
  const lowStockCount = products.filter((p) => p.stock <= 15).length;

  const handleSeedDatabase = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await adminSeedCatalog();
      await onRefreshCatalog();
      await loadAdminData();
      setStatusMsg('Catalog, collections, coupons, and site banners synced to Firestore.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Seed failed.');
    } finally {
      setBusy(false);
    }
  };

  const resetProductForm = () => {
    setEditingId(null);
    setPName('');
    setPSubtitle('');
    setPDesc('');
    setPCategory('HOODIES');
    setPPrice(7999);
    setPComparePrice(9999);
    setPStock(20);
    setPModelType('hoodie');
    setPColorHex('#151517');
    setPImageUrl(IMG_OBSIDIAN_HOODIE);
    setPIsNew(true);
    setPIsBest(false);
  };

  const handleEditProduct = (p: Product) => {
    setEditingId(p.id);
    setPName(p.name);
    setPSubtitle(p.subtitle);
    setPDesc(p.description);
    setPCategory(p.category);
    setPPrice(p.priceInr);
    setPComparePrice(p.compareAtPriceInr || p.priceInr);
    setPStock(p.stock);
    setPModelType(p.modelType);
    setPColorHex(p.primaryColorHex);
    setPImageUrl(p.images[0] || IMG_OBSIDIAN_HOODIE);
    setPIsNew(p.isNewArrival);
    setPIsBest(p.isBestseller);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    const slug = pName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = editingId || `${slug || 'item'}-${Date.now().toString().slice(-4)}`;
    try {
      await adminUpsertProduct(
        {
          id,
          slug: slug || id,
          name: pName.trim(),
          subtitle: pSubtitle.trim() || 'RYVEX Atelier Piece',
          description: pDesc.trim() || 'Precision luxury streetwear crafted in heavyweight textile.',
          category: pCategory,
          priceInr: Number(pPrice),
          compareAtPriceInr: Number(pComparePrice),
          stock: Math.max(0, Math.round(Number(pStock))),
          sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as GarmentSize[],
          colors: ['Obsidian Black', 'Bone Cream'],
          images: [pImageUrl.trim() || IMG_OBSIDIAN_HOODIE],
          modelType: pModelType,
          primaryColorHex: pColorHex,
          isNewArrival: pIsNew,
          isBestseller: pIsBest,
          ratingAvg: 4.9,
          reviewCount: 1,
        },
        !editingId,
      );
      await onRefreshCatalog();
      resetProductForm();
      setStatusMsg(`Product "${pName}" saved to Firestore.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setBusy(false);
    }
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      setStatusMsg('Please choose an image under 400KB or paste an image path/URL.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim()) return;
    setBusy(true);
    try {
      await adminUpsertCoupon(
        {
          code: cCode.trim().toUpperCase(),
          discountPercent: Number(cPct),
          maxDiscountInr: Number(cMax),
          minOrderInr: Number(cMin),
          active: true,
        },
        true,
      );
      setCCode('');
      await loadAdminData();
      setStatusMsg('Coupon created.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to create coupon.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] bg-black/90 backdrop-blur-sm overflow-y-auto p-4 sm:p-6">
      <div className="max-w-7xl mx-auto bg-[#0C0C0E] border border-white/15 min-h-[85vh] flex flex-col">
        {/* Top Bar */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-[#F4F0E8]">RYVEX Command Console</h2>
            <p className="text-xs text-[#777777] mt-0.5">
              Role-Verified Administration · Live Firestore Control
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedDatabase}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#F4F0E8]/35 text-xs uppercase tracking-wider text-[#F4F0E8] hover:bg-[#F4F0E8] hover:text-[#080808] transition-colors"
            >
              <Database className="w-3.5 h-3.5" />
              Sync Seed Catalog to DB
            </button>
            <button
              type="button"
              onClick={loadAdminData}
              className="p-2 border border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8]"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 border border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-3 border-b border-white/10 flex flex-wrap items-center gap-2 bg-[#111113]">
          {(
            [
              ['analytics', 'Sales Analytics'],
              ['products', `Products (${products.length})`],
              ['orders', `Orders (${orders.length})`],
              ['coupons', `Coupons (${coupons.length})`],
              ['customers', `Customers (${customers.length})`],
              ['banners', 'Banners & Collections'],
            ] as [AdminTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 text-xs uppercase tracking-wider whitespace-nowrap ${
                tab === key
                  ? 'bg-[#F4F0E8] text-[#080808] font-semibold'
                  : 'text-[#B9B9B9] hover:text-[#F4F0E8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="mx-6 mt-4 px-4 py-2.5 bg-[#171717] border border-white/15 text-xs text-[#F4F0E8]">
            {statusMsg}
          </div>
        )}

        {/* Content */}
        <div className="p-6 flex-1 space-y-6">
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-5 bg-[#141416] border border-white/10">
                  <div className="text-xs uppercase tracking-wider text-[#777777]">
                    Gross Revenue
                  </div>
                  <div className="font-mono-spec text-2xl text-[#F4F0E8] mt-2">
                    {formatInr(totalRevenue)}
                  </div>
                </div>
                <div className="p-5 bg-[#141416] border border-white/10">
                  <div className="text-xs uppercase tracking-wider text-[#777777]">
                    Total Orders
                  </div>
                  <div className="font-mono-spec text-2xl text-[#F4F0E8] mt-2">
                    {orders.length}
                  </div>
                </div>
                <div className="p-5 bg-[#141416] border border-white/10">
                  <div className="text-xs uppercase tracking-wider text-[#777777]">
                    Active Catalog SKUs
                  </div>
                  <div className="font-mono-spec text-2xl text-[#F4F0E8] mt-2">
                    {products.length}
                  </div>
                </div>
                <div className="p-5 bg-[#141416] border border-white/10">
                  <div className="text-xs uppercase tracking-wider text-[#777777]">
                    Low Stock Alerts (&le;15)
                  </div>
                  <div className="font-mono-spec text-2xl text-[#F4F0E8] mt-2">
                    {lowStockCount}
                  </div>
                </div>
              </div>

              <div className="p-5 bg-[#141416] border border-white/10">
                <h3 className="text-xs uppercase tracking-widest text-[#B9B9B9] mb-4">
                  Category Inventory Breakdown
                </h3>
                <div className="space-y-3">
                  {(['HOODIES', 'OVERSIZED', 'STREETWEAR', 'MEN', 'WOMEN', 'UNISEX'] as CategorySlug[]).map(
                    (cat) => {
                      const catItems = products.filter((p) => p.category === cat);
                      const units = catItems.reduce((s, p) => s + p.stock, 0);
                      return (
                        <div key={cat} className="flex items-center gap-4 text-xs">
                          <span className="w-28 text-[#B9B9B9]">{cat}</span>
                          <div className="flex-1 h-2 bg-[#080808] overflow-hidden">
                            <div
                              className="h-full bg-[#F4F0E8]"
                              style={{ width: `${Math.min(100, units * 2)}%` }}
                            />
                          </div>
                          <span className="font-mono-spec w-24 text-right text-[#F4F0E8]">
                            {units} units
                          </span>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveProduct}
                className="lg:col-span-5 p-5 bg-[#141416] border border-white/10 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs uppercase tracking-widest text-[#F4F0E8] font-semibold">
                    {editingId ? 'Edit Product' : 'Add New Product'}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-[#777777] hover:text-[#F4F0E8]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  placeholder="Product Name"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <input
                  type="text"
                  required
                  placeholder="Subtitle"
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Product description"
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase text-[#777777] mb-1">
                      Category
                    </label>
                    <select
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value as CategorySlug)}
                      className="w-full bg-[#080808] border border-white/15 px-2.5 py-2 text-xs text-[#F4F0E8]"
                    >
                      {['MEN', 'WOMEN', 'UNISEX', 'STREETWEAR', 'OVERSIZED', 'HOODIES'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-[#777777] mb-1">
                      3D Model
                    </label>
                    <select
                      value={pModelType}
                      onChange={(e) => setPModelType(e.target.value as GarmentModelType)}
                      className="w-full bg-[#080808] border border-white/15 px-2.5 py-2 text-xs text-[#F4F0E8]"
                    >
                      <option value="hoodie">3D Hoodie</option>
                      <option value="tee">3D Boxy Tee</option>
                      <option value="bomber">3D Bomber</option>
                      <option value="trousers">3D Trousers</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase text-[#777777] mb-1">
                      Price (INR)
                    </label>
                    <input
                      type="number"
                      required
                      min={100}
                      value={pPrice}
                      onChange={(e) => setPPrice(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2.5 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-[#777777] mb-1">
                      MRP (INR)
                    </label>
                    <input
                      type="number"
                      min={100}
                      value={pComparePrice}
                      onChange={(e) => setPComparePrice(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2.5 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-[#777777] mb-1">
                      Stock
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pStock}
                      onChange={(e) => setPStock(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2.5 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-[#777777] mb-1">
                    Product Image URL or Upload
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={pImageUrl}
                      onChange={(e) => setPImageUrl(e.target.value)}
                      className="flex-1 bg-[#080808] border border-white/15 px-2.5 py-2 text-xs text-[#F4F0E8]"
                    />
                    <label className="px-3 py-2 border border-white/15 text-xs text-[#B9B9B9] hover:text-[#F4F0E8] cursor-pointer">
                      Upload
                      <input type="file" accept="image/*" onChange={handleImageFileSelect} className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-6 text-xs text-[#B9B9B9]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pIsNew}
                      onChange={(e) => setPIsNew(e.target.checked)}
                    />
                    New Arrival
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pIsBest}
                      onChange={(e) => setPIsBest(e.target.checked)}
                    />
                    Bestseller
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white inline-flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {editingId ? 'Update Product' : 'Create Product'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3 max-h-[60vh] overflow-y-auto">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 bg-[#141416] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-16 aspect-[4/3] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F0E8] truncate">{p.name}</div>
                        <div className="text-xs font-mono-spec text-[#B9B9B9] mt-0.5">
                          {p.category} · {formatInr(p.priceInr)} · Stock: {p.stock}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditProduct(p)}
                        className="p-2 border border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteProduct(p.id);
                          await onRefreshCatalog();
                          setStatusMsg(`Deleted ${p.name}`);
                        }}
                        className="p-2 border border-white/15 text-[#B9B9B9] hover:text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3 max-h-[62vh] overflow-y-auto">
              {orders.length === 0 ? (
                <p className="text-sm text-[#777777] py-10 text-center">No orders found in Firestore yet.</p>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 bg-[#141416] border border-white/10 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-mono-spec text-[#F4F0E8]">
                        {ord.orderNumber} · {formatInr(ord.totalInr)}
                      </div>
                      <div className="text-xs text-[#B9B9B9]">
                        {ord.customerName} ({ord.customerPhone}) — {ord.shippingAddress}, {ord.pinCode}
                      </div>
                      <div className="text-[11px] text-[#777777]">
                        {ord.itemsSummary.join(' | ')} · {ord.paymentMethod} ({ord.paymentStatus})
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={ord.status}
                        onChange={async (e) => {
                          const nextStatus = e.target.value as OrderStatus;
                          await adminUpdateOrderStatus(ord.id, nextStatus, ord.trackingCode);
                          await loadAdminData();
                          setStatusMsg(`Order ${ord.orderNumber} updated to ${nextStatus}`);
                        }}
                        className="bg-[#080808] border border-white/15 px-3 py-1.5 text-xs text-[#F4F0E8]"
                      >
                        {['PLACED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveCoupon}
                className="lg:col-span-4 p-5 bg-[#141416] border border-white/10 space-y-3"
              >
                <h3 className="text-xs uppercase tracking-widest text-[#F4F0E8] font-semibold">
                  Create Promo Coupon
                </h3>
                <input
                  type="text"
                  required
                  placeholder="CODE (e.g. RYVEX25)"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value.toUpperCase())}
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8] uppercase"
                />
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-[#777777] block mb-1">% Off</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={cPct}
                      onChange={(e) => setCPct(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#777777] block mb-1">Max INR</label>
                    <input
                      type="number"
                      min={0}
                      value={cMax}
                      onChange={(e) => setCMax(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#777777] block mb-1">Min Order</label>
                    <input
                      type="number"
                      min={0}
                      value={cMin}
                      onChange={(e) => setCMin(Number(e.target.value))}
                      className="w-full bg-[#080808] border border-white/15 px-2 py-2 text-xs font-mono-spec text-[#F4F0E8]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest"
                >
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-8 space-y-3">
                {coupons.map((cp) => (
                  <div
                    key={cp.code}
                    className="p-4 bg-[#141416] border border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono-spec text-sm text-[#F4F0E8] font-semibold">
                        {cp.code}
                      </div>
                      <div className="text-xs text-[#777777]">
                        {cp.discountPercent}% off · Cap {formatInr(cp.maxDiscountInr)} · Min order{' '}
                        {formatInr(cp.minOrderInr)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpsertCoupon({ ...cp, active: !cp.active }, false);
                          await loadAdminData();
                        }}
                        className="px-3 py-1.5 border border-white/15 text-xs text-[#F4F0E8]"
                      >
                        {cp.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteCoupon(cp.code);
                          await loadAdminData();
                        }}
                        className="p-2 border border-white/15 text-[#B9B9B9] hover:text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs uppercase tracking-widest text-[#B9B9B9]">
                  Registered Customers ({customers.length})
                </h3>
                {customers.map((c) => (
                  <div key={c.uid} className="p-4 bg-[#141416] border border-white/10 text-xs">
                    <div className="text-[#F4F0E8] font-medium">{c.displayName || 'Client'}</div>
                    <div className="text-[#777777] mt-0.5">{c.email}</div>
                    {c.city && <div className="text-[#B9B9B9] mt-1">{c.city} · {c.pinCode}</div>}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-xs uppercase tracking-widest text-[#B9B9B9]">
                  Client Inquiries ({messages.length})
                </h3>
                {messages.map((m) => (
                  <div key={m.id} className="p-4 bg-[#141416] border border-white/10 text-xs space-y-1">
                    <div className="text-[#F4F0E8] font-medium">{m.subject}</div>
                    <div className="text-[#777777]">{m.name} · {m.email}</div>
                    <p className="text-[#B9B9B9] pt-1">{m.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'banners' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminUpdateSiteConfig(cfgForm);
                  await onRefreshCatalog();
                  setStatusMsg('Homepage banners and campaign updated.');
                }}
                className="lg:col-span-6 p-5 bg-[#141416] border border-white/10 space-y-3"
              >
                <h3 className="text-xs uppercase tracking-widest text-[#F4F0E8] font-semibold">
                  Homepage Banners &amp; Campaign
                </h3>
                <input
                  type="text"
                  value={cfgForm.announcementText || ''}
                  onChange={(e) => setCfgForm({ ...cfgForm, announcementText: e.target.value })}
                  placeholder="Top announcement text"
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <input
                  type="text"
                  value={cfgForm.heroTitle}
                  onChange={(e) => setCfgForm({ ...cfgForm, heroTitle: e.target.value })}
                  placeholder="Hero Headline"
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <input
                  type="text"
                  value={cfgForm.heroSubtitle}
                  onChange={(e) => setCfgForm({ ...cfgForm, heroSubtitle: e.target.value })}
                  placeholder="Hero Subheading"
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <input
                  type="text"
                  value={cfgForm.campaignHeadline}
                  onChange={(e) => setCfgForm({ ...cfgForm, campaignHeadline: e.target.value })}
                  placeholder="Brand Story Headline"
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <textarea
                  rows={2}
                  value={cfgForm.campaignSubcopy}
                  onChange={(e) => setCfgForm({ ...cfgForm, campaignSubcopy: e.target.value })}
                  className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest"
                >
                  Save Site Banners
                </button>
              </form>

              <div className="lg:col-span-6 space-y-3">
                <h3 className="text-xs uppercase tracking-widest text-[#B9B9B9]">
                  Featured Collections
                </h3>
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="p-3 bg-[#141416] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#F4F0E8]">{col.title}</div>
                      <div className="text-[11px] text-[#777777]">{col.caption}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingCol(col)}
                      className="px-3 py-1.5 border border-white/15 text-xs text-[#B9B9B9] hover:text-[#F4F0E8]"
                    >
                      Edit
                    </button>
                  </div>
                ))}

                {editingCol && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await adminUpsertCollection(editingCol, false);
                      await onRefreshCatalog();
                      setEditingCol(null);
                      setStatusMsg('Collection updated.');
                    }}
                    className="p-4 bg-[#171717] border border-[#F4F0E8]/30 space-y-2.5"
                  >
                    <div className="text-xs font-semibold text-[#F4F0E8]">
                      Editing {editingCol.title}
                    </div>
                    <input
                      type="text"
                      value={editingCol.caption}
                      onChange={(e) => setEditingCol({ ...editingCol, caption: e.target.value })}
                      className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase"
                    >
                      Save Collection
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
