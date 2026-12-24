ZF ZEAL CHALLENGE - GITHUB PACKAGE

This is an on-device test build until an authorized backend is deployed and connected.
Scores, sessions and commitments are saved only in the player's browser. They are
not shared across devices and there is no central administrator dashboard yet.

GITHUB BROWSER DEPLOYMENT:
1. Back up the existing repository first. Remove obsolete Mobility Studio and
   recording files from the old site, or they may remain publicly accessible.
2. Extract this ZIP. Upload the CONTENTS at the repository root, preserving folders.
   index.html must be at repository root, not inside another directory.
3. .nojekyll is a hidden file. If it did not upload, create an empty .nojekyll in
   the repository root using GitHub Add file > Create new file.
4. In Settings > Pages set deployment source to main and /(root).
5. The supplied game QR points to https://zfcvs.github.io/zeal2027/zeal-challenge.html.

MICROSOFT LISTS / ADMIN:
To enable centralized data, an administrator must provision the four Lists and
deploy the backend folder WITH the other files on a secure Node 22+ host.
Read BACKEND-DEPLOYMENT.md and obtain IT approval. The Node server starts with
node backend/server.mjs from the root. Configure its secure environment settings;
set ZEAL_API_ORIGIN in config.js to the approved HTTPS backend origin and re-upload
config.js. Never upload credentials, tokens, environment files, or secrets to GitHub.
A list URL alone cannot authenticate a public website or enable secure access.

TESTING:
Unit tests use in-memory data, not live Microsoft services. Physical Android and
iOS testing, Microsoft Entra sign-in, Microsoft Lists integration, and deployment
configuration require validation before the campaign goes live. The camera effect
is front-camera compositing; it is not world-anchored desk AR.
