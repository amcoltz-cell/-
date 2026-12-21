# Security Specification & Dirty Dozen Threat Model

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Workspace Data)**: Every document in `users`, `projects`, `workItems`, and `notificationLogs` belongs strictly to one authenticated, email-verified user (`request.auth.token.email_verified == true`). No user may read, list, create, update, or delete another user's records.
2. **Relational Project Integrity**: A `WorkItem` with a non-empty `projectId` can only be created or linked to an existing `Project` document whose `ownerId == request.auth.uid`.
3. **Immutable Audit & Ownership Fields**: `ownerId`, `uid`, and `createdAt` can never change after document creation. `notificationLogs` are strictly append-only (`allow update: if false`).
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update (`sentAt` on log create) must strictly equal `request.time`.
5. **Terminal State Locking**: Once a `Project` or `WorkItem` reaches `status == 'archived'`, no further mutations are permitted.
6. **Strict Schema & Size Caps**: Every string field has an explicit `.size()` limit, document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and all create/update operations reject unexpected "shadow" keys via `hasAll` / `hasOnly` / `affectedKeys().hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated List Scrape**: Unauthenticated client lists `/workItems` -> Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant PII Read**: Authenticated User B reads `/users/{userA}` -> Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/projects/{id}` -> Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User A creates `/workItems/{id}` with `ownerId: "userB"` -> Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection on Create**: User A creates `/projects/{id}` with extra field `isAdmin: true` -> Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection on Update**: User A updates `/workItems/{id}` with extra field `role: "superadmin"` -> Expected: `PERMISSION_DENIED`.
7. **Orphan / Foreign Project Link**: User A creates `/workItems/{id}` referencing User B's `projectId` -> Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: User A creates `/projects/../../bad$id` with invalid characters -> Expected: `PERMISSION_DENIED`.
9. **Value Poisoning (1MB String / Bad Type)**: User A updates `workItems/{id}` setting `progress: "100"` or `title` > 160 chars -> Expected: `PERMISSION_DENIED`.
10. **Timestamp Spoofing**: User A creates `/projects/{id}` with client-supplied past `createdAt` != `request.time` -> Expected: `PERMISSION_DENIED`.
11. **Terminal State Bypass**: User A updates a `WorkItem` whose existing `status` is `'archived'` -> Expected: `PERMISSION_DENIED`.
12. **Immutable Log Tampering**: User A attempts to update an existing `/notificationLogs/{logId}` -> Expected: `PERMISSION_DENIED`.
