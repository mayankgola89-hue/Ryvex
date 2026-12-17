import React, { useState } from 'react';
import { X, Trash2, Tag, ArrowRight } from 'lucide-react';
import type { CartItem, Coupon, GarmentSize } from '../types/store';
import { validateCouponCode } from '../services/firestoreService';
import { formatInr } from '../utils/audio';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  onClose: () => void;
  onUpdateQty: (productId: string, size: GarmentSize, color: string, delta: number) => void;
  onUpdateSize: (productId: string, oldSize: GarmentSize, color: string, newSize: GarmentSize) => void;
  onRemoveItem: (productId: string, size: GarmentSize, color: string) => void;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onCheckout: () => void;
}

const ALL_SIZES: GarmentSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  appliedCoupon,
  onClose,
  onUpdateQty,
  onUpdateSize,
  onRemoveItem,
  onApplyCoupon,
  onCheckout,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponStatus, setCouponStatus] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.priceInr * item.quantity, 0);
  const discount =
    appliedCoupon && subtotal >= appliedCoupon.minOrderInr
      ? Math.min(
          Math.round((subtotal * appliedCoupon.discountPercent) / 100),
          appliedCoupon.maxDiscountInr,
        )
      : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = items.length === 0 ? 0 : afterDiscount >= 7999 ? 0 : 249;
  const finalTotal = afterDiscount + shipping;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    setCouponStatus(null);
    const coupon = await validateCouponCode(couponInput);
    setCheckingCoupon(false);
    if (!coupon) {
      setCouponStatus('Invalid or expired promo code.');
      return;
    }
    if (subtotal < coupon.minOrderInr) {
      setCouponStatus(`Minimum order of ${formatInr(coupon.minOrderInr)} required for ${coupon.code}.`);
      return;
    }
    onApplyCoupon(coupon);
    setCouponStatus(`${coupon.code} applied (${coupon.discountPercent}% off).`);
  };

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="w-full max-w-md h-full bg-[#0C0C0E] border-l border-white/15 flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl text-[#F4F0E8] font-semibold tracking-wide">
              Shopping Bag
            </h2>
            <p className="text-xs text-[#777777] mt-0.5">
              {items.reduce((s, i) => s + i.quantity, 0)} selected pieces
            </p>
          </div>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="p-2 text-[#B9B9B9] hover:text-[#F4F0E8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Line Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="font-display text-2xl text-[#F4F0E8]">Your bag is empty</p>
              <p className="mt-2 text-xs text-[#777777] max-w-xs">
                Explore the 3D Showroom or New Arrivals to curate your silhouette.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}_${item.size}_${item.color}`}
                className="flex gap-4 pb-5 border-b border-white/10"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-24 aspect-[4/3] object-cover bg-[#171717] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-[#F4F0E8] truncate">{item.name}</h3>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => onRemoveItem(item.productId, item.size, item.color)}
                      className="text-[#777777] hover:text-[#F4F0E8]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-[11px] text-[#777777] mt-0.5">{item.color}</div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Size"
                        value={item.size}
                        onChange={(e) =>
                          onUpdateSize(
                            item.productId,
                            item.size,
                            item.color,
                            e.target.value as GarmentSize,
                          )
                        }
                        className="bg-[#171717] border border-white/15 px-2 py-1 text-[11px] font-mono-spec text-[#F4F0E8]"
                      >
                        {ALL_SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center border border-white/15 bg-[#171717]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.size, item.color, -1)}
                          className="px-2 py-0.5 text-xs text-[#F4F0E8]"
                        >
                          −
                        </button>
                        <span className="px-2 text-xs font-mono-spec text-[#F4F0E8]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.size, item.color, 1)}
                          className="px-2 py-0.5 text-xs text-[#F4F0E8]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <span className="font-mono-spec text-sm text-[#F4F0E8]">
                      {formatInr(item.priceInr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Coupon & Totals Footer */}
        {items.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-[#101012] space-y-4">
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Promo code (e.g. RYVEX15)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 pl-9 pr-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#666] uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={checkingCoupon}
                className="px-4 py-2 border border-white/20 text-xs uppercase tracking-wider text-[#F4F0E8] hover:bg-[#F4F0E8] hover:text-[#080808] transition-colors"
              >
                {checkingCoupon ? '...' : 'Apply'}
              </button>
            </form>
            {couponStatus && <p className="text-[11px] text-[#B9B9B9]">{couponStatus}</p>}
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#B9B9B9]">
                <span>Active Code: {appliedCoupon.code}</span>
                <button
                  type="button"
                  onClick={() => onApplyCoupon(null)}
                  className="underline hover:text-[#F4F0E8]"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-2 pt-2 text-xs">
              <div className="flex justify-between text-[#B9B9B9]">
                <span>Subtotal</span>
                <span className="font-mono-spec">{formatInr(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#F4F0E8]">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono-spec">−{formatInr(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#B9B9B9]">
                <span>Express Shipping</span>
                <span className="font-mono-spec">
                  {shipping === 0 ? 'Complimentary' : formatInr(shipping)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#F4F0E8] pt-2 border-t border-white/10">
                <span>Total</span>
                <span className="font-mono-spec">{formatInr(finalTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 px-5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white transition-colors inline-flex items-center justify-center gap-2"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
