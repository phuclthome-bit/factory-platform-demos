# Security design notes

These are design notes and lessons from running the system, not a certification. Open findings were tracked in written audits and reported to the owner.

## Layers
1. **Transport:** HTTPS everywhere on an internal certificate authority; plain HTTP redirects.
2. **Gateway:** one reverse proxy, security headers (CSP, frame, referrer, permissions policy), request-size limits per route.
3. **Identity:** Microsoft Entra ID sign-in (OIDC with PKCE) for office staff. For others, an employee number plus a one-time code sent to their linked chat account; the phone then stores a device secret, and the server keeps only its SHA-256 hash (max five devices per person, revoked when the chat link disappears).
4. **Authorization:** role and department checks inside each hub; tokens have a scope, so a token for one app is useless for another.
5. **AI-specific controls:** an input guard screens messages for prompt-injection patterns before the model sees them; tool calls run with the asking user's rights; image and audio inputs are size-limited and type-sniffed by magic bytes; per-user rate limits; silent audio is rejected before transcription (models invent text for silence).
6. **Data protection:** stored login and guard photos are masked; staff data is redacted for anonymous callers; backups are encrypted before upload.

## Lessons worth repeating
- A browser feature can be blocked by a **server header**, not by code: the microphone worked in tests but failed in production because the reverse proxy sent `Permissions-Policy: microphone=()`. Always test against the real URL, not a local file.
- "Anonymous endpoint returns less data" is easy to break. Add a check that calls each data API without credentials and shows the result on a dashboard.
- Background tasks do not run when a handler raises `HTTPException` in some frameworks, so alerts attached to failed logins silently never fired. Test the alert path.
- Do not trust the browser: the first version of the shop-floor app checked roles only in the UI.
