# Personal Routine OS — Security Specification (Phase 0)

## Data Invariants
1. **Strict Single-Tenant Per-User Isolation**: Every user's profile (`/users/{userId}`) and all subcollections (`routines`, `blocks`, `tasks`, `habits`, `habitLogs`, `notes`, `goals`, `events`, `healthLogs`) are readable and writable ONLY when `request.auth != null && request.auth.uid == userId`.
2. **Verified Email Requirement**: All create, update, and delete operations require `request.auth.token.email_verified == true`.
3. **Master Gate Parent Existence**: No subcollection record may be created or updated unless `/users/{userId}` exists.
4. **Immutable Ownership & Timestamps**: `uid` / `userId`, `id`, and `createdAt` can never be mutated after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Strict Key Allowlists & Volumetric Caps**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, bounded array sizes, and explicit `.size()` caps on every string field.

## The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get` on `/users/userA`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts `create` on `/users/userA`.
3. **Shadow Field Injection**: User A creates `/users/userA/routines/r1` with extra ghost field `isAdmin: true`.
4. **Ownership Spoofing**: User A creates `/users/userA/tasks/t1` with `userId: "userB"`.
5. **Orphaned Subcollection Write**: User A creates `/users/userA/routines/r1` before `/users/userA` exists.
6. **ID Poisoning**: User A writes `/users/userA/tasks/../../etc/passwd` or a 200-char ID.
7. **Client Timestamp Forgery**: User A creates a note with client-supplied `createdAt` instead of `serverTimestamp()`.
8. **Immutable Field Tampering**: User A updates `/users/userA/tasks/t1` attempting to change `createdAt` or `userId`.
9. **Oversized String Denial-of-Wallet**: User A creates a task with a 10,000-character `title`.
10. **Unbounded Array Injection**: User A creates a task with 50 items in `tags` (max is 10).
11. **Invalid Array Element Type**: User A creates a block with `daysOfWeek: ["Monday"]` instead of numbers.
12. **Blanket List Query Scraping**: User B attempts `list` on `/users/userA/notes`.
