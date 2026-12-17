import React, { useRef, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import type { GarmentSize, Product } from '../types/store';
import { formatInr, soundEngine } from '../utils/audio';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product, size: GarmentSize) => void;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickAdd,
  onSelect,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [selectedSize, setSelectedSize] = useState<GarmentSize>(
    product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M',
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const rx = (-ny * 9).toFixed(2);
    const ry = (nx * 11).toFixed(2);
    el.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (cardRef.current) {
      cardRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
    }
  };

  const primaryImg = product.images[0];
  const secondaryImg = product.images[1] || product.images[0];

  return (
    <article
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      className="group relative bg-[#121214] border border-white/10 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:border-[#F4F0E8]/35 hover:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.85)] will-change-transform flex flex-col"
    >
      {/* Image Stage */}
      <div
        data-cursor="view"
        onClick={() => {
          soundEngine.playClick();
          onSelect(product);
        }}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#171717] cursor-pointer"
      >
        {!imgError && primaryImg ? (
          <>
            <img
              src={primaryImg}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${
                hovered && secondaryImg !== primaryImg ? 'opacity-0 scale-105' : 'opacity-100 group-hover:scale-105'
              }`}
            />
            {secondaryImg !== primaryImg && (
              <img
                src={secondaryImg}
                alt={`${product.name} alternate view`}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${
                  hovered ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
                }`}
              />
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1A1A1D] to-[#0B0B0C] p-6 text-center">
            <span className="font-display text-2xl tracking-[0.2em] text-[#F4F0E8]/70">RYVEX</span>
            <span className="mt-2 text-xs text-[#777777]">{product.name}</span>
          </div>
        )}

        {/* Scrim & Wishlist Button */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/60 via-transparent to-transparent pointer-events-none" />
        <button
          type="button"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playClick();
            onToggleWishlist(product.id);
          }}
          className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-[#080808]/80 border border-white/15 text-[#F4F0E8] hover:border-[#F4F0E8] transition-colors z-10"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#F4F0E8] text-[#F4F0E8]' : ''}`} />
        </button>
      </div>

      {/* Product Metadata (Zero-Pill Clean Typography) */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] text-[#777777] uppercase tracking-widest">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.stock > 0 ? `${product.stock} in studio` : 'Sold Out'}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1.5 text-left block w-full"
          >
            <h3 className="text-base font-semibold text-[#F4F0E8] group-hover:text-white transition-colors truncate">
              {product.name}
            </h3>
          </button>

          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono-spec text-[15px] font-medium text-[#F4F0E8]">
              {formatInr(product.priceInr)}
            </span>
            {product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
              <span className="font-mono-spec text-xs text-[#777777] line-through">
                {formatInr(product.compareAtPriceInr)}
              </span>
            )}
          </div>
        </div>

        {/* Size Selector & Quick Add */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            {product.sizes.slice(0, 5).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`px-2 py-1 text-[11px] font-mono-spec transition-colors ${
                  selectedSize === sz
                    ? 'bg-[#F4F0E8] text-[#080808] font-semibold'
                    : 'text-[#B9B9B9] hover:text-[#F4F0E8]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => {
              soundEngine.playClick();
              onQuickAdd(product, selectedSize);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider hover:bg-white transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
};
