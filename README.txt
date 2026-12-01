CONFIGURED EDITION
The Supabase project and vault schema are already provisioned. Do not create another project or run the SQL setup again. Host these files over HTTPS and set the Supabase Authentication URL Configuration Site URL to your actual hosted URL before registering. For local testing use http://localhost:8000 (python -m http.server 8000).

MORNING FIT v2.1 — PRIVATE ACCOUNT EDITION
==========================================
A static, phone-first PWA with Supabase email/password accounts, encrypted workout
storage, and personal routine editing. No npm/build step required.

SETUP (before hosting)
1. Create a project at https://supabase.com/dashboard. Keep your administrator
   credentials private and enable MFA for the Supabase/GitHub admin accounts.
2. In the Supabase SQL Editor, run setup.sql in your project. This creates the
   ciphertext vault table, owner-only policies and revision guard. Ensure the
   Data API is enabled and public schema is exposed. Do not disable RLS.
3. In the project Connect dialog or API settings, copy your project URL and
   PUBLISHABLE key (sb_publishable_... or legacy anon key). Edit config.js:
      window.MF_CONFIG = { url: 'https://YOUR-REF.supabase.co',
                           key: 'YOUR-PUBLISHABLE-KEY' };
   NEVER put a secret, service_role key, database password, or user credentials
   into config.js or your hosted repository. Publishable keys are intended for
   browser clients; database policies enforce access. See:
   https://supabase.com/docs/guides/getting-started/api-keys
4. In Authentication settings, enable email/password sign-in and new signups.
   Set a minimum password length of 12 and keep email confirmation enabled.
   If multiple people will register, configure a custom SMTP provider as needed;
   the default Supabase email service has restrictions and rate limits.
5. Host the app over HTTPS (e.g. GitHub Pages). Upload the contents of this ZIP
   to the repository root, not an extra folder. setup.sql and this README need
   not be hosted. In Settings > Pages, deploy the main branch, root folder.
   Set Authentication > URL Configuration > Site URL to the actual published
   app URL; configure allowed redirect URLs for that address as needed. Never
   publish real user data or backup files to the repository.
6. Open the published site, Create account, confirm the verification email,
   then sign in. Create a long separate encryption passphrase (at least 16
   characters; preferably a randomly generated long passphrase), save it in
   your password manager. On another device sign in and unlock with the same
   passphrase. Each user creates a separate email/password and vault passphrase.
   Sign out to switch accounts. This app does not contain a password-reset UI;
   account recovery can be managed through the authentication provider. Losing
   the vault passphrase means losing access to its encrypted history.
7. TEST with two disposable accounts before recording sensitive data. Save a
   routine and workout for account A, tap Settings > Sync now, wait for Synced.
   Sign out, create account B, verify that A's data is absent. Sign back into A
   on another device and verify its records. Test wrong-passphrase rejection,
   manual and guided routines, and sync conflict resolution. Confirm RLS with
   direct authenticated API tests: A cannot select/update B's vault, B cannot
   insert A's vault, unauthenticated access is denied. Test offline behavior on
   the real phone. See https://supabase.com/docs/guides/database/postgres/row-level-security
8. Install on iPhone: Safari > Share > Add to Home Screen. Android: Chrome menu
   > Install app or Add to Home screen. Installation requires HTTPS; the app
   must be configured to sign in. Opening index.html directly is not sufficient.

ROUTINES
- The original four routines and Sunday active recovery remain available to all
  accounts as starter templates. Each account has its own weekly plan.
- Schedule > Routine library > + Create: enter title, focus, five exercises,
  instructions, target reps or seconds, and an optional matching illustration.
  Choose an existing exercise to fill its fields or enter your own. Use arrows
  to reorder. If no illustration matches, choose No illustration.
- Duplicate/customize an existing routine or edit/archive a custom routine.
  Assign the routine to any weekday via Personal weekly plan, or use it once.
- Custom routines use the same 15-minute structure: 2 min warm-up, two rounds
  of five 1-minute exercise/rest slots, 3 min cooldown. Intervals are configurable
  per account (default 40/20). A seconds target is capped by the exercise slot
  during guided mode. Use smaller targets and extra rests if necessary.
- Editing creates a new routine revision; historical logs and progress for the
  old revision remain intact under the archived routine. Archived routines do
  not appear in the active library. Progress charts for revisions are separate.
- Logs, settings, custom routines and weekly plans are part of the encrypted
  vault. Settings > export/restore JSON supports importing a v1 backup, too.

ENCRYPTION AND PRIVACY
- Supabase Auth handles email/password authentication; the app does not store
  plaintext passwords. Email, account ID, revision, salt and IV are metadata,
  not encrypted fitness records. The vault is JSON encrypted in the browser
  via Web Crypto AES-256-GCM, random 96-bit IV, user-bound additional data;
  PBKDF2-SHA256 (600,000 iterations, random 128-bit salt) derives the key from
  the user's separate passphrase. No encryption key is uploaded or persisted.
- Local unsynced drafts are encrypted and account-scoped. Unlocked records and
  auth tokens exist in memory until sign-out/close. The app requires an online
  sign-in/unlock on each new page session; it can continue an unlocked workout
  offline and queue encrypted updates. It is not a fully offline login system.
- Sync is whole-vault with revision checks. Use one device at a time, sync
  before switching. If the server revision changes, choose in Settings which
  version to keep (no automatic merge); export backups before resolving.
- JSON and CSV exports are PLAINTEXT; store securely. Browser storage can be
  cleared, and unsynced edits may be lost if the page closes abruptly before
  encryption finishes. Wait for Synced before exiting whenever possible.
- Security depends on a trustworthy hosted app, strong passphrases, device
  security and correct database policies. A compromised app origin or device
  could capture decrypted data. This is not an independently audited system,
  and is not represented as HIPAA compliant. Hosting does not make the app
  private by itself; signup can be disabled after desired users register.

WORKOUT SAFETY
Use fixed, load-rated support, not an ordinary chair; keep breathing and take
extra recovery as needed. Stop for concerning symptoms and seek urgent help
for chest pain, faintness or severe breathlessness. Consult a clinician before
increasing intensity if health concerns apply. Illustrations are simplified.

TESTING / LIMITATIONS
Mobile UI and routine workflow tested in a simulated browser with mock cloud
storage. Crypto and account sync logic tested separately against mocked API.
Live Supabase policies, email delivery, hosted installation, service-worker
caching and phone-specific audio/wake-lock behavior still require real testing.
