# Security Specification — GP Legacy Firestore Rules

## Data Invariants
1. Cada documento em `/users/{userId}` pertence exclusivamente ao usuário autenticado cujo `request.auth.uid == userId`.
2. Nenhum usuário (autenticado ou anônimo) pode ler, listar, criar, atualizar ou excluir o documento de outro usuário.
3. O campo `uid` no payload deve ser idêntico a `userId` e imutável após a criação.
4. O campo `createdAt` deve ser `request.time` na criação e imutável em atualizações; `updatedAt` deve sempre ser `request.time`.
5. Campos fantasmas ("shadow fields") e chaves não declaradas no blueprint são rejeitados por `hasAll` + `hasOnly` + `affectedKeys().hasOnly(...)`.
6. O array `unlockedCars` é estritamente limitado a no máximo 100 itens com validação de tipo/tamanho do primeiro elemento.
7. Listagens da coleção `users` (`allow list`) são totalmente proibidas para evitar enumeração de e-mails e dados pessoais.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/userA`: MUST FAIL (`PERMISSION_DENIED`).
2. Authenticated `userB` reading `/users/userA`: MUST FAIL (`PERMISSION_DENIED`).
3. Authenticated `userA` listing `/users`: MUST FAIL (`PERMISSION_DENIED`).
4. Create `/users/userA` with spoofed `uid: "userB"`: MUST FAIL (`PERMISSION_DENIED`).
5. Create `/users/userA` with ghost field `{ isAdmin: true }`: MUST FAIL (`PERMISSION_DENIED`).
6. Create `/users/userA` with forged client `createdAt` instead of `request.time`: MUST FAIL (`PERMISSION_DENIED`).
7. Create `/users/userA` with invalid oversized documentId (>128 chars or `../`): MUST FAIL (`PERMISSION_DENIED`).
8. Update `/users/userA` attempting to mutate `uid` or `createdAt`: MUST FAIL (`PERMISSION_DENIED`).
9. Update `/users/userA` with `unlockedCars` containing > 100 items or non-string first element `[123]`: MUST FAIL (`PERMISSION_DENIED`).
10. Update `/users/userA` with `username` > 40 chars or empty `""`: MUST FAIL (`PERMISSION_DENIED`).
11. Update `/users/userA` without updating `updatedAt` to `request.time`: MUST FAIL (`PERMISSION_DENIED`).
12. Delete `/users/userA` by authenticated `userB`: MUST FAIL (`PERMISSION_DENIED`).
13. Unauthenticated list or get on `/leaderboard`: MUST FAIL (`PERMISSION_DENIED`).
14. Authenticated `userB` creating or updating `/leaderboard/userA`: MUST FAIL (`PERMISSION_DENIED`).
15. Create `/leaderboard/userA` with PII (`email`) or ghost fields (`isAdmin`): MUST FAIL (`PERMISSION_DENIED`).
16. Create `/leaderboard/userA` with out-of-range `rating: 150`: MUST FAIL (`PERMISSION_DENIED`).

## Leaderboard Data Invariants (`/leaderboard/{entryId}`)
1. Somente usuários autenticados (`request.auth != null`) podem listar ou ler documentos de `/leaderboard`. Convidados utilizam exclusivamente dados simulados locais.
2. Cada usuário autenticado só pode criar, atualizar ou excluir o próprio registro onde `request.auth.uid == entryId` e `incoming().uid == entryId`.
3. Nenhum dado pessoal (como `email`) é permitido em `/leaderboard`; todos os campos e limites numéricos/textuais são estritamente validados por `isValidLeaderboardEntry`.
4. `updatedAt` deve sempre corresponder a `request.time`.

