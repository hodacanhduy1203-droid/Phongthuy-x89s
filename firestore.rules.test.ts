import * as fs from 'fs';
import { describe, it, beforeAll, beforeEach, afterAll } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'remixed-project-id',
    firestore: {
      rules: fs.readFileSync('DRAFT_firestore.rules', 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Firestore Security Rules', () => {
  describe('access_codes collection', () => {
    it('1. Unauthorized Read: Unauthenticated user attempts to list access_codes', async () => {
      const unauthedDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDocs(collection(unauthedDb, 'access_codes')));
    });

    it('2. Unauthorized Read: Authenticated non-admin attempts to list access_codes', async () => {
      // Bob is authd but not admin
      const bobDb = testEnv.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
      await assertFails(getDocs(collection(bobDb, 'access_codes')));
    });

    it('3. Unauthorized Create: Authenticated non-admin attempts to create an access_code', async () => {
      const bobDb = testEnv.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
      await assertFails(setDoc(doc(bobDb, 'access_codes', 'code1'), {
        code: 'code1',
        active: true,
        owner: 'bob',
        uses: 0,
        createdAt: serverTimestamp()
      }));
    });

    it('4. Unauthorized Update: Authenticated non-admin attempts to update an access_code', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), 'access_codes', 'code1'), {
          code: 'code1',
          active: true,
          owner: 'admin',
          uses: 0,
          createdAt: serverTimestamp()
        });
      });

      const bobDb = testEnv.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
      await assertFails(updateDoc(doc(bobDb, 'access_codes', 'code1'), { active: false }));
    });

    it('5. Unauthorized Delete: Authenticated non-admin attempts to delete an access_code', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), 'access_codes', 'code1'), { code: 'code1', active: true, owner: 'admin', uses: 0, createdAt: serverTimestamp() });
      });

      const bobDb = testEnv.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
      await assertFails(deleteDoc(doc(bobDb, 'access_codes', 'code1')));
    });

    it('6. Shadow Field: Admin attempts to create access_code with an invalid extra field', async () => {
      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertFails(setDoc(doc(adminDb, 'access_codes', 'code1'), {
        code: 'code1',
        active: true,
        owner: 'admin',
        uses: 0,
        createdAt: serverTimestamp(),
        extraField: 'hacker'
      }));
    });

    it('7. Type Poisoning: Admin attempts to update access_code.uses with a string instead of number', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), 'access_codes', 'code1'), {
          code: 'code1',
          active: true,
          owner: 'admin',
          uses: 0,
          createdAt: serverTimestamp()
        });
      });

      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertFails(updateDoc(doc(adminDb, 'access_codes', 'code1'), { uses: '1' }));
    });

    it('8. Type Poisoning: Admin attempts to create access_code with active as string instead of boolean', async () => {
      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertFails(setDoc(doc(adminDb, 'access_codes', 'code1'), {
        code: 'code1',
        active: 'true',
        owner: 'admin',
        uses: 0,
        createdAt: serverTimestamp()
      }));
    });

    it('9. ID Mismatch: Admin attempts to create access_code with code not matching document ID', async () => {
      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertFails(setDoc(doc(adminDb, 'access_codes', 'diff_id'), {
        code: 'code1',
        active: true,
        owner: 'admin',
        uses: 0,
        createdAt: serverTimestamp()
      }));
    });

    it('10. System Field Tampering: Admin attempts to update createdAt field after creation', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), 'access_codes', 'code1'), {
          code: 'code1',
          active: true,
          owner: 'admin',
          uses: 0,
          createdAt: serverTimestamp()
        });
      });

      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertFails(updateDoc(doc(adminDb, 'access_codes', 'code1'), { createdAt: serverTimestamp() }));
    });

    it('11. Size Violation: Admin attempts to create access_code with code > 128 characters', async () => {
      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      const longCode = 'a'.repeat(129);
      await assertFails(setDoc(doc(adminDb, 'access_codes', longCode), {
        code: longCode,
        active: true,
        owner: 'admin',
        uses: 0,
        createdAt: serverTimestamp()
      }));
    });

    it('12. Unverified Email Spoofing: User tries to authenticate with an unverified email', async () => {
      const spoofDb = testEnv.authenticatedContext('spoof', { email: 'hodacanhduy1203@gmail.com', email_verified: false }).firestore();
      await assertFails(getDocs(collection(spoofDb, 'access_codes')));
    });

    it('Allows admin to create and list codes correctly', async () => {
      const adminDb = testEnv.authenticatedContext('admin', { email: 'hodacanhduy1203@gmail.com', email_verified: true }).firestore();
      await assertSucceeds(setDoc(doc(adminDb, 'access_codes', 'code1'), {
        code: 'code1',
        active: true,
        owner: 'admin',
        uses: 0,
        createdAt: serverTimestamp()
      }));
      await assertSucceeds(getDocs(collection(adminDb, 'access_codes')));
    });
  });
});
