# NammaPark Bengaluru — Firestore Security Spec

## Data Invariants
1. A user profile at `/users/{uid}` is readable and writable only by its verified owner or an admin; `roleName` is locked to `CUSTOMER` on creation and immutable by non-admins.
2. Shared bay availability at `/slotStates/{slotKey}` contains zero PII (no email, phone, name, or vehicle plate) and must be queried with `visibility == 'SHARED_BAY'`.
3. Every slot booking must atomically create `/bookings/{bookingId}` and set `/slotStates/{slotKey}` to `status: 'RESERVED'` in the same Firestore transaction (`existsAfter` / `getAfter`).
4. Double-booking is blocked at the rules layer: a slot transition to `RESERVED` is allowed only if the slot does not exist yet or currently has `status == 'AVAILABLE'`.
5. Only the verified owner (`bookedByUid == request.auth.uid`) or an admin can cancel a booking and release the slot back to `AVAILABLE`.
6. Terminal booking states (`CANCELLED`, `COMPLETED`) are immutable for non-admins.
7. All `createdAt` / `updatedAt` timestamps must match `request.time`.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Self-assigned Admin**: Creating `/users/u1` with `roleName: "ADMIN"`.
2. **Role Escalation Update**: Updating `/users/u1` changing `roleName` from `"CUSTOMER"` to `"ADMIN"`.
3. **Cross-user PII Read**: User `u2` reading `/users/u1` or `/bookings/b1` owned by `u1`.
4. **Unverified Admin Email Spoof**: Request with `token.email == "poorvikair80@gmail.com"` and `email_verified: false`.
5. **Blanket Booking List**: Querying `/bookings` without `where('userId', '==', uid)`.
6. **Phantom Slot Block**: Creating `/slotStates/loc_4_slot_TW-01` with `status: "RESERVED"` without atomically creating `/bookings/{bookingId}`.
7. **Double-Booking Overwrite**: Updating `/slotStates/loc_4_slot_TW-01` when `existing().status == "RESERVED"` as a second user `u2`.
8. **Unauthorized Slot Release**: User `u2` updating `slotStates` where `existing().bookedByUid == "u1"` back to `"AVAILABLE"`.
9. **Shadow Field Injection**: Creating a booking with an extra undeclared field `"isVerified": true`.
10. **ID Poisoning**: Creating `/slotStates/<200-char junk string>` or `/bookings/bad$id`.
11. **Timestamp Spoofing**: Creating a booking with a client-supplied past `createdAt` != `request.time`.
12. **Terminal State Resurrection**: User `u1` updating a `"CANCELLED"` booking back to `"CONFIRMED"`.
