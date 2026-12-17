import type {
  Coupon,
  EditorialCollection,
  Product,
  ProductReview,
  SiteConfig,
} from '../types/store';

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export const IMG_HERO_MODEL = `${BASE}src/assets/images/hero_campaign_model_1797421988393.jpg`;
export const IMG_OBSIDIAN_HOODIE = `${BASE}src/assets/images/product_obsidian_hoodie_1797421989725.jpg`;
export const IMG_BONE_TEE = `${BASE}src/assets/images/product_bone_tee_1797421989834.jpg`;
export const IMG_CARGO_TROUSERS = `${BASE}src/assets/images/product_cargo_trousers_1797421990568.jpg`;
export const IMG_SILVER_BOMBER = `${BASE}src/assets/images/product_silver_bomber_1797421991211.jpg`;
export const IMG_CAMPAIGN_WIDE = `${BASE}src/assets/images/campaign_editorial_wide_1797421992601.jpg`;
export const IMG_RYVEX_IDENTITY = `${BASE}assets/aistudio/RYVEX__Futuristic_Streetwear_Identity_e3df5731.png`;
export const IMG_RYVEX_MOODBOARD = `${BASE}assets/aistudio/RYVEX_Futuristic_Streetwear_Moodboard_52d1328e.png`;

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroTitle: "NOT JUST FASHION. IT'S AN IDENTITY.",
  heroSubtitle: 'Discover a new dimension of modern streetwear.',
  heroBannerUrl: IMG_RYVEX_IDENTITY,
  campaignHeadline: 'BUILT DIFFERENT. WORN DIFFERENT.',
  campaignSubcopy:
    'Engineered in 500GSM combed organic fleece, matte technical nylon, and architectural tailoring. Every silhouette exists in three dimensions before a single stitch is cut.',
  campaignImageUrl: IMG_CAMPAIGN_WIDE,
  announcementText: 'COMPLIMENTARY EXPRESS DISPATCH ACROSS INDIA ABOVE INR 7,999 · CODE: RYVEX15',
};

