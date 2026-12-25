# Assistant design

**Goal:** employees ask questions or file requests in the chat app they already use, without a new login, and only get what they are allowed to see.

- **Identity:** the chat account is linked to the employee number once (verified against the staff list). Unlinked users get public policy answers only.
- **Tools:** each tool (leave balance, request creation, part lookup, boat status, work instructions) is a function that takes the *caller's identity* and checks permissions itself.
- **Two-step writes:** anything that creates or changes data is shown back to the user and needs an explicit "yes".
- **Multimodal:** photos (a part, a form, a defect) and voice notes are accepted; speech-to-text gets a domain glossary (brand names, part codes, spoken-digit order) because generic transcription turned "Loctite 567" into nonsense.
- **Guardrails:** input guard for prompt injection, rate limits per person and per day, no content stored in logs, silence detection.
- **Phone app:** the same assistant inside a native shell, with one-time device login and history stored only on the phone.
- **Evaluation:** a scripted scenario library (51 conversations, VI and EN) doubles as a demo (`demos/assistant-chat-demo`) and a regression checklist.
