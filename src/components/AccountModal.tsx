import React, { useEffect, useState } from 'react';
import { X, LogOut, Package, Heart, User as UserIcon, Shield } from 'lucide-react';
import { fetchUserOrders, updateUserProfile } from '../services/firestoreService';
import type { OrderRecord, Product, UserProfile } from '../types/store';
import { formatInr } from '../utils/audio';

interface AccountModalProps {
  open: boolean;
  initialTab?: 'profile' | 'orders' | 'wishlist';
  user: { uid: string; email: string | null; displayName: string | null } | null;
  isAdmin: boolean;
  profile: UserProfile | null;
  products: Product[];
  wishlistIds: string[];
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onProfileUpdated: (next: UserProfile) => void;
  onSelectProduct: (p: Product) => void;
  onToggleWishlist: (id: string) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  initialTab = 'profile',
  user,
  isAdmin,
  profile,
  products,
  wishlistIds,
  onClose,
  onSignIn,
  onSignOut,
  onOpenAdmin,
  onProfileUpdated,
  onSelectProduct,
  onToggleWishlist,
}) => {
  const [tab, setTab] = useState<'profile' | 'orders' | 'wishlist'>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open || !user) return;
    setDisplayName(profile?.displayName || user.displayName || '');
    setPhone(profile?.phone || '');
    setAddressLine(profile?.addressLine || '');
    setCity(profile?.city || '');
    setPinCode(profile?.pinCode || '');
    setSaveMsg(null);

    setLoadingOrders(true);
    fetchUserOrders(user.uid)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [open, user, profile]);

  if (!open) return null;

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const patch = {
        displayName: displayName.trim(),
        phone: phone.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        pinCode: pinCode.trim(),
      };
      await updateUserProfile(user.uid, patch);
      onProfileUpdated({ ...profile, ...patch });
      setSaveMsg('Profile saved.');
    } catch {
      setSaveMsg('Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-sm overflow-y-auto flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#0D0D0F] border border-white/15 p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close account modal"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-[#B9B9B9] hover:text-[#F4F0E8]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 pr-10">
          <div>
            <h2 className="font-display text-3xl text-[#F4F0E8]">
              {user ? profile?.displayName || user.displayName || 'RYVEX Member' : 'RYVEX Identity'}
            </h2>
            <p className="text-xs text-[#777777] mt-1">
              {user ? user.email : 'Sign in to manage orders, shipping address, and saved pieces'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider"
              >
                <Shield className="w-3.5 h-3.5" />
                Open Admin Console
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-white/15 text-xs uppercase tracking-wider text-[#B9B9B9] hover:text-[#F4F0E8]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider hover:bg-white"
              >
                Sign In with Google
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'profile' ? 'bg-[#F4F0E8] text-[#080808] font-semibold' : 'text-[#B9B9B9]'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'orders' ? 'bg-[#F4F0E8] text-[#080808] font-semibold' : 'text-[#B9B9B9]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Orders &amp; Tracking ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('wishlist')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-wider ${
              tab === 'wishlist' ? 'bg-[#F4F0E8] text-[#080808] font-semibold' : 'text-[#B9B9B9]'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            Wishlist ({wishlistProducts.length})
          </button>
        </div>

        {/* Tab Body */}
        {tab === 'profile' && (
          <div>
            {!user ? (
              <div className="py-10 text-center space-y-4">
                <p className="text-sm text-[#B9B9B9]">
                  Authenticate with your Google account to save your shipping address and track orders.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-6 py-3 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest"
                >
                  Continue with Google
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#777777] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#777777] mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 00000"
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-[#777777] mb-1">
                    Shipping Street Address
                  </label>
                  <input
                    type="text"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#777777] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#777777] mb-1">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm font-mono-spec text-[#F4F0E8]"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between pt-2">
                  <span className="text-xs text-[#B9B9B9]">{saveMsg}</span>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
            {!user ? (
              <p className="text-sm text-[#777777] py-8 text-center">
                Sign in to view your order tracking history.
              </p>
            ) : loadingOrders ? (
              <p className="text-sm text-[#777777] py-8 text-center">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="text-sm text-[#777777] py-8 text-center">
                You have not placed any orders yet.
              </p>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="p-4 bg-[#141416] border border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-spec text-sm text-[#F4F0E8] font-semibold">
                        {ord.orderNumber}
                      </span>
                      <span className="ml-3 text-xs text-[#777777]">
                        {ord.paymentMethod} · {ord.paymentStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs uppercase tracking-wider text-[#F4F0E8]">
                        {ord.status}
                      </span>
                      <span className="font-mono-spec text-sm text-[#F4F0E8]">
                        {formatInr(ord.totalInr)}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-[#B9B9B9]">{ord.itemsSummary.join(' · ')}</div>
                  {ord.trackingCode && (
                    <div className="text-[11px] font-mono-spec text-[#777777]">
                      AWB / Tracking: {ord.trackingCode}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[55vh] overflow-y-auto">
            {wishlistProducts.length === 0 ? (
              <p className="col-span-full text-sm text-[#777777] py-8 text-center">
                Your wishlist is empty. Tap the heart icon on any piece to save it here.
              </p>
            ) : (
              wishlistProducts.map((item) => (
                <div key={item.id} className="bg-[#141416] border border-white/10 p-3 flex flex-col gap-3">
                  <img
                    src={item.images[0]}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover cursor-pointer"
                    onClick={() => {
                      onClose();
                      onSelectProduct(item);
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-[#F4F0E8]">{item.name}</div>
                      <div className="text-xs font-mono-spec text-[#B9B9B9] mt-1">
                        {formatInr(item.priceInr)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(item.id)}
                      className="text-[11px] text-[#777777] hover:text-[#F4F0E8]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
