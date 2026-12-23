# ZF My Leap 2027 — V28 GitHub Pages production edition

This is the **static frontend** edition of the approved prototype: original ZF brand assets,
voice-controlled Zeal Challenge, European flat-front truck and bus in Mobility Studio,
and a live/recorded New Year 2027 finish-line animation.

## Deploy the complete package to your existing repository

Target repository: https://github.com/ZFCVS/zeal2027
Final campaign URL: https://zfcvs.github.io/zeal2027/

The ZIP contains 111 files: 74 root files (including the hidden .nojekyll file),
5 brand assets, 19 vendor files, 5 vehicle model files, and 8 audio files.
All directories must remain intact; do not upload the ZIP itself.

Recommended (one commit, no browser-upload limit):
1. Extract this ZIP into a new folder.
2. Clone ZFCVS/zeal2027 in GitHub Desktop, selecting main.
3. Open the cloned repository with Repository > Show in Explorer.
4. Copy ALL extracted files and folders into the repository root, replacing existing
   application files when asked. Do not delete the hidden .git folder. Make sure
   index.html is directly next to README.md, not inside a subfolder.
5. Check .nojekyll exists, commit the update, and Push origin.
6. Settings > Pages: Deploy from a branch, main, /(root), custom domain empty.
7. Wait for pages build and deployment to succeed, then open the final URL.

Browser-only alternative: upload 74 root files in one batch (remember .nojekyll)
and upload all four asset folders in a separate batch, preserving subfolders.
If the upload interface omits .nojekyll, create an empty file of that exact name
using Add file > Create new file. Do not rename the repository, delete it, or
publish the QR until the complete experience has been tested.

The QR is generated from the actual hosted URL. The bundled fallback PNGs are
also configured for the final URL listed above.

## Experience
- Choose truck or bus, start voice challenge, grant front camera and microphone access.
- BRRRR/DRRRR controls speed, silence brakes. Existing 90-second course and obstacles remain.
- Recording begins automatically if enabled. At the finish, the New Year 2027 animation
  runs over the actual game/camera view and is also composited into the video.
- The game opens the personal goal form after the celebration, pauses recording during
  typing, and resumes for the personal commitment finale.
- Save/share the resulting video when prompted. Browser recording and gallery support vary.
- Mobility Studio: native markerless AR on compatible Android Chrome; interactive 3D
  fallback on unsupported devices such as iPhone Safari. The hand demonstration depends on
  MediaPipe CDN availability. Real-device validation is recommended.

## Local-only commitment data
GitHub Pages has no application database or server-side authentication. This edition
stores commitments in the current browser and offers CSV exports under **More → Local
commitment dashboard** (owner.html). Department totals and search use these local records
only. A different employee/browsing device cannot see them. No commitment, camera video,
voice or device data is uploaded by this static edition. Employees can export their own
CSV and share it through a ZF-approved channel. Clear browser data only after exporting.
There is no central administrator sign-in here; the previous hosted V26 dashboard remains
separate.

## Public-hosting note
GitHub Free Pages normally requires a public repository. Publish the campaign artwork,
fonts and logos only if you have corporate permission to make them public. Never put
employee CSVs, access tokens or private documents into the repository.

No Node.js, build step, package manager or API credentials are required for deployment.
For local development, serve the files over HTTP on localhost (e.g. Python's HTTP server);
opening index.html via file:// is not supported for modules/camera features.
