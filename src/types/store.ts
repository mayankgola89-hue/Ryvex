export type CategorySlug =
  | 'MEN'
  | 'WOMEN'
  | 'UNISEX'
  | 'STREETWEAR'
  | 'OVERSIZED'
  | 'HOODIES';

export type GarmentModelType = 'hoodie' | 'tee' | 'bomber' | 'trousers';

export type GarmentSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  category: CategorySlug;
  priceInr: number;
  compareAtPriceInr?: number;
  stock: number;
  sizes: GarmentSize[];
  colors: string[];
  images: string[];
  modelType: GarmentModelType;
  primaryColorHex: string;
  isNewArrival: boolean;
  isBestseller: boolean;
  ratingAvg: number;
  reviewCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditorialCollection {
  id: string;
  slug: CategorySlug;
  title: string;
  caption: string;
  imageUrl: string;
  sortOrder: number;
  featured: boolean;
}

export interface Coupon {
  code: string;
  discountPercent: number;
  maxDiscountInr: number;
  minOrderInr: number;
  active: boolean;
}

export interface SiteConfig {
  heroTitle: string;
  heroSubtitle: string;
  heroBannerUrl: string;
  campaignHeadline: string;
  campaignSubcopy: string;
  campaignImageUrl: string;
  announcementText?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  wishlistIds: string[];
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  priceInr: number;
  size: GarmentSize;
  color: string;
  quantity: number;
}

export type OrderStatus = 'PLACED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  pinCode: string;
  itemsCount: number;
  itemsSummary: string[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  couponCode?: string;
  paymentMethod: 'RAZORPAY' | 'COD';
  paymentStatus: 'PENDING' | 'VERIFIED' | 'COD_DUE' | 'FAILED';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: OrderStatus;
  trackingCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt?: unknown;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'NEW' | 'RESOLVED';
  createdAt?: unknown;
}
