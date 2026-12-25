# Feature notes: automation, vision, 3D

Short, public-safe descriptions of capabilities beyond the basic hubs. Status words are literal: **live** (used by staff), **trial** (running, limited audience or log-only), **prototype** (built and tested, not rolled out).

## 1. Automatic chat notifications (live, some in test mode)
A message bot sends notices without anyone asking, always to the right person and at the right time:
- **Approvals and reminders:** a request goes to the right approver; reminders every 12 hours; delegation when the approver is away; "recorded" notices to HR only.
- **Digests:** a weekly per-owner digest of open change requests (test mode first, owner confirms before it goes live); a daily HR report to a group; a weekly server and traffic report to the administrator.
- **Missed-punch warnings:** when an approved gate pass, trip or early/late leave has no matching clock punch, the employee, the manager and HR are told (test mode: only the administrator receives them, with a preview of who *would* be told).
- **Arrival notices:** goods shuttle between two sites: a photo of the slip header is read by a vision model, and department heads are told when the truck arrives (test mode).
- **Meeting scheduler:** "book a meeting Friday 3 pm with X and Y" creates the invitation, sends calendar files and chat messages, collects RSVPs from chat replies and mail, and supports edit and cancel.
- **Newsletter cycle:** monthly kickoff, working-day reminders and a link warning, generated from the program calendar.
- **Safety net:** every automatic sender has a **mode switch** (off / test / live) so new automation is rehearsed on one person before it reaches staff, and bulk sends are throttled because messaging platforms drop bot replies when flooded.

## 2. Face recognition (trial, log-only)
Goal: record attendance for staff who have no clock device (managers, expatriates) from a gate camera, and stop depending on a guard remembering to write names down.
- **How it works:** a local face-embedding service (open-source model, runs on the same host, **no cloud calls**) compares a gate-camera snapshot with the HR portrait gallery. Matches are only **logged** and shown on an HR tab for review; nothing is approved or denied automatically.
- **Admin-only test command** in the chat bot returns the top matches with similarity scores for a photo.
- **Privacy controls built in:** portraits sent to chat groups or alert channels are masked (eyes starred, resolution reduced, watermark) through a fail-closed pipeline: if a masked copy is missing, a text or initials tile is sent, never the raw photo. The masking protects the audience, **not** the recognition model, and this is documented.
- **Known gaps (written down, not hidden):** the open-source model's licence terms need review for commercial use; Vietnamese data-protection rules require a documented impact assessment and informed consent for biometric processing; thresholds need tuning with real guard-gate photos. For these reasons it stays a trial.

## 3. 3D and visual tools
| Tool | What it does | Status |
|---|---|---|
| **Control Center (monitoring, backup, 3D map)** | Services as named robots in rooms, glow shows health, security tower, live backup status | live (public demo in this repo) |
| **Live lobby** | A 3D company lobby with boats in "tanks", a port scene, real-time boarding and guard-shift animation, per-user chat with the assistant; detail shown depends on the viewer's role | live (role-based detail) |
| **WI 3D maps** | Interactive 3D model per boat with work instructions attached to parts; opens the right PDF | live |
| **Assembly viewers** | Exploded and assembly-sequence views per model, merged with the WI maps by part name so edits made in the CAD export appear in both | live |
| **Drawing 3D viewer** | Turns a 2D drawing PDF into a layered scene, reads the bill-of-materials table, pins balloon numbers to parts and shows stock and open orders from the ERP | live |
| **G-code viewer** | Previews CNC tool paths from a ticket before machining | live |
| **Small status screen** | A 3.5-inch desk display fed by a read-only token endpoint (avatar, attendance, open requests, pop-up on new request) | prototype |

Assembly and map models are the employer's product data, so they are **not** included in this repository; only the system map (which has no product data) is.

## 4. Assistant extras
Voice in and out (domain glossary for speech-to-text; the phone's own voice for read-aloud), photo understanding for forms, parts and defects, quick QC report by voice note, per-person rate limits, input guard against prompt injection.
