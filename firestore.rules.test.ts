// Security Rules Specification Matrix for /users/{userId}
// Used alongside @firebase/eslint-plugin-security-rules validation and security_spec.md

export interface DirtyDozenCase {
  id: string;
  actorUid: string | null;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expectedResult: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: '1_unauth_get',
    actorUid: null,
    targetPath: '/users/userA',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '2_cross_user_get',
    actorUid: 'userB',
    targetPath: '/users/userA',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '3_list_users_collection',
    actorUid: 'userA',
    targetPath: '/users',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '4_spoofed_uid_create',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'create',
    payload: { uid: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '5_ghost_field_shadow_write',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'create',
    payload: { uid: 'userA', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '6_forged_created_at',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'create',
    payload: { uid: 'userA', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '7_invalid_doc_id_poisoning',
    actorUid: 'userA',
    targetPath: `/users/${'a'.repeat(200)}`,
    operation: 'create',
    payload: { uid: 'a'.repeat(200) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '8_mutate_immutable_uid_and_created_at',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'update',
    payload: { uid: 'userB', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '9_unlocked_cars_type_or_size_poisoning',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'update',
    payload: { unlockedCars: [123] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '10_username_length_bypass',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'update',
    payload: { username: 'x'.repeat(120) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '11_missing_server_timestamp_on_update',
    actorUid: 'userA',
    targetPath: '/users/userA',
    operation: 'update',
    payload: { updatedAt: '2026-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '12_cross_user_delete',
    actorUid: 'userB',
    targetPath: '/users/userA',
    operation: 'delete',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '13_unauth_list_leaderboard',
    actorUid: null,
    targetPath: '/leaderboard',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '14_cross_user_write_leaderboard',
    actorUid: 'userB',
    targetPath: '/leaderboard/userA',
    operation: 'create',
    payload: { uid: 'userA', rating: 88 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '15_leaderboard_pii_or_ghost_field',
    actorUid: 'userA',
    targetPath: '/leaderboard/userA',
    operation: 'create',
    payload: { uid: 'userA', email: 'leak@test.com', rating: 50 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: '16_leaderboard_rating_overflow',
    actorUid: 'userA',
    targetPath: '/leaderboard/userA',
    operation: 'update',
    payload: { uid: 'userA', rating: 150 },
    expectedResult: 'PERMISSION_DENIED',
  },
];
