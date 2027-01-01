# Raimei

Raimei is the smartphone PWA and club-assistant project being rebuilt on the existing Firebase project `light-65413`.

## Source layout

| Path | Responsibility |
|---|---|
| `raimei-app/` | Smartphone PWA client (vanilla JavaScript) |
| `raimei-gateway/` | Cloudflare Worker Gateway and selected Workers AI integration |
| `firebase/` | Single Firebase source of truth: Firestore Rules, schema, indexes, setup scripts and Emulator tests |
| `docs/architecture/` | Architecture and implementation plans |
| `RAIMEI_HANDOFFS/` | Task checkpoints for parallel development |
| `index.html`, `admin.html` | Existing root-level web entry paths; keep their paths stable unless deployment routing is reviewed |

## Firebase

- Target: existing Firebase project `light-65413`, Spark plan.
- Canonical Firestore Rules: [`firebase/firestore.rules`](firebase/firestore.rules).
- Setup and manual replacement guide: [`firebase/README_SETUP_JA.md`](firebase/README_SETUP_JA.md).
- Current Firebase progress: [`RAIMEI_FIREBASE_STATUS.md`](RAIMEI_FIREBASE_STATUS.md).
- Rules rebuild task: [PR #10](https://github.com/yakyouoranami723-cmd/light-only/pull/10).

The Rules file is a complete replacement candidate. Existing Auth users, documents, old collections and Storage objects are retained; no legacy data migration is performed. Before any production Rules publication, save a rollback copy of the currently published Rules and review the Emulator evidence. CI does not publish Firebase Rules.

## Development constraints

- Runtime target is iPhone Safari / Home Screen PWA; Chromebook is development-only.
- Frontend remains vanilla JS; no React or Xcode requirement.
- The selected AI model remains `@cf/google/gemma-4-26b-a4b-it`.
- Live Worker deployment, AI activation, Pages publication, production Rules publication and PR merge require separate review and authorization.
