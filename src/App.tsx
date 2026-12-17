import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowDownRight, Maximize2, Sparkles, X } from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  logOutUser,
  signInWithGoogle,
} from './lib/firebase';
import {
  DEFAULT_SITE_CONFIG,
  IMG_RYVEX_IDENTITY,
  IMG_RYVEX_MOODBOARD,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
} from './data/seedCatalog';
import {
  fetchCollections,
  fetchProducts,
  fetchSiteConfig,
  getOrCreateUserProfile,
  subscribeNewsletter,
  updateUserProfile,
} from './services/firestoreService';
import type {
  CartItem,
  CategorySlug,
  Coupon,
  EditorialCollection,
  GarmentSize,
  Product,
  SiteConfig,
  UserProfile,
} from './types/store';
import { soundEngine } from './utils/audio';
import { prefersReducedMotion } from './three/webglUtils';
import { HeroHoodieCanvas } from './three/HeroHoodieCanvas';
import { Showroom3DCanvas } from './three/Showroom3DCanvas';
import { CustomCursor } from './components/CustomCursor';
import { CinematicIntro } from './components/CinematicIntro';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { SearchModal } from './components/SearchModal';
import { AccountModal } from './components/AccountModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { InfoAndContactModal, type InfoModalType } from './components/InfoAndContactModal';

gsap.registerPlugin(ScrollTrigger);

const CART_STORAGE_KEY = 'ryvex_cart_v1';
const WISHLIST_STORAGE_KEY = 'ryvex_wishlist_v1';

const HERO_SWATCHES = [
  { name: 'Obsidian', hex: '#151517' },
  { name: 'Bone', hex: '#EAE4D8' },
  { name: 'Basalt', hex: '#34353A' },
  { name: 'Silver', hex: '#8E9196' },
];

