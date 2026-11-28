/**
 * Phase 0: Dirty Dozen Adversarial Security Rules Test Suite
 * Verifies all 12 attack vectors against `/captures/{captureId}` and `/admins/{adminId}` return PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  auth: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on /captures/cap-1',
    auth: null,
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Authenticated non-owner create on /captures/cap-1',
    auth: { uid: 'user-2', email: 'visitor@example.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', ownerId: 'user-2' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified owner email spoof create on /captures/cap-1',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: false },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', ownerId: 'aiman-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection (extra ghost field) on create',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', ownerId: 'aiman-uid', ghostField: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing (mismatched ownerId) on create',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', ownerId: 'other-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID poisoning (payload id does not match path captureId)',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-999', title: 'M31', ownerId: 'aiman-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid category enum value',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', category: 'UnknownType', ownerId: 'aiman-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Title exceeding 140 char maxLength boundary',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'A'.repeat(200), ownerId: 'aiman-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Forged client createdAt timestamp on create',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'create',
    path: '/captures/cap-1',
    payload: { id: 'cap-1', title: 'M31', createdAt: '1999-01-01T00:00:00Z', ownerId: 'aiman-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Mutating immutable ownerId or createdAt on update',
    auth: { uid: 'aiman-uid', email: 'aimansheikh00122@gmail.com', email_verified: true },
    operation: 'update',
    path: '/captures/cap-1',
    payload: { ownerId: 'hijacked-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Self-assigning admin privilege in /admins/{adminId}',
    auth: { uid: 'user-2', email: 'visitor@example.com', email_verified: true },
    operation: 'create',
    path: '/admins/user-2',
    payload: { uid: 'user-2' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Reading private draft capture as non-owner',
    auth: null,
    operation: 'get',
    path: '/captures/private-cap',
    expectedResult: 'PERMISSION_DENIED',
  },
];
