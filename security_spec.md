# RYVEX Security Specification

## Data Invariants
1. Only verified admins (`ryvexmayank@gmail.com` with `email_verified == true` or documents in `/admins/{uid}`) may create, update, or delete products, collections, coupons, or site configuration.
2. Customers may only read and write their own `/users/{userId}` profile and `/orders/{orderId}` records (`userId == request.auth.uid`), preventing cross-user PII leakage.
3. Order creation requires `request.auth.uid == incoming().userId`, valid INR pricing totals (`>= 0`), and `status` starting as `PLACED`. Non-admins cannot transition an order once it reaches `DELIVERED` or `CANCELLED`, nor modify `paymentStatus` to `VERIFIED` after creation.
4. Subcollection `/products/{productId}/reviews/{reviewId}` enforces parent product existence via `exists(...)` and locks authorship to `request.auth.uid`.
5. Every document ID path variable is bounded (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), every string enforces `.size()`, and every array enforces `.size() <= MAX`.

## Adversarial Test Cases ("Dirty Dozen")
1. Unauthenticated product creation (`POST /products/hacked`) -> `PERMISSION_DENIED`
2. Authenticated non-admin product price tamper (`UPDATE /products/obsidian-hoodie`) -> `PERMISSION_DENIED`
3. Shadow field injection on user profile (`isAdmin: true`) -> `PERMISSION_DENIED`
4. Cross-user profile read (`GET /users/other_uid`) -> `PERMISSION_DENIED`
5. Blanket orders list query without `userId` filter -> `PERMISSION_DENIED`
6. Spoofed order creation with someone else's `userId` -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp backdated to 2020 -> `PERMISSION_DENIED`
8. Unverified email spoofing admin email -> `PERMISSION_DENIED`
9. Oversized 10KB document ID poisoning -> `PERMISSION_DENIED`
10. Orphaned review on non-existent productId -> `PERMISSION_DENIED`
11. Coupon list scraping by non-admin -> `PERMISSION_DENIED`
12. Non-admin modifying order status to `DELIVERED` -> `PERMISSION_DENIED`
