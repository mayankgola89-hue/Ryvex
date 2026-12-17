import React, { useEffect, useState } from 'react';
import { X, Heart, ShoppingBag, Zap, Star, Box, Image as ImageIcon } from 'lucide-react';
import type { GarmentSize, Product, ProductReview } from '../types/store';
import { SEED_REVIEWS } from '../data/seedCatalog';
import { fetchProductReviews, submitProductReview } from '../services/firestoreService';
import { ProductViewer3D } from '../three/ProductViewer3D';
import { formatInr, soundEngine } from '../utils/audio';

interface ProductDetailModalProps {
  product: Product | null;
  relatedProducts: Product[];
  isWishlisted: boolean;
  user: { uid: string; displayName: string | null; email: string | null } | null;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, size: GarmentSize, color: string, qty: number) => void;
  onBuyNow: (product: Product, size: GarmentSize, color: string, qty: number) => void;
  onRequireSignIn: () => void;
}

const COLOR_NAME_TO_HEX: Record<string, string> = {
  'Obsidian Black': '#151517',
  'Basalt Charcoal': '#2C2D30',
  'Charcoal Slate': '#222225',
  'Bone Cream': '#EAE4D8',
  'Liquid Silver': '#8E9196',
  'Silver Ash': '#A8ACB3',
};

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  relatedProducts,
  isWishlisted,
  user,
  onClose,
  onSelectProduct,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onRequireSignIn,
}) => {
  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<GarmentSize>('M');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMessage, setRevMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setActiveImageIdx(0);
    setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M');
    setSelectedColor(product.colors[0] || 'Obsidian Black');
    setQuantity(1);
    setViewMode('photo');
    setRevMessage(null);

    const fallback = SEED_REVIEWS[product.id] || [];
    fetchProductReviews(product.id)
      .then((rows) => setReviews(rows.length > 0 ? rows : fallback))
      .catch(() => setReviews(fallback));
  }, [product]);

  if (!product) return null;

  const activeHex = COLOR_NAME_TO_HEX[selectedColor] || product.primaryColorHex;
  const discountPct =
    product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr
      ? Math.round(((product.compareAtPriceInr - product.priceInr) / product.compareAtPriceInr) * 100)
      : 0;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!revTitle.trim() || !revComment.trim()) return;
    setRevSubmitting(true);
    setRevMessage(null);
    try {
      await submitProductReview(product.id, {
        userId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'RYVEX Client',
        rating: revRating,
        title: revTitle.trim(),
        comment: revComment.trim(),
      });
      setReviews((prev) => [
        {
          id: `local_${Date.now()}`,
          productId: product.id,
          userId: user.uid,
          authorName: user.displayName || 'RYVEX Client',
          rating: revRating,
          title: revTitle.trim(),
          comment: revComment.trim(),
        },
        ...prev,
      ]);
      setRevTitle('');
      setRevComment('');
      setRevMessage('Review published.');
    } catch {
      setRevMessage('Unable to publish review right now. Ensure your account is signed in and verified.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm overflow-y-auto flex items-start justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl bg-[#0D0D0F] border border-white/15 my-auto overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close product details"
          onClick={onClose}
          className="absolute top-4 right-4 z-30 w-10 h-10 bg-[#171717] border border-white/15 flex items-center justify-center text-[#F4F0E8] hover:border-[#F4F0E8] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Media & 3D Viewer */}
          <div className="lg:col-span-7 bg-[#121214] p-5 sm:p-8 flex flex-col gap-4 border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-wider border transition-colors ${
                    viewMode === 'photo'
                      ? 'bg-[#F4F0E8] text-[#080808] border-[#F4F0E8] font-semibold'
                      : 'text-[#B9B9B9] border-white/15 hover:text-[#F4F0E8]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Editorial Photos
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-wider border transition-colors ${
                    viewMode === '3d'
                      ? 'bg-[#F4F0E8] text-[#080808] border-[#F4F0E8] font-semibold'
                      : 'text-[#B9B9B9] border-white/15 hover:text-[#F4F0E8]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  Interactive 3D View
                </button>
              </div>
              <span className="text-[11px] font-mono-spec text-[#777777] uppercase">
                {product.category}
              </span>
            </div>

            <div className="relative aspect-[4/3] w-full bg-[#171717] overflow-hidden border border-white/10">
              {viewMode === '3d' ? (
                <ProductViewer3D
                  modelType={product.modelType}
                  colorHex={activeHex}
                  fallbackImage={product.images[0] || ''}
                  productName={product.name}
                />
              ) : (
                <img
                  src={product.images[activeImageIdx] || product.images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {viewMode === 'photo' && product.images.length > 1 && (
              <div className="flex items-center gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`w-20 aspect-[4/3] overflow-hidden border transition-all ${
                      activeImageIdx === i ? 'border-[#F4F0E8]' : 'border-white/10 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} view ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs text-[#777777] uppercase tracking-widest">
                {product.subtitle}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl text-[#F4F0E8] font-semibold mt-2 leading-tight">
                {product.name}
              </h2>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono-spec text-2xl font-medium text-[#F4F0E8]">
                  {formatInr(product.priceInr)}
                </span>
                {product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
                  <>
                    <span className="font-mono-spec text-sm text-[#777777] line-through">
                      {formatInr(product.compareAtPriceInr)}
                    </span>
                    <span className="text-xs font-mono-spec text-[#B9B9B9]">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>

              <p className="mt-4 text-sm text-[#B9B9B9] leading-relaxed">
                {product.description}
              </p>

              {/* Color Selection */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#777777]">
                  <span>Colorway</span>
                  <span className="text-[#F4F0E8]">{selectedColor}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`px-3.5 py-2 text-xs border transition-colors ${
                        selectedColor === c
                          ? 'border-[#F4F0E8] bg-[#F4F0E8]/10 text-[#F4F0E8]'
                          : 'border-white/15 text-[#B9B9B9] hover:border-white/40'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Selection (XS to XXL) */}
              <div className="mt-6">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#777777]">
                  <span>Select Size</span>
                  <span className="font-mono-spec text-[#B9B9B9]">
                    {product.stock > 0 ? `${product.stock} Units Available` : 'Out of Stock'}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-6 gap-2">
                  {(['XS', 'S', 'M', 'L', 'XL', 'XXL'] as GarmentSize[]).map((sz) => {
                    const available = product.sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedSize(sz)}
                        className={`py-2.5 text-xs font-mono-spec border transition-colors ${
                          !available
                            ? 'border-white/5 text-[#444] cursor-not-allowed line-through'
                            : selectedSize === sz
                            ? 'bg-[#F4F0E8] text-[#080808] border-[#F4F0E8] font-semibold'
                            : 'border-white/15 text-[#F4F0E8] hover:border-[#F4F0E8]/50'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & Purchase Actions */}
              <div className="mt-7 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-white/15 bg-[#171717]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3.5 py-3 text-sm text-[#F4F0E8] hover:bg-white/5"
                    >
                      −
                    </button>
                    <span className="px-4 text-sm font-mono-spec text-[#F4F0E8]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      className="px-3.5 py-3 text-sm text-[#F4F0E8] hover:bg-white/5"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={() => {
                      soundEngine.playClick();
                      onAddToCart(product, selectedSize, selectedColor, quantity);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest hover:bg-white transition-colors disabled:opacity-40"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add to Bag
                  </button>

                  <button
                    type="button"
                    aria-label="Toggle wishlist"
                    onClick={() => onToggleWishlist(product.id)}
                    className="p-3.5 border border-white/15 text-[#F4F0E8] hover:border-[#F4F0E8] transition-colors"
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#F4F0E8]' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    soundEngine.playClick();
                    onBuyNow(product, selectedSize, selectedColor, quantity);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 border border-[#F4F0E8]/40 text-[#F4F0E8] text-xs font-semibold uppercase tracking-widest hover:bg-[#F4F0E8] hover:text-[#080808] transition-colors disabled:opacity-40"
                >
                  <Zap className="w-4 h-4" />
                  Buy Now · Instant Checkout
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-xs text-[#777777] flex items-center justify-between">
              <span>Free express shipping above INR 7,999</span>
              <span>14-day atelier exchange</span>
            </div>
          </div>
        </div>

        {/* Reviews & Related Products */}
        <div className="border-t border-white/10 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 bg-[#0A0A0B]">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm uppercase tracking-[0.2em] text-[#F4F0E8] font-semibold">
                Client Reviews ({reviews.length})
              </h3>
              <span className="text-xs font-mono-spec text-[#B9B9B9]">
                {product.ratingAvg.toFixed(1)} / 5.0
              </span>
            </div>

            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-4 bg-[#141416] border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F4F0E8]">{rev.title}</span>
                    <div className="flex items-center gap-0.5 text-[#F4F0E8]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3 h-3 fill-[#F4F0E8]" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#B9B9B9] leading-relaxed">{rev.comment}</p>
                  <div className="mt-2 text-[11px] text-[#777777]">{rev.authorName}</div>
                </div>
              ))}
            </div>

            {/* Write a Review */}
            <form onSubmit={handleReviewSubmit} className="p-4 bg-[#121214] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#B9B9B9]">Write a Review</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= revRating ? 'fill-[#F4F0E8] text-[#F4F0E8]' : 'text-[#555]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                placeholder="Headline (e.g. Heavyweight precision)"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                required
                className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#666]"
              />
              <textarea
                placeholder="Share fit, fabric weight, and silhouette notes..."
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                rows={2}
                required
                className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8] placeholder:text-[#666]"
              />
              <div className="flex items-center justify-between gap-3">
                {revMessage && <span className="text-xs text-[#B9B9B9]">{revMessage}</span>}
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="ml-auto px-4 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider hover:bg-white disabled:opacity-50"
                >
                  {revSubmitting ? 'Posting...' : user ? 'Publish Review' : 'Sign In to Review'}
                </button>
              </div>
            </form>
          </div>

          {/* Related Pieces */}
          <div className="lg:col-span-5">
            <h3 className="text-sm uppercase tracking-[0.2em] text-[#F4F0E8] font-semibold mb-4">
              Pair With
            </h3>
            <div className="space-y-3">
              {relatedProducts.slice(0, 3).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectProduct(rel)}
                  className="w-full flex items-center gap-4 p-3 bg-[#141416] border border-white/10 hover:border-[#F4F0E8]/40 transition-colors text-left"
                >
                  <img
                    src={rel.images[0]}
                    alt={rel.name}
                    referrerPolicy="no-referrer"
                    className="w-20 aspect-[4/3] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] uppercase tracking-widest text-[#777777]">
                      {rel.category}
                    </div>
                    <div className="text-sm font-medium text-[#F4F0E8] truncate">{rel.name}</div>
                    <div className="text-xs font-mono-spec text-[#B9B9B9] mt-1">
                      {formatInr(rel.priceInr)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
