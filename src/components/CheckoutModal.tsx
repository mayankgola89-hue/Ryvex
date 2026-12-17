import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, CreditCard, Truck, AlertCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { createOrderRecord } from '../services/firestoreService';
import type { CartItem, Coupon, UserProfile } from '../types/store';
import { formatInr } from '../utils/audio';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  profile: UserProfile | null;
  onClose: () => void;
  onRequireSignIn: () => void;
  onOrderSuccess: (orderNumber: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  items,
  appliedCoupon,
  user,
  profile,
  onClose,
  onRequireSignIn,
  onOrderSuccess,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [razorpayReady, setRazorpayReady] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    totalInr: number;
    method: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setConfirmedOrder(null);
    setName(profile?.displayName || user?.displayName || '');
    setEmail(profile?.email || user?.email || '');
    setPhone(profile?.phone || '');
    setAddress(profile?.addressLine || '');
    setPinCode(profile?.pinCode || '');

    fetch('/api/razorpay/config')
      .then((r) => (r.ok ? r.json() : { configured: false }))
      .then((d: { configured?: boolean }) => setRazorpayReady(Boolean(d.configured)))
      .catch(() => setRazorpayReady(false));
  }, [open, profile, user]);

  if (!open) return null;

  const subtotal = items.reduce((s, i) => s + i.priceInr * i.quantity, 0);
  const discount =
    appliedCoupon && subtotal >= appliedCoupon.minOrderInr
      ? Math.min(
          Math.round((subtotal * appliedCoupon.discountPercent) / 100),
          appliedCoupon.maxDiscountInr,
        )
      : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount >= 7999 ? 0 : 249;
  const totalInr = afterDiscount + shipping;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onRequireSignIn();
      return;
    }

    if (items.length === 0) {
      setErrorMsg('Your shopping bag is empty.');
      return;
    }

    const orderNumber = `RYV-${Date.now().toString().slice(-6)}`;
    const itemsSummary = items.map(
      (i) => `${i.name} (${i.size}, ${i.color}) x${i.quantity}`,
    );

    if (paymentMethod === 'COD') {
      setSubmitting(true);
      try {
        await createOrderRecord({
          orderNumber,
          userId: user.uid,
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          shippingAddress: address.trim(),
          pinCode: pinCode.trim(),
          itemsCount: items.reduce((s, i) => s + i.quantity, 0),
          itemsSummary,
          subtotalInr: subtotal,
          discountInr: discount,
          shippingInr: shipping,
          totalInr,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
          paymentMethod: 'COD',
          paymentStatus: 'COD_DUE',
          status: 'PLACED',
        });
        setConfirmedOrder({ orderNumber, totalInr, method: 'Cash on Delivery' });
        onOrderSuccess(orderNumber);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to place COD order.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Razorpay Online Payment Flow with Backend Verification
    setSubmitting(true);
    try {
      const orderResp = await authFetch('/api/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({ amountInr: totalInr, receipt: orderNumber }),
      });
      const orderJson = (await orderResp.json()) as {
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        message?: string;
        error?: string;
      };

      if (!orderResp.ok || !orderJson.orderId || !orderJson.keyId) {
        setErrorMsg(
          orderJson.message ||
            'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server. Add them in Settings -> Secrets or select Cash on Delivery.',
        );
        setSubmitting(false);
        return;
      }

      if (!window.Razorpay) {
        setErrorMsg('Razorpay SDK failed to load. Please disable content blockers or use Cash on Delivery.');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderJson.keyId,
        amount: orderJson.amount,
        currency: orderJson.currency || 'INR',
        name: 'RYVEX',
        description: `Order ${orderNumber}`,
        order_id: orderJson.orderId,
        prefill: {
          name: name.trim(),
          email: email.trim(),
          contact: phone.trim(),
        },
        theme: { color: '#080808' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyResp = await authFetch('/api/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify(response),
            });
            const verifyJson = (await verifyResp.json()) as {
              verified?: boolean;
              razorpayOrderId?: string;
              razorpayPaymentId?: string;
              error?: string;
            };
            if (!verifyResp.ok || !verifyJson.verified) {
              setErrorMsg(verifyJson.error || 'Payment signature verification failed.');
              setSubmitting(false);
              return;
            }

            await createOrderRecord({
              orderNumber,
              userId: user.uid,
              customerName: name.trim(),
              customerEmail: email.trim(),
              customerPhone: phone.trim(),
              shippingAddress: address.trim(),
              pinCode: pinCode.trim(),
              itemsCount: items.reduce((s, i) => s + i.quantity, 0),
              itemsSummary,
              subtotalInr: subtotal,
              discountInr: discount,
              shippingInr: shipping,
              totalInr,
              ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
              paymentMethod: 'RAZORPAY',
              paymentStatus: 'VERIFIED',
              razorpayOrderId: verifyJson.razorpayOrderId,
              razorpayPaymentId: verifyJson.razorpayPaymentId,
              status: 'PLACED',
            });

            setConfirmedOrder({ orderNumber, totalInr, method: 'Razorpay Verified' });
            onOrderSuccess(orderNumber);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Order recording failed after payment.');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setErrorMsg('Payment window closed before completion.');
          },
        },
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment initialization failed.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm overflow-y-auto flex items-center justify-center p-4">
      <div className="relative w-full max-w-4xl bg-[#0D0D0F] border border-white/15 p-6 sm:p-10">
        <button
          type="button"
          aria-label="Close checkout"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-[#B9B9B9] hover:text-[#F4F0E8]"
        >
          <X className="w-5 h-5" />
        </button>

        {confirmedOrder ? (
          <div className="py-10 text-center max-w-md mx-auto space-y-5">
            <CheckCircle2 className="w-12 h-12 text-[#F4F0E8] mx-auto" />
            <h2 className="font-display text-4xl text-[#F4F0E8]">Order Confirmed</h2>
            <p className="text-sm text-[#B9B9B9]">
              Order <span className="font-mono-spec text-[#F4F0E8]">{confirmedOrder.orderNumber}</span> has been registered with our Mumbai atelier for dispatch.
            </p>
            <div className="p-4 bg-[#141416] border border-white/10 text-xs space-y-2 text-left">
              <div className="flex justify-between text-[#B9B9B9]">
                <span>Payment Method</span>
                <span className="text-[#F4F0E8]">{confirmedOrder.method}</span>
              </div>
              <div className="flex justify-between text-[#B9B9B9]">
                <span>Total Amount</span>
                <span className="font-mono-spec text-[#F4F0E8]">
                  {formatInr(confirmedOrder.totalInr)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white"
            >
              Return to Storefront
            </button>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="font-display text-3xl text-[#F4F0E8]">Checkout</h2>
                <p className="text-xs text-[#777777] mt-1">
                  Encrypted dispatch &amp; verified Razorpay / COD settlement
                </p>
              </div>

              {!user && (
                <div className="p-4 bg-[#171717] border border-white/15 flex items-center justify-between gap-4">
                  <span className="text-xs text-[#B9B9B9]">
                    Sign in with Google to bind this order to your RYVEX account &amp; tracking history.
                  </span>
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-4 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#B9B9B9] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#B9B9B9] mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={8}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 00000"
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#B9B9B9] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@domain.com"
                  className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-[#B9B9B9] mb-1.5">
                    Shipping Address
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Apartment, Street, Locality, City"
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm text-[#F4F0E8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#B9B9B9] mb-1.5">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={10}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="400001"
                    className="w-full bg-[#171717] border border-white/15 px-3.5 py-2.5 text-sm font-mono-spec text-[#F4F0E8]"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div className="pt-2 space-y-2.5">
                <span className="block text-[11px] uppercase tracking-wider text-[#B9B9B9]">
                  Payment Method
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('RAZORPAY')}
                    className={`p-3.5 border text-left transition-colors ${
                      paymentMethod === 'RAZORPAY'
                        ? 'border-[#F4F0E8] bg-[#F4F0E8]/10'
                        : 'border-white/15 bg-[#141416]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F0E8]">
                      <CreditCard className="w-4 h-4" />
                      Razorpay (UPI / Cards / Netbanking)
                    </div>
                    <p className="text-[11px] text-[#777777] mt-1">
                      {razorpayReady === false
                        ? 'Requires RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'
                        : 'Cryptographic HMAC server verification'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`p-3.5 border text-left transition-colors ${
                      paymentMethod === 'COD'
                        ? 'border-[#F4F0E8] bg-[#F4F0E8]/10'
                        : 'border-white/15 bg-[#141416]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F0E8]">
                      <Truck className="w-4 h-4" />
                      Cash on Delivery (COD)
                    </div>
                    <p className="text-[11px] text-[#777777] mt-1">
                      Pay {formatInr(totalInr)} on courier arrival
                    </p>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3.5 bg-red-950/50 border border-red-400/30 flex items-start gap-2.5 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Right: Order Summary */}
            <div className="lg:col-span-5 bg-[#141416] border border-white/10 p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-xs uppercase tracking-[0.2em] text-[#B9B9B9] mb-4">
                  Order Summary
                </h3>
                <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}_${item.size}_${item.color}`}
                      className="flex items-center justify-between text-xs gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[#F4F0E8] truncate">{item.name}</div>
                        <div className="text-[11px] text-[#777777]">
                          {item.size} · {item.color} · Qty {item.quantity}
                        </div>
                      </div>
                      <span className="font-mono-spec text-[#F4F0E8] shrink-0">
                        {formatInr(item.priceInr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-white/10 text-xs">
                <div className="flex justify-between text-[#B9B9B9]">
                  <span>Subtotal</span>
                  <span className="font-mono-spec">{formatInr(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#F4F0E8]">
                    <span>Discount</span>
                    <span className="font-mono-spec">−{formatInr(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#B9B9B9]">
                  <span>Shipping</span>
                  <span className="font-mono-spec">
                    {shipping === 0 ? 'Complimentary' : formatInr(shipping)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#F4F0E8] pt-3 border-t border-white/10">
                  <span>Payable Total</span>
                  <span className="font-mono-spec">{formatInr(totalInr)}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 w-full py-3.5 px-5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? 'Processing...'
                    : paymentMethod === 'RAZORPAY'
                    ? `Pay ${formatInr(totalInr)} via Razorpay`
                    : `Confirm COD Order · ${formatInr(totalInr)}`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
