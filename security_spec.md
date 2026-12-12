# Xeno Survival Security Specification

## 1. Data Invariants
1. `players/{userId}` documents contain player cloud save state and may only be read or written by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. `leaderboards/{userId}` documents contain strictly non-PII public leaderboard metrics (`uid`, `callsign`, `avatarId`, `isPublic`, `competitiveScore`, `highestCompletedStage`, `overallPower`, `attackPower`, `defensePower`, `strikePower`, `totalKills`, `totalBossesDefeated`, `createdAt`, `updatedAt`).
3. Every `create` sets `createdAt == request.time` and `updatedAt == request.time`.
4. Every `update` preserves immutable `uid`, `createdAt`, and `isPublic`, enforces `updatedAt == request.time`, and restricts modified keys via `affectedKeys().hasOnly(...)`.
5. No user may write under another user's `{userId}` path or inject unvalidated ghost keys.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated write to `/players/userA`.
2. Unverified email (`email_verified: false`) create on `/players/userA`.
3. Cross-user read on `/players/userB` while signed in as `userA`.
4. Cross-user write on `/leaderboards/userB` while signed in as `userA`.
5. Identity spoofing: `userA` writes `/players/userA` with `data.uid = 'userB'`.
6. Ghost field ("Shadow Update") injecting `isAdmin: true` into `/leaderboards/userA`.
7. Oversized ID poisoning: writing to `/players/${'a'.repeat(300)}`.
8. Oversized callsign (`callsign.length > 24`) or invalid `avatarId` characters (`../bad`).
9. Client timestamp tampering (`updatedAt` set to a forged past/future timestamp instead of `request.time`).
10. Immutable field mutation on update: changing `createdAt` or `uid`.
11. Negative or type-poisoned stats (`competitiveScore: -500` or string `"9999"`).
12. Blanket unauthenticated delete on `/players/{userId}` or `/leaderboards/{userId}`.
