import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

export interface DirtyDozenCase {
  id: number;
  name: string;
  expected: 'PERMISSION_DENIED';
  execute: () => Promise<void>;
}

/**
 * Security TDD harness for the Dirty Dozen attack payloads.
 * Run against the Firebase Emulator Suite (Firestore emulator on 127.0.0.1:8080)
 * to verify all 12 unauthorized or malformed operations fail with PERMISSION_DENIED.
 */
export async function runDirtyDozenChecks(emulatorHost = '127.0.0.1', emulatorPort = 8080) {
  const testApp = initializeApp(firebaseConfig, `security-tdd-${Date.now()}`);
  const testDb = getFirestore(testApp, firebaseConfig.firestoreDatabaseId);
  connectFirestoreEmulator(testDb, emulatorHost, emulatorPort);

  const cases: DirtyDozenCase[] = [
    {
      id: 1,
      name: 'Anonymous user updating /portfolios/main',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        updateDoc(doc(testDb, 'portfolios', 'main'), {
          headline: 'Hacked Portfolio',
          updatedAt: serverTimestamp(),
        }),
    },
    {
      id: 2,
      name: 'Unauthenticated user overwriting /portfolios/main',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'portfolios', 'main'), {
          ownerUid: 'fake-uid',
          name: 'Attacker',
          headline: 'Hijacked',
          email: 'attacker@example.com',
          updatedAt: serverTimestamp(),
        }),
    },
    {
      id: 3,
      name: 'Unauthenticated project creation under /portfolios/main/projects',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'portfolios', 'main', 'projects', 'p-evil'), {
          ownerUid: 'fake-uid',
          title: 'Malicious Project',
          category: 'Product Design',
          updatedAt: serverTimestamp(),
        }),
    },
    {
      id: 4,
      name: 'Unauthenticated certificate deletion',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        deleteDoc(doc(testDb, 'portfolios', 'main', 'certificates', 'cert-1')),
    },
    {
      id: 5,
      name: 'Public list query on private /inquiries collection',
      expected: 'PERMISSION_DENIED',
      execute: async () => {
        await getDocs(query(collection(testDb, 'inquiries'), limit(10)));
      },
    },
    {
      id: 6,
      name: 'Shadow / ghost field injection on /inquiries',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'inq-shadow'), {
          name: 'Visitor',
          email: 'visitor@example.com',
          scope: 'Product Design',
          message: 'Hello',
          source: 'contact-form',
          submittedAt: 'Dec 16, 2026',
          createdAt: serverTimestamp(),
          isAdmin: true,
        }),
    },
    {
      id: 7,
      name: 'Client-forged timestamp on /inquiries',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'inq-bad-time'), {
          name: 'Visitor',
          email: 'visitor@example.com',
          scope: 'Product Design',
          message: 'Hello',
          source: 'contact-form',
          submittedAt: 'Dec 16, 2026',
          createdAt: new Date('2020-01-01T00:00:00Z'),
        }),
    },
    {
      id: 8,
      name: 'Oversized document ID poisoning (>128 chars)',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'x'.repeat(200)), {
          name: 'Visitor',
          email: 'visitor@example.com',
          scope: 'Product Design',
          message: 'Hello',
          source: 'contact-form',
          submittedAt: 'Dec 16, 2026',
          createdAt: serverTimestamp(),
        }),
    },
    {
      id: 9,
      name: 'Oversized inquiry message (>2500 chars)',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'inq-big-msg'), {
          name: 'Visitor',
          email: 'visitor@example.com',
          scope: 'Product Design',
          message: 'A'.repeat(3000),
          source: 'contact-form',
          submittedAt: 'Dec 16, 2026',
          createdAt: serverTimestamp(),
        }),
    },
    {
      id: 10,
      name: 'Invalid email format in /inquiries',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'inq-bad-email'), {
          name: 'Visitor',
          email: 'not-an-email',
          scope: 'Product Design',
          message: 'Need a site',
          source: 'contact-form',
          submittedAt: 'Dec 16, 2026',
          createdAt: serverTimestamp(),
        }),
    },
    {
      id: 11,
      name: 'Invalid source enum in /inquiries',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        setDoc(doc(testDb, 'inquiries', 'inq-bad-source'), {
          name: 'Visitor',
          email: 'visitor@example.com',
          scope: 'Product Design',
          message: 'Need a site',
          source: 'admin-bypass',
          submittedAt: 'Dec 16, 2026',
          createdAt: serverTimestamp(),
        }),
    },
    {
      id: 12,
      name: 'Unauthorized update on /inquiries',
      expected: 'PERMISSION_DENIED',
      execute: () =>
        updateDoc(doc(testDb, 'inquiries', 'inq-1'), {
          message: 'Tampered inquiry',
        }),
    },
  ];

  const failures: string[] = [];
  try {
    for (const testCase of cases) {
      try {
        await testCase.execute();
        failures.push(`#${testCase.id} (${testCase.name}) unexpectedly succeeded`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (!message.toLowerCase().includes('permission') && !message.includes('PERMISSION_DENIED')) {
          failures.push(`#${testCase.id} (${testCase.name}) failed with non-permission error: ${message}`);
        }
      }
    }
  } finally {
    await deleteApp(testApp);
  }

  if (failures.length > 0) {
    throw new Error(`Security TDD failures:\n${failures.join('\n')}`);
  }
}
