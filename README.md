# InstaFlow CRM — Multi-User Instagram CRM SaaS

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v22+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8.svg)](https://tailwindcss.com/)
[![Meta Graph API](https://img.shields.io/badge/Meta_Graph_API-v21.0-blueviolet.svg)](https://developers.facebook.com/)
[![Security](https://img.shields.io/badge/Encryption-AES--256--GCM-red.svg)](#security--cryptography)

**InstaFlow CRM** is an enterprise-grade, multi-user Instagram CRM SaaS platform designed for creator studios, e-commerce brands, agencies, and sales teams. It enables multiple users to register, manage separate workspaces, connect their own Instagram Professional (Business & Creator) accounts, engage with incoming DMs and comments via official Meta APIs, monitor engagement in real time, and trigger automated workflows.

---

## Table of Contents
1. [Core Features](#core-features)
2. [Technology Stack](#technology-stack)
3. [Architecture & Multi-Tenancy](#architecture--multi-tenancy)
4. [Security & Cryptography](#security--cryptography)
5. [Meta Graph API & Webhook Integration](#meta-graph-api--webhook-integration)
6. [Getting Started Locally](#getting-started-locally)
7. [MongoDB Atlas Setup Guide](#mongodb-atlas-setup-guide)
8. [Meta Developer App Setup Guide](#meta-developer-app-setup-guide)
9. [Automation Architecture](#automation-architecture)
10. [REST API Endpoints](#rest-api-endpoints)
11. [Testing](#testing)

---

## 1. Core Features

- **Multi-Tenant SaaS Workspace Isolation**: Users register and operate within isolated workspaces with role-based access control (`owner`, `admin`, `member`, `viewer`).
- **Zero Plaintext Tokens in MongoDB**: Per-account Instagram access tokens, Meta app secrets, and webhook tokens are encrypted at rest using **AES-256-GCM** authenticated encryption. Plaintext tokens are **never** stored in MongoDB or returned to the browser.
- **Unified 3-Column Instagram Inbox**:
  - Left column: Filterable conversation threads (All, Unread, Open, Resolved), live unread counters, and search.
  - Middle column: Message bubbles, attachments, delivery status, 24-hour reply window indicator, and reply composer.
  - Right column: Instagram-scoped customer profile (IGSID), tag manager, internal teammate notes, and interaction history.
- **Real-Time Live Updates**: Socket.IO integration delivers instant message notifications, typing states, and conversation status changes without page refresh.
- **Engagement Feed & Post Comments**: Monitor Reel and post comments, track sentiment, and post official comment replies directly to Instagram.
- **Automation Module**: Modular event dispatcher evaluating incoming DMs and comments against keyword rules, auto-replying, and applying contact tags. Prepared for future visual canvas builder.
- **Analytics & Reporting**: Real metrics computed from stored conversation timelines, incoming vs. outgoing ratios, response rates, and contact growth.
- **Meta Webhook Resiliency**:
  - GET handshake verification (`hub.mode`, `hub.verify_token`, `hub.challenge`).
  - POST request signature validation using `X-Hub-Signature-256` HMAC-SHA256.
  - SHA-256 fingerprinting for duplicate event suppression.
  - Background processing queue with exponential backoff retries.

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18 with TypeScript & Vite 6
- **Routing**: React Router 6
- **Styling**: Tailwind CSS with custom design system (warm off-white background, refined Instagram gradients, rounded-card radii)
- **Data Fetching**: TanStack Query (React Query v5)
- **Client State**: Zustand
- **Icons**: Lucide React
- **Real-time Client**: Socket.IO Client

### Backend
- **Runtime**: Node.js (v20+) with TypeScript & Express
- **Database**: MongoDB Atlas via Mongoose with compound indexing and schema validation
- **Real-time Engine**: Socket.IO
- **Validation**: Zod (strict schema validation on request parameters, queries, and bodies)
- **Authentication**: JWT access tokens + HttpOnly refresh cookies with SameSite protections
- **Password Hashing**: Bcrypt with salted rounds
- **Cryptography**: Node.js `crypto` with AES-256-GCM authenticated cipher and timing-safe equality checks
- **API Client**: Axios with Meta Graph API interceptors and subcode parsing

---

## 3. Architecture & Multi-Tenancy

Every workspace is strictly partitioned in the database:

```
User ───► WorkspaceMember ───► Workspace
                                   ├──► InstagramAccount (AES-256-GCM Encrypted Credentials)
                                   ├──► Contact (Account-scoped IGSID)
                                   ├──► Conversation (Thread Metadata & 24h Window)
                                   │       └──► Message (Incoming & Outgoing API replies)
                                   ├──► Comment (Post/Reel Comments)
                                   ├──► EngagementEvent (Mentions & Interactions)
                                   ├──► Automation (Rule Triggers & Actions)
                                   │       └──► AutomationExecution (Run Logs)
                                   ├──► WebhookEvent (Ingestion & Deduplication)
                                   └──► AuditLog (Security Audit Trail)
```

- **Cross-Tenant Prevention**: Every database query is scoped by `workspaceId`. Backend middleware validates active membership before executing any route. Changing a URL parameter never bypasses authorization.
- **Role-Based Access Control**:
  - `owner`: Full workspace lifecycle control, ownership transfer.
  - `admin`: Account connection, team management, webhook configuration, automation setup.
  - `member`: Read/write access to inbox, comments, contacts, and messaging.
  - `viewer`: Read-only view of dashboard and conversation threads.

---

## 4. Security & Cryptography

### Credential Protection
- **No Customer Tokens in `.env`**: Individual user Instagram tokens are **never** placed in `.env`. They are saved in the `InstagramAccount` MongoDB Atlas collection.
- **AES-256-GCM Authenticated Encryption**:
  - Stored format: `iv:authTag:ciphertext`
  - Derives a 32-byte key from `ENCRYPTION_KEY`.
  - Authentication tag verification prevents ciphertext tampering.
- **Token Masking**: The frontend only ever receives masked indicators (e.g. `EAAB••••98a`). Plaintext tokens are decrypted strictly in memory on the backend when executing authorized Meta API requests.
- **Timing-Safe Signatures**: Meta webhook payload signatures are checked using `crypto.timingSafeEqual` to prevent timing attacks.

---

## 5. Meta Graph API & Webhook Integration

### Supported Endpoints & Versions
- **Meta Graph API Version**: `v21.0`
- **Instagram Messaging API**: `POST /v21.0/{ig_user_id}/messages`
- **Comments API**: `GET /v21.0/{media_id}/comments` & `POST /v21.0/{comment_id}/replies`
- **Profile & Business Account**: `GET /v21.0/{ig_user_id}?fields=id,username,name,profile_picture_url,followers_count`

### 24-Hour Messaging Window
In compliance with Meta platform policy, businesses can respond to a user message within a 24-hour window from the user's latest interaction. InstaFlow calculates `replyWindowExpiresAt` and surfaces a live countdown badge in the message thread.

---

## 6. Getting Started Locally

### Prerequisites
- Node.js v20+
- npm v10+
- MongoDB instance (local or MongoDB Atlas connection string)

### 1. Clone & Install Dependencies
```bash
# Clone the repository
git clone <repo-url>
cd "instagram crm"

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` in `backend/`:
```bash
cp .env.example .env
```
Ensure `ENCRYPTION_KEY` is a 64-character hex string (or secure 32-byte key):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Seed Development Database
Populate realistic demo accounts, contacts, message threads, comments, and automations:
```bash
npm --prefix backend run seed
```

**Seed Credentials**:
- **Email**: `demo@instaflow.io`
- **Password**: `InstaFlow2026!`
- **Workspace**: Growth Creators Studio
- **Connected Account**: `@growthcreators`

### 4. Run Development Servers
In separate terminals:
```bash
# Terminal 1: Backend API & Socket Server (Port 5000)
cd backend
npm run dev

# Terminal 2: Vite React Frontend (Port 5173)
cd frontend
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## 7. MongoDB Atlas Setup Guide

1. Log in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a new **M0 Free Cluster** (or existing cluster).
3. Under **Database Access**, create a user with `Read and write to any database` privilege.
4. Under **Network Access**, add your current IP address (or `0.0.0.0/0` for cloud deployment).
5. Click **Connect** &rarr; **Connect your application** &rarr; Copy the connection string.
6. Set `MONGODB_URI` in `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/instaflow?retryWrites=true&w=majority
   ```

---

## 8. Meta Developer App Setup Guide

1. Navigate to the [Meta for Developers Portal](https://developers.facebook.com/).
2. Create an App with the **Business** or **Other** type.
3. Add the **Instagram Graph API** product to your app.
4. Add an **Instagram Business / Creator Account** linked to a Facebook Page.
5. In your Meta App Dashboard:
   - Copy your **App ID** and **App Secret**.
   - Configure them in `backend/.env` as `META_APP_ID` and `META_APP_SECRET`.
6. Go to **Instagram** &rarr; **Webhooks**:
   - Set **Callback URL**: `https://your-public-domain.com/api/webhooks/instagram`
   - Set **Verify Token**: Must match `WEBHOOK_VERIFY_TOKEN` in `backend/.env`.
   - Subscribe to: `messages`, `messaging_postbacks`, `comments`, `mentions`.
7. Required permissions for live production messaging:
   - `instagram_basic`
   - `instagram_manage_messages`
   - `instagram_manage_comments`
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_metadata`

---

## 9. Automation Architecture

InstaFlow features a modular event dispatcher (`eventDispatcher.service.ts`) and automation evaluation engine (`automation.service.ts`).

### Implemented Triggers
1. **New Direct Message (`new_message`)**: Fires whenever a customer initiates an Instagram message thread.
2. **Keyword Match (`keyword_match`)**: Matches incoming DM text or comment content against keyword arrays using `contains` or `exact` string checks.
3. **New Comment (`new_comment`)**: Fires when a comment is posted on an authorized Instagram Post or Reel.
4. **Story Mention (`story_mention`)**: Triggers upon receiving mention webhooks.

### Implemented Actions
1. **Send Instagram DM (`send_dm`)**: Automatically replies with personalized text to the customer's IGSID.
2. **Apply Contact Tag (`add_tag`)**: Categorizes the lead in the CRM directory.
3. **Update Status (`update_status`)**: Adjusts conversation state (`open`, `resolved`, `unread`).

> **Note**: Per the project specification, the final visual node/canvas builder is prepared as a modular placeholder awaiting UI design screenshots. The backend execution engine and database schemas are fully implemented.

---

## 10. REST API Endpoints

### Authentication
- `POST /api/auth/register` — Register user & default workspace
- `POST /api/auth/login` — Sign in and issue JWT & HttpOnly refresh cookie
- `POST /api/auth/logout` — Clear session cookies
- `POST /api/auth/refresh` — Issue new access token using HttpOnly cookie
- `POST /api/auth/forgot-password` — Password reset request
- `POST /api/auth/reset-password` — Complete password reset
- `GET /api/auth/me` — Current user profile and memberships

### Instagram Accounts
- `GET /api/instagram-accounts` — List connected accounts (masked tokens)
- `POST /api/instagram-accounts` — Connect account (AES-256-GCM encryption & validation)
- `GET /api/instagram-accounts/:id` — Account details
- `PATCH /api/instagram-accounts/:id` — Update credentials or settings
- `POST /api/instagram-accounts/:id/test` — Test live Meta Graph API connection
- `DELETE /api/instagram-accounts/:id` — Disconnect account

### Webhooks
- `GET /api/webhooks/instagram` — Meta GET challenge verification handshake
- `POST /api/webhooks/instagram` — Meta POST event ingestion with HMAC-SHA256 verification
- `GET /api/webhooks/health` — Webhook health status & diagnostics

### Conversations & Messaging
- `GET /api/conversations` — Filterable conversation threads
- `GET /api/conversations/:id` — Thread detail
- `PATCH /api/conversations/:id` — Update status, assigned user, tags
- `GET /api/conversations/:id/messages` — Chronological message thread
- `POST /api/conversations/:id/messages` — Send reply via official Instagram API
- `POST /api/conversations/:id/notes` — Add internal teammate note

### Contacts
- `GET /api/contacts` — Contact directory with pagination & search
- `GET /api/contacts/:id` — Contact detail & interaction history
- `PATCH /api/contacts/:id` — Update tags & status
- `DELETE /api/contacts/:id` — Delete contact & messages
- `GET /api/contacts/export/csv` — Export authorized CSV

### Engagement
- `GET /api/engagement/events` — Mentions and interactions feed
- `GET /api/engagement/comments` — Comments list with reply status
- `POST /api/engagement/comments/:id/reply` — Post official comment reply

### Automations
- `GET /api/automations` — List workspace automations
- `POST /api/automations` — Create automation
- `PATCH /api/automations/:id` — Update automation
- `POST /api/automations/:id/toggle` — Quick enable/disable switch
- `DELETE /api/automations/:id` — Delete automation
- `GET /api/automations/:id/executions` — Run history logs

### Dashboard & Analytics
- `GET /api/dashboard/summary` — KPI summary counts
- `GET /api/dashboard/activity` — Recent activity feed
- `GET /api/analytics/overview` — Time-series trends and volume metrics

---

## 11. Testing

The project includes unit and integration tests covering security, cryptography, webhook validation, and isolation:

```bash
# Run backend test suite
cd backend
npm test
```

### Verified Test Suites
- **`crypto.test.ts`**: AES-256-GCM encryption & decryption, tamper detection, credential masking (`EAAB••••7890`), HMAC-SHA256 signature generation.
- **`webhook.test.ts`**: Meta GET verification handshake (`hub.challenge`), invalid token rejection, `X-Hub-Signature-256` payload verification, forged signature prevention.
- **`auth.test.ts`**: Bcrypt password hashing, JWT access & refresh token signing, claims verification.
- **`workspace-isolation.test.ts`**: Role-based access control, tenant boundary enforcement, unauthorized member action rejection.
- **`meta-api.test.ts`**: Mocked Meta Graph API connection checks, profile retrieval, direct message payload delivery.

---

## License

ISC License. Built for InstaFlow CRM SaaS.

