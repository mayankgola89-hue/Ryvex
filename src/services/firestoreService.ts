import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_SITE_CONFIG,
  SEED_COLLECTIONS,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../data/seedCatalog';
import type {
  ContactMessageRecord,
  Coupon,
  EditorialCollection,
  OrderRecord,
  OrderStatus,
  Product,
  ProductReview,
  SiteConfig,
  UserProfile,
} from '../types/store';

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return SEED_PRODUCTS;
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
  } catch (error) {
    console.warn('Using bundled catalog fallback while Firestore products populate:', error);
    return SEED_PRODUCTS;
  }
}

export async function fetchCollections(): Promise<EditorialCollection[]> {
  try {
    const q = query(collection(db, 'collections'), orderBy('sortOrder', 'asc'), limit(12));
    const snap = await getDocs(q);
    if (snap.empty) return SEED_COLLECTIONS;
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EditorialCollection, 'id'>),
    }));
  } catch {
    return SEED_COLLECTIONS;
  }
}

export async function fetchSiteConfig(): Promise<SiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (!snap.exists()) return DEFAULT_SITE_CONFIG;
    return snap.data() as SiteConfig;
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export async function validateCouponCode(rawCode: string): Promise<Coupon | null> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code || code.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (snap.exists()) {
      const coupon = snap.data() as Coupon;
      return coupon.active ? coupon : null;
    }
  } catch {
    // Fallback check against baseline codes if not yet seeded in Firestore
  }
  const localMatch = SEED_COUPONS.find((c) => c.code === code && c.active);
  return localMatch || null;
}

export async function fetchProductReviews(productId: string): Promise<ProductReview[]> {
  const path = `products/${productId}/reviews`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) }));
  } catch {
    return [];
  }
}

export async function submitProductReview(
  productId: string,
  payload: { userId: string; authorName: string; rating: number; title: string; comment: string },
): Promise<void> {
  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `products/${productId}/reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'products', productId, 'reviews', reviewId), {
      productId,
      userId: payload.userId,
      authorName: payload.authorName.slice(0, 80),
      rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
      title: payload.title.slice(0, 100),
      comment: payload.comment.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getOrCreateUserProfile(
  uid: string,
  email: string,
  displayName?: string | null,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const newProfile: UserProfile = {
      uid,
      email,
      displayName: (displayName || email.split('@')[0] || 'RYVEX Member').slice(0, 100),
      wishlistIds: [],
    };
    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<Omit<UserProfile, 'uid' | 'email'>>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrderRecord(
  orderData: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      ...orderData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function subscribeNewsletter(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  const subId = `sub_${cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 80)}_${Date.now()}`;
  const path = `newsletter/${subId}`;
  try {
    await setDoc(doc(db, 'newsletter', subId), {
      email: cleanEmail,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `contactMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'contactMessages', msgId), {
      name: payload.name.trim().slice(0, 100),
      email: payload.email.trim().slice(0, 160),
      subject: payload.subject.trim().slice(0, 160),
      message: payload.message.trim().slice(0, 2000),
      status: 'NEW',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- ADMIN OPERATIONS (Guarded by Firestore rules isAdmin()) ---

export async function adminSeedCatalog(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const p of SEED_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), {
        slug: p.slug,
        name: p.name,
        subtitle: p.subtitle,
        description: p.description,
        category: p.category,
        priceInr: p.priceInr,
        compareAtPriceInr: p.compareAtPriceInr ?? p.priceInr,
        stock: p.stock,
        sizes: p.sizes,
        colors: p.colors,
        images: p.images,
        modelType: p.modelType,
        primaryColorHex: p.primaryColorHex,
        isNewArrival: p.isNewArrival,
        isBestseller: p.isBestseller,
        ratingAvg: p.ratingAvg,
        reviewCount: p.reviewCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const c of SEED_COLLECTIONS) {
      batch.set(doc(db, 'collections', c.id), {
        slug: c.slug,
        title: c.title,
        caption: c.caption,
        imageUrl: c.imageUrl,
        sortOrder: c.sortOrder,
        featured: c.featured,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const cp of SEED_COUPONS) {
      batch.set(doc(db, 'coupons', cp.code), {
        ...cp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'siteConfig', 'main'), {
      ...DEFAULT_SITE_CONFIG,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export async function adminUpsertProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const ref = doc(db, 'products', product.id);
    const { id: _id, ...fields } = product;
    if (isNew) {
      await setDoc(ref, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchAllOrders(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  trackingCode?: string,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (trackingCode !== undefined) {
      patch.trackingCode = trackingCode.slice(0, 64);
    }
    await updateDoc(doc(db, 'orders', orderId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchCoupons(): Promise<Coupon[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => d.data() as Coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpsertCoupon(coupon: Coupon, isNew: boolean): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const path = `coupons/${code}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'coupons', code), {
        ...coupon,
        code,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'coupons', code), {
        ...coupon,
        code,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteCoupon(code: string): Promise<void> {
  const path = `coupons/${code}`;
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateSiteConfig(config: SiteConfig): Promise<void> {
  const path = 'siteConfig/main';
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminUpsertCollection(
  col: EditorialCollection,
  isNew: boolean,
): Promise<void> {
  const path = `collections/${col.id}`;
  try {
    const { id: _id, ...fields } = col;
    if (isNew) {
      await setDoc(doc(db, 'collections', col.id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'collections', col.id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchContactMessages(): Promise<ContactMessageRecord[]> {
  const path = 'contactMessages';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContactMessageRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
