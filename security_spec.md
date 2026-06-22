# Security Specification

## Data Invariants
1. `access_codes` can only be read (listed), created, updated, or deleted by an admin.
2. An admin is a user whose uid exists in the `admins` collection.

## The Dirty Dozen Payloads
1. Unauthorized Read: Unauthenticated user attempts to list `access_codes`.
2. Unauthorized Read: Authenticated non-admin attempts to list `access_codes`.
3. Unauthorized Create: Authenticated non-admin attempts to create an `access_code`.
4. Unauthorized Update: Authenticated non-admin attempts to update an `access_code`.
5. Unauthorized Delete: Authenticated non-admin attempts to delete an `access_code`.
6. Shadow Field: Admin attempts to create `access_code` with an invalid extra field.
7. Type Poisoning: Admin attempts to update `access_code.uses` with a string instead of number.
8. Type Poisoning: Admin attempts to create `access_code` with `active` as string instead of boolean.
9. ID Mismatch: Admin attempts to create `access_code` with `code` not matching document ID.
10. System Field Tampering: Admin attempts to update `createdAt` field after creation.
11. Size Violation: Admin attempts to create `access_code` with `code` > 128 characters.
12. Unverified Email Spoofing: User tries to authenticate with an unverified email (assuming verified email is required).

## Test Runner
We will construct `firestore.rules.test.ts` to assert all the above scenarios return denied or allow correctly.

