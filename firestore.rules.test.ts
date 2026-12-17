/**
 * Adversarial Firestore Security Rules Verification Spec
 * Covers all 12 Dirty Dozen payloads against RYVEX Eight Pillars rules.
 */
export const dirtyDozenSecurityCases = [
  { name: 'Unauthenticated product create', path: 'products/bad-item', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Non-admin price tamper', path: 'products/obsidian-hoodie', op: 'update', expect: 'PERMISSION_DENIED' },
  { name: 'Shadow field role escalation on user profile', path: 'users/user123', op: 'create', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read', path: 'users/victimUid', op: 'get', expect: 'PERMISSION_DENIED' },
  { name: 'Unscoped orders list query', path: 'orders', op: 'list', expect: 'PERMISSION_DENIED' },
  { name: 'Order spoof with foreign userId', path: 'orders/ord999', op: 'create', payload: { userId: 'victimUid' }, expect: 'PERMISSION_DENIED' },
  { name: 'Forged createdAt timestamp', path: 'orders/ord998', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoof', path: 'products/spoof', op: 'create', auth: { email: 'ryvexmayank@gmail.com', email_verified: false }, expect: 'PERMISSION_DENIED' },
  { name: 'Oversized document ID poisoning', path: `products/${'a'.repeat(500)}`, op: 'get', expect: 'PERMISSION_DENIED' },
  { name: 'Orphaned review for missing product', path: 'products/nonexistent/reviews/rev1', op: 'create', expect: 'PERMISSION_DENIED' },
  { name: 'Coupon list scraping by shopper', path: 'coupons', op: 'list', expect: 'PERMISSION_DENIED' },
  { name: 'Shopper altering order status to DELIVERED', path: 'orders/ord123', op: 'update', payload: { status: 'DELIVERED' }, expect: 'PERMISSION_DENIED' },
];
