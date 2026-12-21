/**
 * Dirty Dozen Security Rule Verification Matrix for TaamNgan Firestore Rules.
 * Validates that every adversarial payload in security_spec.md violates the
 * hardened Firestore security rules and yields PERMISSION_DENIED.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated List Scrape',
    collectionPath: '/workItems',
    operation: 'list',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn() && resource.data.ownerId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Cross-Tenant PII Read',
    collectionPath: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId)',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    collectionPath: '/projects/proj_1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: false },
    payload: { ownerId: 'userA', name: 'Test Project' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser()',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    collectionPath: '/workItems/item_1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', title: 'Spoofed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'data.ownerId == request.auth.uid in isValidWorkItem()',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Create',
    collectionPath: '/projects/proj_shadow',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', name: 'Legit', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly([...]) in isValidProject()',
  },
  {
    id: 6,
    name: 'Shadow Field Injection on Update',
    collectionPath: '/workItems/item_1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { status: 'done', ghostFlag: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().diff(existing()).affectedKeys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'Orphan / Foreign Project Link',
    collectionPath: '/workItems/item_foreign',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', projectId: 'project_owned_by_userB' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'hasValidProjectOwnership(incoming().projectId)',
  },
  {
    id: 8,
    name: 'ID Poisoning',
    collectionPath: '/projects/bad$id..injection',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', name: 'Poison' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(projectId)',
  },
  {
    id: 9,
    name: 'Value Poisoning (Invalid Type / Oversized Title)',
    collectionPath: '/workItems/item_1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { title: 'x'.repeat(500), progress: '100' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidWorkItem(incoming()) size & type checks',
  },
  {
    id: 10,
    name: 'Timestamp Spoofing',
    collectionPath: '/projects/proj_time',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 11,
    name: 'Terminal State Bypass on Archived Item',
    collectionPath: '/workItems/item_archived',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { status: 'in_progress' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "existing().status != 'archived'",
  },
  {
    id: 12,
    name: 'Immutable Notification Log Tampering',
    collectionPath: '/notificationLogs/log_1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { deliveryStatus: 'sent' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'allow update: if false;',
  },
];
