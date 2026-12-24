# ZF Zeal Challenge V38 — deployment handover

This package contains a standalone public game and a separate Node.js backend/admin application. GitHub Pages hosts static files only; it cannot run the backend or secure Entra sign-in. The existing live repository is not modified by this package.

## 1. ZF IT prerequisites (do not share secrets in chat or GitHub)

- An approved Azure App Service (Linux, Node 22+) or equivalent HTTPS server with the backend origin, e.g. https://<approved-app>.azurewebsites.net. Enable Always On or equivalent for inactivity processing.
- ZF Microsoft Entra tenant ID; approved SharePoint site ID (or site URL for IT to resolve) for the four private Microsoft Lists.
- Backend Graph identity: preferably App Service managed identity with Microsoft Graph application **Sites.Selected**, and explicit write grant only to that SharePoint site. Alternative: a separate Entra confidential app with Sites.Selected, tenant admin consent and site-specific write grant. Never use a public frontend token.
- Admin sign-in: separate single-tenant Entra confidential web app; register exact redirect URI `https://<approved-app>/auth/callback` (Web, not SPA). Configure the administrator enterprise app assignment for dharanikumar.s@zf.com; obtain that user's immutable Entra **object ID**, not just their email. Set assignment required if supported. Additional admins must be explicitly assigned and their object IDs added. A confidential client credential stays in App Service settings / Key Vault.
- Ensure company security and privacy approval for employee names, public chosen display names/scores, private commitments and structured attempt data, retention and deletion. No camera frames or microphone samples are sent, stored or recorded.

## 2. Provision Lists
Use the included `backend/provision.mjs` with an IT-approved short-lived Graph token granting the necessary schema permissions on the selected site, in IT's secure shell. This script is idempotent; does not delete lists. First check existing data for duplicate Title values. Each list uses indexed, unique Title as the immutable participant/session key. Run:
```
node backend/provision.mjs
```
The script prints the four list IDs after schema verification. Restrict list access to the application identity and authorized personnel only. The live schema, Graph ETags and permission grants require tenant validation before release. If your tenant will not allow the Title uniqueness change via Graph, IT must enable unique indexed Title in list settings and rerun the script.

## 3. Deploy backend
Deploy the complete extracted package to a server, preserving its root layout. Use Node 22+ and start command `node backend/server.mjs` (no npm dependencies). Set environment variables securely:
```
BACKEND_ORIGIN=https://<approved-app>
PUBLIC_ORIGIN=https://zfcvs.github.io
TENANT_ID=<ZF tenant GUID>
ADMIN_CLIENT_ID=<admin app registration GUID>
ADMIN_CLIENT_SECRET=<Key Vault reference or protected secret>
ADMIN_OBJECT_IDS=<dharanikumar.s Entra object GUID>[,<additional GUID>]
COOKIE_SECRET=<64+ random characters generated securely>
GRAPH_SITE_ID=<SharePoint site ID>
LIST_PARTICIPANTS_ID=<list GUID>
LIST_SESSIONS_ID=<list GUID>
LIST_RESULTS_ID=<list GUID>
LIST_COMMITMENTS_ID=<list GUID>
INACTIVITY_MS=300000
```
Managed identity: Azure supplies IDENTITY_ENDPOINT and IDENTITY_HEADER; use MANAGED_IDENTITY_CLIENT_ID only for user-assigned identity. Alternative: GRAPH_CLIENT_ID and GRAPH_CLIENT_SECRET in protected configuration. Never use ZEAL_TEST_STORE in production. Use a single instance initially; for scale, introduce a distributed rate limiter, dedicated scheduled worker, and cached dashboard snapshots. Configure platform rate limiting/WAF and monitoring. The included replay checks prevent direct score injection, duplicate sequence batches, impossible modes and faster-than-real-time advancement, but cannot prove a human produced microphone sound (modified clients can simulate input). Avoid valuable prizes without stronger verification.

Admin URL: `BACKEND_ORIGIN/admin`. Backend public application also works at `BACKEND_ORIGIN/`. Sign-out ends the local admin session, not the overall Microsoft session.

## 4. GitHub Pages (browser only)
After staging acceptance and ZF approval:
1. Set `config.js` ZEAL_API_ORIGIN to actual HTTPS backend origin, not a placeholder or credentials.
2. In GitHub, replace existing site files with **contents of the extracted ZIP** at the repository root. Do not upload the outer directory, credentials or secrets into the public repository. The backend source is included in this package but is inert on GitHub Pages. Delete old Mobility Studio and video/recorder files and obsolete routes; leave unrelated repositories untouched. Create an empty .nojekyll using the web editor if your file picker hides it.
3. Settings → Pages → deploy from main / (root). Verify the live game link `https://zfcvs.github.io/zeal2027/zeal-challenge.html`. The supplied QR targets this path; do not distribute as V38 until deployment is tested.
4. Do not use the old deployment as proof of V38. If the backend is unavailable, the new frontend visibly shows synchronization failure and does not produce a false central score.

## 5. Acceptance test
- Scan QR with Android Chrome and iOS Safari, check UI and camera permission allowed/denied; camera is front-camera compositing, not world-anchored AR. WebGL or software 3D fallback; actual hardware must be tested.
- Voice: calibrate in quiet, make soft mouth sounds, pause on level road, stop on slope, stop in air. Button: hold/release, clear the same eight obstacles. Deny mic, switch to Button.
- Confirm separate completed scores and independent leaderboards; repeated plays count separately; one participant identity retained in that browser. Cross-device identity is not reliable without an approved shared employee sign-in/identifier; equal names are never automatically merged.
- Start, exit, and close tab; check abandonment immediately or after timeout. Completed is finish-line only.
- Submit commitment, preview A5, download PNG; the card includes original artwork intact (with any source artwork placeholder untouched), bottom text; operational download count records browser download requests, not confirmed gallery saves.
- Sign in to admin with authorized account, verify another account denied, review lists against dashboard and exports; verify filtering, participant history, preview, CSV and Excel. Test synchronization error.
- Verify no recording/video routes and no Mobility Studio routes in deployed repo.
