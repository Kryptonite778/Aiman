# Phase 0: Payload-First Security TDD Specification

## 1. Data Invariants
1. **Owner-Only Write Invariant**: Only the verified archive owner (`aimansheikh00122@gmail.com` with `email_verified == true` or a registered UID in `/admins/{uid}`) may create, update, or delete documents in `/captures/{captureId}`.
2. **Identity Integrity Invariant**: Every `AstroCapture` document must have `ownerId == request.auth.uid` and `id == captureId` matching `^[a-zA-Z0-9_\-]+$`.
3. **Strict Schema & Volumetric Bounds Invariant**: Every `AstroCapture` write must contain the exact 15 required keys (`id`, `title`, `catalogId`, `constellation`, `category`, `imageUrl`, `thumbnailUrl`, `story`, `telescope`, `location`, `captureDate`, `ownerId`, `isPublic`, `createdAt`, `updatedAt`) with strict string `.size()` bounds and server timestamp enforcement (`createdAt == request.time` on create, `updatedAt == request.time` on create/update).
4. **Secure List Query Invariant**: Any `get` or `list` operation on `/captures/{captureId}` is restricted to documents where `resource.data.isPublic == true` (or the authenticated owner).
5. **Immutable Identity & Creation Timestamp**: During updates to `/captures/{captureId}`, `id`, `ownerId`, and `createdAt` must remain strictly unchanged, and `affectedKeys().hasOnly(...)` must constrain modified fields.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Write**: `auth = null` attempting `create` on `/captures/cap-1`.
2. **Non-Owner Authenticated Write**: `auth = { uid: 'intruder1', email: 'intruder@example.com', email_verified: true }` attempting `create` on `/captures/cap-1`.
3. **Unverified Owner Email Spoof**: `auth = { uid: 'spoof1', email: 'aimansheikh00122@gmail.com', email_verified: false }` attempting `create` on `/captures/cap-1`.
4. **Shadow Field Injection on Create**: Owner attempting `create` with an extra undeclared field `isAdmin: true`.
5. **Owner UID Spoofing**: Owner (`uid: 'aiman1'`) attempting `create` with `ownerId: 'someone-else'`.
6. **Path ID Poisoning**: Owner attempting `create` at `/captures/invalid$id!@#` or where `data.id != captureId`.
7. **Invalid Category Enum**: Owner attempting `create` with `category: 'InvalidCategory'`.
8. **Oversized Title Resource Exhaustion**: Owner attempting `create` with `title` exceeding `140` characters.
9. **Forged Client Timestamp**: Owner attempting `create` with `createdAt` not equal to `request.time`.
10. **Immutable Field Mutation on Update**: Owner attempting `update` that mutates `createdAt` or `ownerId`.
11. **Shadow Field Injection on Update**: Owner attempting `update` that modifies an unapproved key via `affectedKeys()`.
12. **Unbounded List Query on Non-Public Captures**: Visitor attempting `list` on `/captures` without `where('isPublic', '==', true)`.
