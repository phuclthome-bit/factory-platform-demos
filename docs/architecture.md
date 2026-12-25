# Architecture

A single Linux host runs a set of small, independent services behind one nginx reverse proxy. Each business area ("hub") owns its own backend and its own PostgreSQL database; they talk to each other through narrow, token-protected APIs and a message-bot gateway. This keeps failures and permissions contained: the HR database is not reachable from the QC backend.

```mermaid
flowchart LR
  subgraph Clients
    W[Browser]
    P[Phone app<br/>Android WebView]
    Z[Chat app<br/>Zalo]
  end
  subgraph Edge
    N[nginx reverse proxy<br/>HTTPS, CSP, internal CA]
  end
  subgraph Hubs
    HR[HR Hub]
    QC[QC Hub]
    HSE[HSE Hub]
    DES[Design Hub]
    CID[Change requests]
    MES[Shop-floor MES]
    KN[Knowledge + work instructions]
  end
  subgraph Data
    PG[(PostgreSQL<br/>one DB per hub)]
  end
  subgraph AI
    BOT[Assistant bot<br/>tool calling, per-user permissions]
    GUARD[Input guard]
    LLM[LLM + speech APIs]
  end
  subgraph Ops
    CC[Control Center<br/>health, alerts, 3D map]
    BK[Encrypted backups<br/>off-site]
  end
  W & P --> N
  Z --> BOT
  N --> HR & QC & HSE & DES & CID & MES & KN
  HR & QC & HSE & DES & CID & MES & KN --> PG
  BOT --> GUARD --> LLM
  BOT <--> HR & QC & CID & KN
  CC -. checks .-> N & HR & QC & BOT
  PG --> BK
```

## Design rules
1. **One hub, one database.** Cross-hub reads go through an API with a service token, never a shared table.
2. **Identity once, permissions per hub.** Office staff sign in with the company's Microsoft account (OpenID Connect, authorization code with PKCE); shop-floor staff and guards use a chat identity linked to their employee number. Each hub decides what that identity may do.
3. **The assistant acts as the person asking.** Every tool call is checked against that person's permissions. Permissions live in the tools, not in the prompt.
4. **Strict front-end policy.** The browser apps are plain JavaScript with no inline scripts or styles, so a strict Content-Security-Policy can be enforced.
5. **Everything that runs is registered.** The Control Center keeps a registry (service id, container/unit, health URL, owner network). A new service is not "done" until it appears there.
6. **Recovery is a feature.** Backups are encrypted before they leave the host, and the restore procedure is rehearsed, not just written.

## Request flow (HR example)
1. Employee sends "I need two days leave next week" in chat, or fills the web form.
2. The assistant extracts the request, asks for confirmation (two-step), and creates it through the HR API as that employee.
3. The workflow engine picks the approver by department policy (direct manager first, delegation if absent, second level only for absence or silence) and sends a notice with reminders.
4. Approval, rejection or an exception is written as an append-only event; HR sees exceptions and monthly reports.
5. Guards record exits and returns against approved gate passes.

## Operations
- Health checks per service, alerts to a chat channel, a status page with a 3D map (see `demos/control-center`).
- Hourly database dumps and daily archives, encrypted (gpg AES-256 or rclone crypt), uploaded off-site, with retention rules.
- A watchdog restarts only the container that failed because of a late network mount, so a slow file server cannot cascade into every site being down.