export const SEED_COLLECTIONS: EditorialCollection[] = [
  {
    id: 'col-men',
    slug: 'MEN',
    title: 'MEN',
    caption: 'Structured outerwear & weighted wool-blend silhouettes',
    imageUrl: IMG_HERO_MODEL,
    sortOrder: 1,
    featured: true,
  },
  {
    id: 'col-women',
    slug: 'WOMEN',
    title: 'WOMEN',
    caption: 'Sculpted proportions in matte basalt & bone cream',
    imageUrl: IMG_CAMPAIGN_WIDE,
    sortOrder: 2,
    featured: true,
  },
  {
    id: 'col-unisex',
    slug: 'UNISEX',
    title: 'UNISEX',
    caption: 'Gender-neutral boxy cuts designed for spatial presence',
    imageUrl: IMG_BONE_TEE,
    sortOrder: 3,
    featured: true,
  },
  {
    id: 'col-streetwear',
    slug: 'STREETWEAR',
    title: 'STREETWEAR',
    caption: 'Technical cargos, brushed hardware & brutalist utility',
    imageUrl: IMG_CARGO_TROUSERS,
    sortOrder: 4,
    featured: true,
  },
  {
    id: 'col-oversized',
    slug: 'OVERSIZED',
    title: 'OVERSIZED',
    caption: 'Dropped-shoulder architecture with 500GSM drape',
    imageUrl: IMG_SILVER_BOMBER,
    sortOrder: 5,
    featured: true,
  },
  {
    id: 'col-hoodies',
    slug: 'HOODIES',
    title: 'HOODIES',
    caption: 'Double-lined cowls and obsidian French terry fleece',
    imageUrl: IMG_OBSIDIAN_HOODIE,
    sortOrder: 6,
    featured: true,
  },
];

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'obsidian-monolith-hoodie',
    slug: 'obsidian-monolith-hoodie',
    name: 'Obsidian Monolith 500GSM Hoodie',
    subtitle: 'Double-Lined Architectural Hood · Heavyweight Fleece',
    description:
      'Cut from custom-milled 500GSM organic French terry in deep obsidian black. Engineered with dropped shoulders, concealed kangaroo pocket welt seams, tonal gunmetal aglets, and a sculpted double-layer hood that holds form without drawstrings.',
    category: 'HOODIES',
    priceInr: 7999,
    compareAtPriceInr: 9999,
    stock: 28,
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Obsidian Black', 'Basalt Charcoal', 'Bone Cream'],
    images: [IMG_OBSIDIAN_HOODIE, IMG_RYVEX_IDENTITY, IMG_HERO_MODEL],
    modelType: 'hoodie',
    primaryColorHex: '#151517',
    isNewArrival: true,
    isBestseller: true,
    ratingAvg: 4.9,
    reviewCount: 42,
  },
  {
    id: 'kinetic-bone-boxy-tee',
    slug: 'kinetic-bone-boxy-tee',
    name: 'Kinetic Bone 320GSM Boxy Tee',
    subtitle: 'Architectural Shoulder Seam · Combed Supima',
    description:
      'An ultra-dense 320GSM Supima jersey tee dyed in signature RYVEX off-white cream. Features a high-set 1.2-inch ribbed collar, articulated forward shoulder seams, and a cropped boxy drape.',
    category: 'OVERSIZED',
    priceInr: 4499,
    compareAtPriceInr: 5499,
    stock: 46,
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Bone Cream', 'Obsidian Black', 'Silver Ash'],
    images: [IMG_BONE_TEE, IMG_RYVEX_MOODBOARD, IMG_CAMPAIGN_WIDE],
    modelType: 'tee',
    primaryColorHex: '#EAE4D8',
    isNewArrival: true,
    isBestseller: true,
    ratingAvg: 4.8,
    reviewCount: 31,
  },
  {
    id: 'vanguard-chrome-bomber',
    slug: 'vanguard-chrome-bomber',
    name: 'Vanguard Satin Technical Bomber',
    subtitle: 'Matte Liquid-Silver Nylon · Articulated Sleeves',
    description:
      'Futuristic cropped flight silhouette tailored from water-repellent Japanese matte technical nylon. Built with custom brushed-steel two-way zipper hardware, pleated sleeve darts, and insulated quilted lining.',
    category: 'MEN',
    priceInr: 14999,
    compareAtPriceInr: 17999,
    stock: 14,
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Liquid Silver', 'Obsidian Black'],
    images: [IMG_SILVER_BOMBER, IMG_HERO_MODEL],
    modelType: 'bomber',
    primaryColorHex: '#8E9196',
    isNewArrival: true,
    isBestseller: false,
    ratingAvg: 5.0,
    reviewCount: 19,
  },
  {
    id: 'axis-pleated-cargo-trouser',
    slug: 'axis-pleated-cargo-trouser',
    name: 'Axis Pleated Wide Cargo Trouser',
    subtitle: 'Tailored Gabardine · Concealed Silver Clasps',
    description:
      'Bridging Savile Row pleating with utilitarian streetwear volume. Constructed in structured charcoal wool-blend gabardine with expandable gusseted cargo pockets and concealed brushed-metal D-ring hardware.',
    category: 'STREETWEAR',
    priceInr: 9499,
    compareAtPriceInr: 11499,
    stock: 22,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Basalt Charcoal', 'Obsidian Black'],
    images: [IMG_CARGO_TROUSERS, IMG_HERO_MODEL],
    modelType: 'trousers',
    primaryColorHex: '#2C2D30',
    isNewArrival: true,
    isBestseller: true,
    ratingAvg: 4.9,
    reviewCount: 27,
  },
  {
    id: 'noir-sculpt-unisex-hoodie',
    slug: 'noir-sculpt-unisex-hoodie',
    name: 'Noir Atelier Raw-Seam Hoodie',
    subtitle: 'Acid-Washed Charcoal · Inside-Out Flatlock Stitch',
    description:
      'Designed for fluid unisex layering. Features exposed flatlock architectural seams, an elongated ribbed cuff with thumb-slit option, and pigment-washed charcoal finish that patinates with wear.',
    category: 'UNISEX',
    priceInr: 8499,
    compareAtPriceInr: 10299,
    stock: 19,
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Charcoal Slate', 'Obsidian Black', 'Bone Cream'],
    images: [IMG_HERO_MODEL, IMG_OBSIDIAN_HOODIE],
    modelType: 'hoodie',
    primaryColorHex: '#222225',
    isNewArrival: false,
    isBestseller: true,
    ratingAvg: 4.8,
    reviewCount: 38,
  },
  {
    id: 'monochrome-atelier-overcoat-set',
    slug: 'monochrome-atelier-overcoat-set',
    name: 'Atelier Cropped Flight & Tee Layer',
    subtitle: 'Women & Unisex Capsule · Dual-Tone Tailoring',
    description:
      'Editorial capsule layering a sculpted cropped outer shell over heavy organic bone-cream jersey. Engineered for sharp movement and clean vertical lines across brutalist urban settings.',
    category: 'WOMEN',
    priceInr: 12499,
    compareAtPriceInr: 14999,
    stock: 11,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Bone Cream', 'Liquid Silver', 'Obsidian Black'],
    images: [IMG_CAMPAIGN_WIDE, IMG_SILVER_BOMBER],
    modelType: 'bomber',
    primaryColorHex: '#D8D2C5',
    isNewArrival: true,
    isBestseller: false,
    ratingAvg: 4.9,
    reviewCount: 15,
  },
];

export const SEED_COUPONS: Coupon[] = [
  {
    code: 'RYVEX15',
    discountPercent: 15,
    maxDiscountInr: 3000,
    minOrderInr: 3999,
    active: true,
  },
  {
    code: 'IDENTITY20',
    discountPercent: 20,
    maxDiscountInr: 5000,
    minOrderInr: 9999,
    active: true,
  },
];

export const SEED_REVIEWS: Record<string, ProductReview[]> = {
  'obsidian-monolith-hoodie': [
    {
      id: 'rev-1',
      productId: 'obsidian-monolith-hoodie',
      userId: 'seed-user-1',
      authorName: 'Aarav Mehta',
      rating: 5,
      title: 'Sculptural weight unlike anything else',
      comment: 'The 500GSM fleece holds the hood silhouette effortlessly. Fits true to oversized luxury proportions.',
    },
    {
      id: 'rev-2',
      productId: 'obsidian-monolith-hoodie',
      userId: 'seed-user-2',
      authorName: 'Rhea Kapoor',
      rating: 5,
      title: 'Atelier quality finishing',
      comment: 'Zero loose threads, matte metal aglets feel substantial, and the 3D preview matched the drape 1:1.',
    },
  ],
  'kinetic-bone-boxy-tee': [
    {
      id: 'rev-3',
      productId: 'kinetic-bone-boxy-tee',
      userId: 'seed-user-3',
      authorName: 'Kabir Sen',
      rating: 5,
      title: 'Perfect boxy collar',
      comment: 'Thick collar rib does not sag after washes. Warm bone shade pairs cleanly with black cargos.',
    },
  ],
};
