import React, { useMemo, useState } from 'react';
import { X, Search } from 'lucide-react';
import type { CategorySlug, GarmentSize, Product } from '../types/store';
import { formatInr } from '../utils/audio';

interface SearchModalProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
}

const CATEGORIES: ('ALL' | CategorySlug)[] = [
  'ALL',
  'MEN',
  'WOMEN',
  'UNISEX',
  'STREETWEAR',
  'OVERSIZED',
  'HOODIES',
];

const SIZES: ('ALL' | GarmentSize)[] = ['ALL', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  products,
  onClose,
  onSelectProduct,
}) => {
  const [queryText, setQueryText] = useState('');
  const [category, setCategory] = useState<'ALL' | CategorySlug>('ALL');
  const [size, setSize] = useState<'ALL' | GarmentSize>('ALL');
  const [maxPrice, setMaxPrice] = useState(25000);
  const [colorFilter, setColorFilter] = useState('ALL');

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.colors.forEach((c) => set.add(c)));
    return ['ALL', ...Array.from(set)];
  }, [products]);

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (size !== 'ALL' && !p.sizes.includes(size)) return false;
      if (p.priceInr > maxPrice) return false;
      if (colorFilter !== 'ALL' && !p.colors.includes(colorFilter)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, queryText, category, size, maxPrice, colorFilter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="max-w-5xl mx-auto bg-[#0D0D0F] border border-white/15 p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 border-b border-white/15 pb-4">
          <Search className="w-5 h-5 text-[#B9B9B9]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search hoodies, boxy tees, cargos, bomber..."
            className="flex-1 bg-transparent text-lg text-[#F4F0E8] placeholder:text-[#666] focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close search"
            onClick={onClose}
            className="p-2 text-[#B9B9B9] hover:text-[#F4F0E8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Instant Search Suggestions */}
        {!queryText && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#777777] uppercase tracking-wider mr-2">Suggestions:</span>
            {['500GSM Hoodie', 'Boxy Tee', 'Cargo', 'Bomber'].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQueryText(term)}
                className="px-3 py-1 bg-[#171717] border border-white/10 text-[#B9B9B9] hover:text-[#F4F0E8]"
              >
                {term}
              </button>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-[#141416] border border-white/10 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#777777] mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'ALL' | CategorySlug)}
              className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-[#F4F0E8]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#777777] mb-1.5">
              Size
            </label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value as 'ALL' | GarmentSize)}
              className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-[#F4F0E8]"
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#777777] mb-1.5">
              Colorway
            </label>
            <select
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 px-3 py-2 text-[#F4F0E8]"
            >
              {availableColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#777777] mb-1.5">
              Max Price: <span className="font-mono-spec text-[#F4F0E8]">{formatInr(maxPrice)}</span>
            </label>
            <input
              type="range"
              min={3000}
              max={25000}
              step={500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#F4F0E8]"
            />
          </div>
        </div>

        {/* Results Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-h-[55vh] overflow-y-auto pr-1">
          {results.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm text-[#777777]">
              No pieces match your current filters.
            </div>
          ) : (
            results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectProduct(p);
                }}
                className="text-left bg-[#141416] border border-white/10 hover:border-[#F4F0E8]/40 transition-colors overflow-hidden"
              >
                <img
                  src={p.images[0]}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="p-4">
                  <div className="text-[10px] uppercase tracking-widest text-[#777777]">
                    {p.category}
                  </div>
                  <div className="text-sm font-medium text-[#F4F0E8] mt-1 truncate">{p.name}</div>
                  <div className="text-xs font-mono-spec text-[#B9B9B9] mt-1">
                    {formatInr(p.priceInr)}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
