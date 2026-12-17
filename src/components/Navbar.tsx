import React, { useState } from 'react';
import {
  Search,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
  Menu,
  X,
  Shield,
  Heart,
} from 'lucide-react';

interface NavbarProps {
  cartCount: number;
  wishlistCount: number;
  soundOn: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  onToggleSound: () => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  wishlistCount,
  soundOn,
  isSignedIn,
  isAdmin,
  onToggleSound,
  onOpenSearch,
  onOpenCart,
  onOpenWishlist,
  onOpenAccount,
  onOpenAdmin,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Collections', href: '#collections' },
    { label: 'New Arrivals', href: '#new-arrivals' },
    { label: '3D Showroom', href: '#showroom' },
    { label: 'Story', href: '#brand-story' },
    { label: 'Bestsellers', href: '#bestsellers' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#080808]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="font-display text-2xl tracking-[0.26em] text-[#F4F0E8] font-semibold uppercase whitespace-nowrap shrink-0"
        >
          RYVEX
        </a>

        {/* Zone 2: 5 Concise Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.14em] uppercase text-[#B9B9B9]">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#F4F0E8] transition-colors whitespace-nowrap shrink-0 relative after:absolute after:left-0 after:-bottom-1 after:h-px after:w-0 after:bg-[#F4F0E8] hover:after:w-full after:transition-all"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Actions & Primary Bag CTA */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            aria-label="Search catalog"
            onClick={onOpenSearch}
            className="p-2 text-[#B9B9B9] hover:text-[#F4F0E8] transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label={soundOn ? 'Mute ambient sound' : 'Enable ambient sound'}
            onClick={onToggleSound}
            className="hidden sm:inline-flex p-2 text-[#B9B9B9] hover:text-[#F4F0E8] transition-colors"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Wishlist"
            onClick={onOpenWishlist}
            className="relative p-2 text-[#B9B9B9] hover:text-[#F4F0E8] transition-colors"
          >
            <Heart className="w-4 h-4" />
            {wishlistCount > 0 && (
              <span className="absolute top-1 right-1 text-[9px] font-mono-spec text-[#F4F0E8]">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Account & Orders"
            onClick={onOpenAccount}
            className="p-2 text-[#B9B9B9] hover:text-[#F4F0E8] transition-colors"
            title={isSignedIn ? 'Account & Orders' : 'Sign In'}
          >
            <User className="w-4 h-4" />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#F4F0E8]/30 text-[11px] uppercase tracking-wider text-[#F4F0E8] hover:bg-[#F4F0E8] hover:text-[#080808] transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-wider hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((o) => !o)}
            className="lg:hidden p-2 text-[#F4F0E8]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0E0E10] border-t border-white/10 px-6 py-6 space-y-4">
          <nav className="flex flex-col gap-4">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium uppercase tracking-[0.18em] text-[#F4F0E8] py-1"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-4 border-t border-white/10 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                onToggleSound();
                setMobileOpen(false);
              }}
              className="px-3.5 py-2 border border-white/15 text-xs uppercase tracking-wider text-[#B9B9B9]"
            >
              {soundOn ? 'Mute Audio' : 'Enable Audio'}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAdmin();
                }}
                className="px-3.5 py-2 border border-[#F4F0E8]/40 text-xs uppercase tracking-wider text-[#F4F0E8]"
              >
                Admin Console
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
