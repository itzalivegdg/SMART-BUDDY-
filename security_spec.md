# Campus Buddy Firestore Security Specification

## 1. Data Invariants
1. Every user profile under `/users/{userId}` can only be created with `role == 'student'` unless the caller is a verified administrator, and non-admins cannot escalate their `role`.
2. Private PII (`email`, notification preferences) lives solely in `/users/{userId}` and is readable only by the profile owner or an administrator.
3. All student-owned subcollections (`/users/{userId}/timetables`, `/tasks`, `/notifications`, `/ai_threads`, `/messages`) enforce `userId == request.auth.uid`, valid parent path IDs, and strict key/type/size allowlists.
4. Campus events can only be created or edited by an authenticated organizer or administrator; student registration updates on `/events/{eventId}` are strictly restricted to atomic `registeredCount` (+/-1) + `updatedAt` paired with a matching `/events/{eventId}/registrations/{uid}` document via `existsAfter` / `!existsAfter`.
5. Lost & Found listings (`/lost_found_items`) omit private contact details (`email`, `phone`) and enforce `status == 'open'` on create; claims (`/lost_found_items/{itemId}/claims`) are readable only by the claimant, item reporter (single `get`), or an administrator, and only administrators can approve or reject claims.
6. Official announcements (`/announcements`) can only be created, updated, or deleted by administrators.
7. All `createdAt` and `updatedAt` fields must equal `request.time` (server timestamps) and `createdAt` / `owner` / `userId` / `collegeId` references remain immutable after creation.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Self-Role Escalation**: User creates `/users/uid1` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Profile Role Tampering**: User updates `/users/uid1` changing `role` from `"student"` to `"organizer"` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: Signed-in student `uid2` attempts `get` on `/users/uid1` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field**: User creates a timetable class with an extra `isVerified: true` field -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts to create a Lost & Found item -> `PERMISSION_DENIED`.
6. **Admin Spoof via Unverified Email**: User with admin email string but `email_verified: false` tries to create an announcement -> `PERMISSION_DENIED`.
7. **Orphaned Event Registration**: Student creates `/events/nonexistent/registrations/uid1` -> `PERMISSION_DENIED`.
8. **Registration Count Hijack**: Student updates `/events/ev1` changing `title` or jumping `registeredCount` by +50 -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Reporter updates a `'resolved'` Lost & Found item back to `'open'` -> `PERMISSION_DENIED`.
10. **Unauthorized Claim Approval**: Claimant updates `/lost_found_items/item1/claims/claim1` setting `status: "approved"` -> `PERMISSION_DENIED`.
11. **Oversized ID Poisoning**: User writes `/users/uid1/tasks/<200-char-id>` -> `PERMISSION_DENIED`.
12. **Blanket List Scraping on Private Claims**: Non-admin student queries `list` on `/lost_found_items/item1/claims` without scoping to `claimantId == request.auth.uid` -> `PERMISSION_DENIED`.
