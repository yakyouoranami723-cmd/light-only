Static checks prepared for this package:
- firebase.json and firestore.indexes.json are valid JSON.
- schema/manifest.json is valid JSON.
- bootstrap scripts fail closed unless the target project is explicitly double-confirmed and is not light-65413.
- bootstrap script aborts if the database has any root collections, and does not import or delete legacy data.
- Firestore Rules Emulator tests are authored in tests/firestore.rules.test.mjs.
- GitHub Actions workflow is intended to run the emulator test suite under Node 24.

The Firestore Rules Emulator suite has not been run in the current authoring container; a green GitHub Actions result is still required before the rules can be treated as verified.