export default function App() {
  const [introDone, setIntroDone] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [collections, setCollections] = useState<EditorialCollection[]>(SEED_COLLECTIONS);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [heroHoodieHex, setHeroHoodieHex] = useState('#151517');
  const [heroVisualMode, setHeroVisualMode] = useState<'3d' | 'identity'>('3d');
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  // Filter states
  const [activeCategory, setActiveCategory] = useState<'ALL' | CategorySlug>('ALL');
  const [bestsellerFilter, setBestsellerFilter] = useState<'ALL' | 'HOODIES' | 'OVERSIZED' | 'STREETWEAR'>('ALL');
  const [bestsellerSort, setBestsellerSort] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'profile' | 'orders' | 'wishlist'>('profile');
  const [adminOpen, setAdminOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);
  const [newsletterBusy, setNewsletterBusy] = useState(false);

  // Refs for zero-render pointer parallax & scroll choreography
  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollProgressRef = useRef(0);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroBgLayerRef = useRef<HTMLDivElement | null>(null);
  const heroPhotoLayerRef = useRef<HTMLDivElement | null>(null);
  const heroTextLayerRef = useRef<HTMLDivElement | null>(null);
  const mainContainerRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    const [prods, cols, cfg] = await Promise.all([
      fetchProducts(),
      fetchCollections(),
      fetchSiteConfig(),
    ]);
    setProducts(prods);
    setCollections(cols);
    setSiteConfig(cfg);
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Persist cart & wishlist locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlistIds]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u && u.email) {
        try {
          const prof = await getOrCreateUserProfile(u.uid, u.email, u.displayName);
          setProfile(prof);
          if (prof.wishlistIds?.length) {
            setWishlistIds((prev) => Array.from(new Set([...prev, ...prof.wishlistIds])));
          }
        } catch {
          // Non-fatal if profile sync waits
        }
      } else {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // Multi-depth Mouse Parallax rAF Loop (no React renders)
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let curX = 0;
    let curY = 0;
    let raf = 0;

    const updateParallax = () => {
      curX += (pointerRef.current.x - curX) * 0.08;
      curY += (pointerRef.current.y - curY) * 0.08;

      if (heroBgLayerRef.current) {
        heroBgLayerRef.current.style.transform = `translate3d(${curX * -18}px, ${curY * 14}px, 0)`;
      }
      if (heroPhotoLayerRef.current) {
        heroPhotoLayerRef.current.style.transform = `translate3d(${curX * 16}px, ${curY * -12}px, 0)`;
      }
      if (heroTextLayerRef.current) {
        heroTextLayerRef.current.style.transform = `translate3d(${curX * 9}px, ${curY * -6}px, 0)`;
      }

      raf = requestAnimationFrame(updateParallax);
    };
    raf = requestAnimationFrame(updateParallax);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Lenis Smooth Scroll + GSAP ScrollTrigger Choreography
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', (e: { progress: number }) => {
      scrollProgressRef.current = e.progress;
      ScrollTrigger.update();
    });

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // Hero typography scroll-out
      if (heroSectionRef.current) {
        gsap.to('.hero-scroll-fade', {
          y: -50,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // Section reveals
      gsap.utils.toArray<HTMLElement>('.reveal-section').forEach((sec) => {
        gsap.from(sec, {
          y: 36,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sec,
            start: 'top 84%',
            once: true,
          },
        });
      });

      // Brand Story character/word stagger reveal
      gsap.from('.story-word', {
        y: 28,
        opacity: 0,
        duration: 0.7,
        stagger: 0.06,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#brand-story',
          start: 'top 76%',
          once: true,
        },
      });

      // Campaign parallax image zoom
      gsap.to('.campaign-zoom-img', {
        scale: 1.09,
        ease: 'none',
        scrollTrigger: {
          trigger: '#fashion-campaign',
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, mainContainerRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
    };
  }, []);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase(),
  );

  const handleToggleSound = () => {
    const next = soundEngine.toggle();
    setSoundOn(next);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify('Signed in to RYVEX.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    const next = wishlistIds.includes(productId)
      ? wishlistIds.filter((id) => id !== productId)
      : [...wishlistIds, productId];
    setWishlistIds(next);
    notify(wishlistIds.includes(productId) ? 'Removed from wishlist' : 'Saved to wishlist');

    if (user && profile) {
      try {
        await updateUserProfile(user.uid, { wishlistIds: next });
      } catch {
        // Local wishlist already updated
      }
    }
  };

  const handleAddToCart = (
    product: Product,
    size: GarmentSize,
    color = product.colors[0] || 'Obsidian Black',
    qty = 1,
  ) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.size === size && i.color === color,
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + qty };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          image: product.images[0] || '',
          priceInr: product.priceInr,
          size,
          color,
          quantity: qty,
        },
      ];
    });
    notify(`Added ${product.name} (${size}) to bag`);
  };

  const handleUpdateQty = (
    productId: string,
    size: GarmentSize,
    color: string,
    delta: number,
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size && item.color === color
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleUpdateSize = (
    productId: string,
    oldSize: GarmentSize,
    color: string,
    newSize: GarmentSize,
  ) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.size === oldSize && item.color === color
          ? { ...item, size: newSize }
          : item,
      ),
    );
  };

  const handleRemoveCartItem = (productId: string, size: GarmentSize, color: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size && item.color === color),
      ),
    );
  };

  const newArrivals = useMemo(() => {
    const base = activeCategory === 'ALL' ? products : products.filter((p) => p.category === activeCategory);
    return base.length > 0 ? base : products;
  }, [products, activeCategory]);

  const bestsellers = useMemo(() => {
    let list = products.filter((p) => p.isBestseller || bestsellerFilter !== 'ALL');
    if (bestsellerFilter !== 'ALL') {
      list = products.filter((p) => p.category === bestsellerFilter);
    }
    if (bestsellerSort === 'price-asc') {
      list = [...list].sort((a, b) => a.priceInr - b.priceInr);
    } else if (bestsellerSort === 'price-desc') {
      list = [...list].sort((a, b) => b.priceInr - a.priceInr);
    }
    return list;
  }, [products, bestsellerFilter, bestsellerSort]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterBusy(true);
    setNewsletterMsg(null);
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterEmail('');
      setNewsletterMsg('Welcome to the inner circle. Early drop access enabled.');
    } catch {
      setNewsletterMsg('Unable to subscribe right now. Please verify your email.');
    } finally {
      setNewsletterBusy(false);
    }
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const storyWords = siteConfig.campaignHeadline.split(' ');

  return (
    <div ref={mainContainerRef} id="top" className="min-h-screen bg-[#080808] text-[#F4F0E8] relative">
      {!introDone && (
        <CinematicIntro
          onComplete={() => setIntroDone(true)}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
        />
      )}

      <CustomCursor pointerRef={pointerRef} />

      {/* Slim Dismissible Announcement Strip */}
      {showAnnouncement && siteConfig.announcementText && (
        <div className="bg-[#141416] border-b border-white/10 px-4 py-2 text-[11px] tracking-[0.18em] uppercase text-[#B9B9B9] flex items-center justify-center relative">
          <span className="truncate pr-6">{siteConfig.announcementText}</span>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setShowAnnouncement(false)}
            className="absolute right-4 text-[#777777] hover:text-[#F4F0E8]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <Navbar
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        soundOn={soundOn}
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        onToggleSound={handleToggleSound}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => {
          setAccountTab('wishlist');
          setAccountOpen(true);
        }}
        onOpenAccount={() => {
          setAccountTab('profile');
          setAccountOpen(true);
        }}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* SECTION 2: INTERACTIVE 3D HERO */}
      <section
        ref={heroSectionRef}
        className="relative min-h-[92vh] flex items-center overflow-hidden border-b border-white/10"
      >
        {/* Depth Layer 1: Architectural Parallax Grid + Identity Ambient Backdrop */}
        <div
          ref={heroBgLayerRef}
          className="absolute -inset-8 pointer-events-none will-change-transform"
        >
          <img
            src={IMG_RYVEX_IDENTITY}
            alt="RYVEX Futuristic Streetwear Identity Stage"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover object-center transition-opacity duration-700 ${
              heroVisualMode === 'identity' ? 'opacity-80' : 'opacity-20'
            }`}
          />
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(244,240,232,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(244,240,232,0.05) 1px, transparent 1px)',
              backgroundSize: '84px 84px',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080808] via-[#080808]/75 to-[#080808]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-transparent to-[#080808]/55" />
        </div>

        {/* Depth Layer 2: Framed RYVEX Identity Key Visual Parallax Card */}
        <div
          ref={heroPhotoLayerRef}
          className={`hidden lg:block absolute right-[4%] top-[12%] w-[320px] xl:w-[400px] aspect-[16/10] border border-white/15 overflow-hidden will-change-transform transition-all duration-500 ${
            heroVisualMode === 'identity' ? 'opacity-0 pointer-events-none' : 'opacity-80 hover:opacity-100'
          }`}
        >
          <button
            type="button"
            data-cursor="view"
            onClick={() =>
              setLightboxImage({
                src: IMG_RYVEX_IDENTITY,
                title: 'RYVEX · Spatial Identity Visual',
                subtitle: 'Floating obsidian 500GSM hoodie suspended in brushed chrome orbital rings.',
              })
            }
            className="relative w-full h-full block group text-left"
          >
            <img
              src={IMG_RYVEX_IDENTITY}
              alt="RYVEX Identity Key Visual"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/85 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#F4F0E8]">
              <span>Key Visual · 01</span>
              <Maximize2 className="w-3.5 h-3.5 text-[#B9B9B9] group-hover:text-[#F4F0E8]" />
            </div>
          </button>
        </div>

        {/* Depth Layer 3: Real-Time Floating 3D Hoodie Canvas */}
        {heroVisualMode === '3d' && (
          <HeroHoodieCanvas
            pointerRef={pointerRef}
            scrollProgressRef={scrollProgressRef}
            activeColorHex={heroHoodieHex}
          />
        )}

        {/* Depth Layer 4: Foreground Editorial Typography */}
        <div
          ref={heroTextLayerRef}
          className="relative z-10 max-w-[1440px] mx-auto w-full px-6 sm:px-10 py-16 will-change-transform"
        >
          <div className="max-w-2xl hero-scroll-fade">
            <p className="text-xs uppercase tracking-[0.3em] text-[#B9B9B9]">
              Autumn / Winter · Spatial Capsule 01
            </p>
            <h1 className="font-display text-5xl sm:text-7xl xl:text-[84px] font-semibold tracking-tight leading-[0.95] text-[#F4F0E8] mt-5 [text-wrap:balance]">
              NOT JUST FASHION.
              <br />
              IT&apos;S AN IDENTITY.
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#B9B9B9] max-w-lg leading-relaxed">
              {siteConfig.heroSubtitle}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#new-arrivals"
                onClick={() => soundEngine.playClick()}
                className="px-7 py-3.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-[0.2em] hover:bg-white transition-colors whitespace-nowrap"
              >
                Shop Collection
              </a>
              <a
                href="#showroom"
                onClick={() => soundEngine.playClick()}
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/25 text-[#F4F0E8] text-xs font-semibold uppercase tracking-[0.2em] hover:border-[#F4F0E8] transition-colors whitespace-nowrap"
              >
                Explore RYVEX
                <ArrowDownRight className="w-4 h-4" />
              </a>
            </div>

            {/* Live 3D Hero Garment Tint Switcher + Visual Mode Toggle */}
            <div className="mt-12 flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-3">
                <span className="text-[11px] uppercase tracking-[0.22em] text-[#777777]">
                  3D Garment Finish
                </span>
                <div className="flex items-center gap-2">
                  {HERO_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => {
                        setHeroVisualMode('3d');
                        setHeroHoodieHex(sw.hex);
                      }}
                      title={sw.name}
                      aria-label={`Preview 3D hoodie in ${sw.name}`}
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        heroHoodieHex === sw.hex && heroVisualMode === '3d'
                          ? 'border-[#F4F0E8] scale-110'
                          : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="inline-flex border border-white/15 bg-[#0e0e10]/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setHeroVisualMode('3d')}
                  className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] transition-colors ${
                    heroVisualMode === '3d'
                      ? 'bg-[#F4F0E8] text-[#080808] font-semibold'
                      : 'text-[#B9B9B9] hover:text-[#F4F0E8]'
                  }`}
                >
                  3D Stage
                </button>
                <button
                  type="button"
                  onClick={() => setHeroVisualMode('identity')}
                  className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] transition-colors ${
                    heroVisualMode === 'identity'
                      ? 'bg-[#F4F0E8] text-[#080808] font-semibold'
                      : 'text-[#B9B9B9] hover:text-[#F4F0E8]'
                  }`}
                >
                  Studio Visual
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: COLLECTION SHOWCASE */}
      <section id="collections" className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">Curated Silhouettes</p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              Editorial Collections
            </h2>
          </div>
          {activeCategory !== 'ALL' && (
            <button
              type="button"
              onClick={() => setActiveCategory('ALL')}
              className="text-xs uppercase tracking-widest text-[#B9B9B9] underline hover:text-[#F4F0E8]"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              data-cursor="view"
              onClick={() => {
                soundEngine.playClick();
                setActiveCategory(col.slug);
                document.getElementById('new-arrivals')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group relative aspect-[4/3] overflow-hidden bg-[#141416] border border-white/10 text-left transition-transform duration-300 hover:-translate-y-1.5"
            >
              <img
                src={col.imageUrl}
                alt={col.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/90 via-[#080808]/35 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <h3 className="font-display text-3xl text-[#F4F0E8] font-semibold tracking-wider">
                    {col.title}
                  </h3>
                  <p className="text-xs text-[#B9B9B9] mt-1 line-clamp-1">{col.caption}</p>
                </div>
                <ArrowDownRight className="w-5 h-5 text-[#F4F0E8] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 4: NEW ARRIVALS */}
      <section
        id="new-arrivals"
        className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-20 border-t border-white/10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">Season Drop</p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              {activeCategory === 'ALL' ? 'New Arrivals' : `${activeCategory} Edit`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'HOODIES', 'OVERSIZED', 'STREETWEAR', 'MEN', 'WOMEN', 'UNISEX'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-2 text-xs uppercase tracking-wider border transition-colors whitespace-nowrap ${
                    activeCategory === cat
                      ? 'bg-[#F4F0E8] text-[#080808] border-[#F4F0E8] font-semibold'
                      : 'border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8]'
                  }`}
                >
                  {cat}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {newArrivals.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={handleToggleWishlist}
              onQuickAdd={(p, sz) => handleAddToCart(p, sz)}
              onSelect={(p) => setSelectedProduct(p)}
            />
          ))}
        </div>
      </section>

      {/* SECTION 5: FEATURED 3D SHOWROOM */}
      <section
        id="showroom"
        className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24 border-t border-white/10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">
              Interactive WebGL Space
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              Featured 3D Showroom
            </h2>
          </div>
          <p className="text-xs text-[#B9B9B9] max-w-md">
            Drag to orbit the studio, move your pointer to steer the key spotlight, or select a garment hotspot to switch finishes in real time.
          </p>
        </div>

        <Showroom3DCanvas
          products={products}
          onSelectProduct={(p) => setSelectedProduct(p)}
        />
      </section>

      {/* SECTION 6: BRAND STORY */}
      <section
        id="brand-story"
        className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24 border-t border-white/10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">
                Atelier Philosophy
              </p>
              <h2 className="font-display text-4xl sm:text-6xl text-[#F4F0E8] font-semibold mt-3 leading-[1.02] [text-wrap:balance]">
                {storyWords.map((word, idx) => (
                  <span key={`${word}-${idx}`} className="story-word inline-block mr-3">
                    {word}
                  </span>
                ))}
              </h2>
              <p className="mt-6 text-base text-[#B9B9B9] leading-relaxed max-w-xl">
                {siteConfig.campaignSubcopy}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-white/10">
              <div>
                <div className="font-mono-spec text-2xl sm:text-3xl text-[#F4F0E8]">500 GSM</div>
                <div className="text-xs text-[#777777] mt-1">Combed Organic Fleece</div>
              </div>
              <div>
                <div className="font-mono-spec text-2xl sm:text-3xl text-[#F4F0E8]">360°</div>
                <div className="text-xs text-[#777777] mt-1">Spatial Pattern Drafting</div>
              </div>
              <div>
                <div className="font-mono-spec text-2xl sm:text-3xl text-[#F4F0E8]">100%</div>
                <div className="text-xs text-[#777777] mt-1">Brushed Steel Hardware</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[380px] overflow-hidden border border-white/10 bg-[#141416]">
            <img
              src={siteConfig.campaignImageUrl}
              alt="RYVEX Brutalist Atelier Campaign"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* SECTION 7: BESTSELLERS */}
      <section
        id="bestsellers"
        className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24 border-t border-white/10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">Most Requested</p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              Bestsellers
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#141416] border border-white/10">
              {(['ALL', 'HOODIES', 'OVERSIZED', 'STREETWEAR'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setBestsellerFilter(f)}
                  className={`px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${
                    bestsellerFilter === f
                      ? 'bg-[#F4F0E8] text-[#080808] font-semibold'
                      : 'text-[#B9B9B9] hover:text-[#F4F0E8]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <select
              aria-label="Sort bestsellers"
              value={bestsellerSort}
              onChange={(e) =>
                setBestsellerSort(e.target.value as 'featured' | 'price-asc' | 'price-desc')
              }
              className="bg-[#141416] border border-white/15 px-3 py-2 text-xs text-[#F4F0E8]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {bestsellers.map((product) => (
            <ProductCard
              key={`best-${product.id}`}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={handleToggleWishlist}
              onQuickAdd={(p, sz) => handleAddToCart(p, sz)}
              onSelect={(p) => setSelectedProduct(p)}
            />
          ))}
        </div>
      </section>

      {/* SECTION 8: FULL-SCREEN FASHION CAMPAIGN */}
      <section
        id="fashion-campaign"
        className="relative min-h-[75vh] flex items-end overflow-hidden border-t border-white/10"
      >
        <img
          src={siteConfig.campaignImageUrl}
          alt="RYVEX Monograph Campaign"
          referrerPolicy="no-referrer"
          className="campaign-zoom-img absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-transparent" />
        <div className="relative z-10 max-w-[1440px] mx-auto w-full px-6 sm:px-10 py-20">
          <p className="text-xs uppercase tracking-[0.28em] text-[#B9B9B9]">
            Monograph Film 04
          </p>
          <h2 className="font-display text-5xl sm:text-7xl text-[#F4F0E8] font-semibold mt-3 max-w-3xl [text-wrap:balance]">
            Architecture Engineered For Motion.
          </h2>
          <div className="mt-8 flex flex-wrap gap-4">
            <a
              href="#showroom"
              className="px-7 py-3.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-[0.2em] hover:bg-white transition-colors"
            >
              Enter 3D Showroom
            </a>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="px-7 py-3.5 border border-white/30 text-[#F4F0E8] text-xs font-semibold uppercase tracking-[0.2em] hover:border-[#F4F0E8] transition-colors"
            >
              Browse Full Catalog
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 8B: RYVEX VISUAL ARCHIVE & MOODBOARD */}
      <section
        id="lookbook-archive"
        className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24 border-t border-white/10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">
              Direction &amp; Textile Matrix
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              RYVEX Visual Archive
            </h2>
          </div>
          <p className="text-xs text-[#B9B9B9] max-w-md">
            Twenty-five monochrome silhouettes, orbital metal studies, and heavyweight fleece textures defining Capsule 01. Select any frame to inspect in full resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <button
            type="button"
            data-cursor="view"
            onClick={() =>
              setLightboxImage({
                src: IMG_RYVEX_MOODBOARD,
                title: 'RYVEX · 25-Frame Lookbook Moodboard',
                subtitle: 'Complete creative direction grid — obsidian hoodies, bone tees, tactical cargos, and brushed silver insignias.',
              })
            }
            className="lg:col-span-8 group relative aspect-[16/9] overflow-hidden border border-white/15 bg-[#111113] text-left"
          >
            <img
              src={IMG_RYVEX_MOODBOARD}
              alt="RYVEX Futuristic Streetwear 25-Frame Moodboard"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/85 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] text-[#B9B9B9]">
                  Contact Sheet · 01–25
                </div>
                <div className="font-display text-2xl sm:text-3xl text-[#F4F0E8] font-semibold mt-1">
                  Define Your Style — Full Matrix
                </div>
              </div>
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-[#080808]/80 border border-white/20 text-[11px] uppercase tracking-[0.2em] text-[#F4F0E8]">
                <Maximize2 className="w-3.5 h-3.5" />
                Inspect
              </span>
            </div>
          </button>

          <button
            type="button"
            data-cursor="view"
            onClick={() =>
              setLightboxImage({
                src: IMG_RYVEX_IDENTITY,
                title: 'RYVEX · Hero Identity Pedestal',
                subtitle: 'Zero-gravity obsidian fleece suspended above the monolith plinth.',
              })
            }
            className="lg:col-span-4 group relative min-h-[280px] overflow-hidden border border-white/15 bg-[#111113] text-left flex flex-col justify-end"
          >
            <img
              src={IMG_RYVEX_IDENTITY}
              alt="RYVEX Floating Hoodie Identity Key Visual"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/90 via-[#080808]/25 to-transparent" />
            <div className="relative z-10 p-6 flex items-end justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] text-[#B9B9B9]">
                  Signature Piece
                </div>
                <div className="font-display text-2xl text-[#F4F0E8] font-semibold mt-1">
                  Spatial Hoodie Keyframe
                </div>
              </div>
              <Maximize2 className="w-4 h-4 text-[#F4F0E8] shrink-0" />
            </div>
          </button>
        </div>
      </section>

      {/* SECTION 9: NEWSLETTER */}
      <section className="reveal-section max-w-[1440px] mx-auto px-6 sm:px-10 py-24 border-t border-white/10">
        <div className="bg-[#111113] border border-white/10 p-8 sm:p-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[#777777]">Private Dispatch</p>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F4F0E8] font-semibold mt-2">
              BE FIRST. BE DIFFERENT.
            </h2>
            <p className="mt-3 text-sm text-[#B9B9B9] max-w-md">
              Receive private access to limited numbered drops, 3D runway previews, and atelier invitations.
            </p>
          </div>

          <form onSubmit={handleNewsletterSubmit} className="w-full lg:w-auto flex flex-col gap-2">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="w-full sm:w-80 bg-[#080808] border border-white/20 px-4 py-3.5 text-sm text-[#F4F0E8] placeholder:text-[#666]"
              />
              <button
                type="submit"
                disabled={newsletterBusy}
                className="px-7 py-3.5 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-[0.2em] hover:bg-white transition-colors whitespace-nowrap"
              >
                {newsletterBusy ? 'Joining...' : 'Subscribe'}
              </button>
            </div>
            {newsletterMsg && <p className="text-xs text-[#B9B9B9]">{newsletterMsg}</p>}
          </form>
        </div>
      </section>

      {/* SECTION 10: PREMIUM FOOTER */}
      <footer className="border-t border-white/10 bg-[#060607]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <div className="font-display text-3xl tracking-[0.28em] text-[#F4F0E8] font-semibold">
              RYVEX
            </div>
            <p className="text-xs text-[#777777] max-w-xs leading-relaxed">
              NOT JUST FASHION. IT&apos;S AN IDENTITY. Architectural luxury streetwear designed for three-dimensional presence.
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-xs">
            <div className="text-[#777777] uppercase tracking-widest mb-3">House</div>
            <button
              type="button"
              onClick={() => setInfoModal('about')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Contact
            </button>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Instagram
            </a>
            <a
              href="https://pinterest.com"
              target="_blank"
              rel="noreferrer"
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Pinterest
            </a>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <div className="text-[#777777] uppercase tracking-widest mb-3">Client Care</div>
            <button
              type="button"
              onClick={() => setInfoModal('shipping')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Shipping Information
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('returns')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Returns &amp; Exchanges
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('terms')}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Terms &amp; Conditions
            </button>
          </div>

          <div className="md:col-span-3 space-y-3 text-xs">
            <div className="text-[#777777] uppercase tracking-widest mb-3">Client Portal</div>
            <button
              type="button"
              onClick={() => {
                setAccountTab('orders');
                setAccountOpen(true);
              }}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="block text-[#B9B9B9] hover:text-[#F4F0E8]"
            >
              Shopping Bag
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="block text-[#F4F0E8] underline"
              >
                Admin Console
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 py-6 px-6 sm:px-10 max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#777777]">
          <span>&copy; {new Date().getFullYear()} RYVEX ATELIER. All rights reserved.</span>
          <span>INR Pricing · Mumbai / Worldwide Dispatch</span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[95] px-5 py-3 bg-[#F4F0E8] text-[#080808] text-xs font-semibold tracking-wider uppercase shadow-2xl flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Interactive Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        relatedProducts={products.filter((p) => p.id !== selectedProduct?.id)}
        isWishlisted={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
        user={
          user
            ? { uid: user.uid, displayName: user.displayName, email: user.email }
            : null
        }
        onClose={() => setSelectedProduct(null)}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={(p, sz, col, qty) => {
          handleAddToCart(p, sz, col, qty);
          setSelectedProduct(null);
          setCartOpen(true);
        }}
        onBuyNow={(p, sz, col, qty) => {
          handleAddToCart(p, sz, col, qty);
          setSelectedProduct(null);
          setCheckoutOpen(true);
        }}
        onRequireSignIn={handleSignIn}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        appliedCoupon={appliedCoupon}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onUpdateSize={handleUpdateSize}
        onRemoveItem={handleRemoveCartItem}
        onApplyCoupon={setAppliedCoupon}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        appliedCoupon={appliedCoupon}
        user={
          user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null
        }
        profile={profile}
        onClose={() => setCheckoutOpen(false)}
        onRequireSignIn={handleSignIn}
        onOrderSuccess={() => {
          setCart([]);
          setAppliedCoupon(null);
          notify('Order confirmed!');
        }}
      />

      <SearchModal
        open={searchOpen}
        products={products}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={(p) => setSelectedProduct(p)}
      />

      <AccountModal
        open={accountOpen}
        initialTab={accountTab}
        user={
          user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null
        }
        isAdmin={isAdmin}
        profile={profile}
        products={products}
        wishlistIds={wishlistIds}
        onClose={() => setAccountOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={async () => {
          await logOutUser();
          notify('Signed out');
        }}
        onOpenAdmin={() => setAdminOpen(true)}
        onProfileUpdated={setProfile}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onToggleWishlist={handleToggleWishlist}
      />

      <AdminDashboardModal
        open={adminOpen}
        isAdmin={isAdmin}
        products={products}
        collections={collections}
        siteConfig={siteConfig}
        onClose={() => setAdminOpen(false)}
        onRefreshCatalog={refreshCatalog}
      />

      <InfoAndContactModal type={infoModal} onClose={() => setInfoModal(null)} />

      {/* Lookbook & Moodboard Fullscreen Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.title}
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-6xl w-full bg-[#0e0e10] border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-xl sm:text-2xl text-[#F4F0E8] font-semibold">
                  {lightboxImage.title}
                </h3>
                <p className="text-xs text-[#B9B9B9] mt-0.5">{lightboxImage.subtitle}</p>
              </div>
              <button
                type="button"
                aria-label="Close visual preview"
                onClick={() => setLightboxImage(null)}
                className="p-2 border border-white/15 text-[#B9B9B9] hover:text-[#F4F0E8] hover:border-[#F4F0E8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#080808] max-h-[78vh] overflow-auto flex items-center justify-center p-3 sm:p-5">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[72vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
