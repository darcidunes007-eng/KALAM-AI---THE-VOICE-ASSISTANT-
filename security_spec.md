# KALAM AI Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. A `Conversation` cannot exist without a valid parent `UserProfile` and `userId == request.auth.uid`.
3. A `Message` cannot exist without a valid parent `Conversation` owned by `request.auth.uid`.
4. A `SavedDraft` belongs strictly to `userId == request.auth.uid` and cannot transition backward once marked `ready` unless explicitly edited as `draft` by its owner.
5. `createdAt` and `updatedAt` timestamps must match `request.time`.
6. All document IDs (`userId`, `conversationId`, `messageId`, `draftId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read of `/users/user123` -> PERMISSION_DENIED
2. Cross-user read of `/users/victimUid/conversations/c1` -> PERMISSION_DENIED
3. Unverified email account creating `/users/uid1` -> PERMISSION_DENIED
4. Shadow field injection (`{ ..., isAdmin: true }`) on `UserProfile` create -> PERMISSION_DENIED
5. Spoofed `userId` (`userId: "otherUser"`) on `Conversation` create -> PERMISSION_DENIED
6. Client-forged timestamp (`createdAt: "2020-01-01"`) on `Message` create -> PERMISSION_DENIED
7. Oversized ID poisoning (`1500-char` `conversationId`) -> PERMISSION_DENIED
8. Oversized text payload (`20000-char` `text`) on `Message` -> PERMISSION_DENIED
9. Invalid role (`role: "system"`) on `Message` -> PERMISSION_DENIED
10. Immutable `uid` / `createdAt` mutation on `UserProfile` update -> PERMISSION_DENIED
11. Orphaned `Message` write under non-existent `Conversation` -> PERMISSION_DENIED
12. Unscoped collection `list` query by non-owner -> PERMISSION_DENIED
