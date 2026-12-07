# CIVIC CARE Firestore Security Specification

## 1. Data Invariants

1. **Identity Integrity & PII Isolation**: `/users/{userId}` documents contain PII (`email`, `phone`) and may only be read by the document owner (`request.auth.uid == userId`) or a verified administrator. Self-registration strictly forces `role == 'citizen'`.
2. **RBAC Escalation Prevention**: Citizens cannot elevate their own `role` to `'staff'` or `'admin'`. Only verified administrators (bootstrapped admin `syedshahid1507@gmail.com` with `email_verified == true` or users whose `/users/{uid}` role is `'admin'`) may change roles or manage `/staff/{staffId}`.
3. **Complaint Ownership & Immutability**: Citizens can only create complaints with `userId == request.auth.uid`, initial `status == 'submitted'`, `verificationStatus == 'pending'`, and server timestamp `createdAt == request.time`. `userId`, `complaintId`, and `createdAt` are immutable forever.
4. **Action-Based Verified Closure Workflow**:
   - Citizens may ONLY update their own complaint when `status == 'resolved'` to either verify closure (`status == 'verified_closed'`, `verificationStatus == 'verified'`, optional feedback/rating) or request reopening (`status == 'reopened'`, `verificationStatus == 'reopened'`).
   - Municipal Staff & Admins may assign workers, update status, add resolution photos/descriptions, and toggle duplicate flags.
   - Once a complaint reaches terminal state `status == 'verified_closed'`, non-admin updates are strictly rejected.
5. **Relational Sync (Master Gate)**: Subcollection `/complaints/{complaintId}/updates/{updateId}` validates that the parent complaint exists and matches `complaintId`, and enforces `actorId == request.auth.uid`. Updates are append-only (immutable, non-deletable by non-admins).
6. **Notification Scoping**: Users can only read/list notifications where `resource.data.userId == request.auth.uid` (or admin), and can only update `isRead` on their own notifications.
7. **Media Sizing & Compact Docs**: Uploaded photos are compressed and stored in `/complaint_media/{mediaId}` capped at 260,000 characters, keeping `/complaints/{complaintId}` documents small and bounded.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Role Self-Escalation on Create**: Citizen creates `/users/{uid}` with `{ role: "admin" }`.
2. **Role Self-Escalation on Update**: Citizen updates `/users/{uid}` changing `role` from `"citizen"` to `"staff"`.
3. **PII Blanket Read**: Citizen A attempts `get` or `list` on `/users/{citizenB}`.
4. **Shadow / Ghost Field Injection**: Citizen submits `/complaints/CC-999` with an extra undeclared field `{ isApprovedByMayor: true }`.
5. **Identity Spoofing on Complaint**: Citizen A creates a complaint with `userId: "citizenB"`.
6. **State Shortcutting on Create**: Citizen creates a complaint directly with `status: "verified_closed"` or `status: "resolved"`.
7. **Citizen Tampering with Assignment**: Citizen updates their own complaint to change `assignedWorker` or `priority`.
8. **Terminal State Mutation**: Staff attempts to edit a complaint whose existing `status == "verified_closed"`.
9. **Client Timestamp Forgery**: Citizen creates a complaint with a backdated `createdAt` != `request.time`.
10. **Path Variable ID Poisoning**: Attacker writes to `/complaints/bad$$id..with/spaces` or a 200-char ID.
11. **Unverified Admin Email Spoofing**: Account with `email == "syedshahid1507@gmail.com"` and `email_verified == false` attempts admin write.
12. **Cross-User Notification Scraping**: Citizen A attempts `list` on `/notifications` without scoping to `userId == request.auth.uid` or attempts to read Citizen B's notification.
