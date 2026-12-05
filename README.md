# Skill Loop — AI-Powered Resume Builder & Skill Enhancement Platform

**Tagline:** *"Build Your Skills. Shape Your Future."*

Skill Loop is a full-stack web application designed for students and job seekers to create structured resumes from scratch, upload existing PDF/DOCX resumes for Anthropic Claude AI feedback, identify target-role skill gaps, discover learning tutorials via YouTube Data API v3, and manage their career profile backed by MySQL.

---

## Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch()`), Node.js local static dev server
- **Backend:** Node.js, Express.js (REST API), `express-session`, `bcryptjs`, `multer`, `pdf-parse`, `mammoth`
- **Database:** MySQL (`mysql2/promise` with parameterized SQL queries and transactions)
- **AI Integration:** Anthropic Claude Messages API (`https://api.anthropic.com/v1/messages`)
- **Video Integration:** YouTube Data API v3 (`https://www.googleapis.com/youtube/v3/search`)

---

## Project Folder Structure

```text
SkillLoop/
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│   ├── dashboard.html
│   ├── create-resume.html
│   ├── improve-resume.html
│   ├── skills.html
│   ├── resume-preview.html
│   ├── profile.html
│   ├── package.json
│   ├── dev-server.js
│   ├── vercel.json
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── config.js       (Centralized BACKEND_URL configuration)
│       ├── api.js
│       ├── auth.js
│       ├── dashboard.js
│       ├── resume.js
│       └── skills.js
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   ├── config/
│   │   ├── db.js           (mysql2 connection pool via env vars)
│   │   └── ...             (legacy PHP files retained until Node.js verification)
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── profileRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── resumeRoutes.js
│   │   ├── sectionRoutes.js
│   │   ├── uploadRoutes.js
│   │   └── aiRoutes.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── profileController.js
│   │   ├── dashboardController.js
│   │   ├── resumeController.js
│   │   ├── sectionController.js
│   │   ├── uploadController.js
│   │   ├── claudeController.js
│   │   └── youtubeController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── uploadMiddleware.js
│   │   └── errorMiddleware.js
│   ├── services/
│   │   ├── resumeService.js
│   │   ├── fileParserService.js
│   │   ├── claudeService.js
│   │   └── youtubeService.js
│   ├── utils/
│   │   ├── response.js
│   │   └── validators.js
│   └── uploads/
├── database/
│   └── database.sql
├── .gitignore
└── README.md
```

> **Note:** Existing legacy PHP files (`backend/api/*.php`, `backend/config/*.php`) have been preserved alongside the Node.js Express backend so nothing is removed until you finish live testing in your environment.

---

## Express REST Endpoints

| Group | Method & Path | Purpose |
|---|---|---|
| Health | `GET /api/health` | Verifies Express + MySQL pool connectivity |
| Auth | `GET /api/auth/session` | Returns session status, user, and CSRF token |
| Auth | `POST /api/auth/signup` | Registers user (`bcryptjs`) and starts session |
| Auth | `POST /api/auth/login` | Verifies password, regenerates session ID |
| Auth | `POST /api/auth/logout` | Destroys Express session |
| Profile | `GET /api/profile`, `PUT /api/profile` | Fetch & update profile/password & stats |
| Dashboard | `GET /api/dashboard` | Live MySQL counts, recent resumes, skills, AI history |
| Resumes | `GET /api/resumes`, `POST /api/resumes` | List resumes / transactional resume create |
| Resumes | `GET /api/resumes/:id`, `PUT /api/resumes/:id`, `DELETE /api/resumes/:id` | Get, transactional update, cascade delete |
| Education | `GET /api/education`, `POST /api/education`, `PUT /api/education/:id`, `DELETE /api/education/:id` | Full Education CRUD |
| Skills | `GET /api/skills`, `POST /api/skills`, `PUT /api/skills/:id`, `DELETE /api/skills/:id` | Full Skills CRUD + resume linking |
| Projects | `GET /api/projects`, `POST /api/projects`, `PUT /api/projects/:id`, `DELETE /api/projects/:id` | Full Projects CRUD |
| Experience | `GET /api/experience`, `POST /api/experience`, `PUT /api/experience/:id`, `DELETE /api/experience/:id` | Full Experience CRUD |
| Uploads | `GET /api/uploads`, `POST /api/uploads` | Validates PDF/DOCX, extracts text (`pdf-parse` / `mammoth`), stores in MySQL |
| Claude AI | `GET /api/ai/recommendations`, `POST /api/ai/claude` | AI summary, project polish, resume analyzer, skill recommendations |
| YouTube | `GET /api/youtube/videos?q=...` | YouTube Data API v3 skill tutorial video search |

---

## Database Schema (`skill_loop_db`)

All nine MySQL tables in `database/database.sql` use `InnoDB`, `utf8mb4_unicode_ci`, indexed foreign keys, and `ON DELETE CASCADE`:

```mermaid
erDiagram
    USERS ||--o{ RESUMES : "owns (1:M)"
    USERS ||--o{ SKILLS : "has (1:M)"
    USERS ||--o{ AI_RECOMMENDATIONS : "receives (1:M)"
    USERS ||--o{ UPLOADED_RESUMES : "uploads (1:M)"

    RESUMES ||--o{ EDUCATION : "contains (1:M)"
    RESUMES ||--o{ PROJECTS : "includes (1:M)"
    RESUMES ||--o{ EXPERIENCE : "lists (1:M)"
    RESUMES ||--o{ RESUME_SKILLS : "links (1:M)"
    SKILLS ||--o{ RESUME_SKILLS : "linked_in (1:M)"
```

Tables: `users`, `resumes`, `education`, `skills`, `resume_skills`, `projects`, `experience`, `ai_recommendations`, `uploaded_resumes`.

---

## Localhost Execution Guide (Node.js + Express + XAMPP MySQL)

### Prerequisites
- **Node.js 18+** (with `npm`)
- **XAMPP** (for MySQL / phpMyAdmin)

### Step 1: Start MySQL in XAMPP & Import Database
1. Open the XAMPP Control Panel and start **MySQL** (and Apache if using phpMyAdmin).
2. Open `http://localhost/phpmyadmin` and import `database/database.sql` to create `skill_loop_db` and all 9 tables.

### Step 2: Configure & Start the Express Backend
```bash
cd backend
cp .env.example .env   # On Windows PowerShell: copy .env.example .env
npm install
```
Edit `backend/.env`:
- `PORT=5000`
- `FRONTEND_URL=http://localhost:3000`
- `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=skill_loop_db`, `DB_USER=root`, `DB_PASS=`
- `ANTHROPIC_API_KEY=sk-ant-...`
- `YOUTUBE_API_KEY=AIza...`

Start the Express server:
```bash
npm run dev   # or npm start
```
Verify `http://localhost:5000/api/health` returns `{"success":true,"database":"connected"}`.

### Step 3: Start the Frontend Node.js Dev Server
In a second terminal:
```bash
cd frontend
npm run dev
```
Open `http://localhost:3000` in your browser. `frontend/js/config.js` resolves `BACKEND_URL` automatically for local development.

---

## GitHub & Production Deployment Guide

### 1. Push to GitHub
Ensure `backend/.env` and `node_modules/` are ignored (already listed in `.gitignore`):
```bash
git init
git add .
git commit -m "Skill Loop Node.js + Express + MySQL release"
git branch -M main
git remote add origin https://github.com/<your-username>/skill-loop.git
git push -u origin main
```

### 2. Host MySQL on Railway or Aiven
1. Provision a managed MySQL 8 database on **Railway** or **Aiven**.
2. Import `database/database.sql`.
3. **Database Network Security:**
   - On **Railway**, connect the backend service using Railway's **private network URL** so MySQL is not exposed to the public internet.
   - On **Aiven**, restrict **Trusted Sources / IP Allowlist** to your backend host's outbound IP addresses and require **SSL/TLS** (`DB_SSL=true` or `?ssl=true` in `DATABASE_URL`). Never leave MySQL unrestricted (`0.0.0.0/0`) or commit credentials.

### 3. Deploy the Node.js + Express Backend (Render / Railway / Fly.io)
> **Important:** Static hosts like Vercel/Netlify are for the frontend and do not run a stateful Express server directly. Deploy `backend/` to a dedicated Node.js host such as **Render** (Web Service, Root Directory: `backend`, Build: `npm install`, Start: `npm start`) or **Railway**.

Set these **Environment Variables** on your backend host:
- `NODE_ENV=production`
- `PORT=5000` (or platform-assigned `PORT`)
- `SESSION_SECRET=<long-random-secret>`
- `FRONTEND_URL=https://your-frontend-domain.vercel.app`
- `DATABASE_URL=mysql://user:pass@host:port/skill_loop_db?ssl=true` (or individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL=true`)
- `ANTHROPIC_API_KEY=<your-anthropic-key>`
- `CLAUDE_MODEL=claude-sonnet-4-20250514`
- `YOUTUBE_API_KEY=<your-youtube-data-api-v3-key>`

### 4. Deploy the Frontend (Vercel or Netlify)
1. Update the production URL in `frontend/js/config.js` from `https://your-skill-loop-backend.onrender.com` to your live Express backend URL.
2. Deploy `frontend/` as a static site:
   - **Vercel:** Root Directory = `frontend`, Framework Preset = `Other`, Build Command = *(none)*, Output Directory = `.`
   - **Netlify:** Base directory = `frontend`, Publish directory = `frontend`
3. Verify `FRONTEND_URL` on the Express backend exactly matches your deployed HTTPS frontend URL so CORS (`credentials: true`) and `SameSite=None; Secure` cookies work end-to-end.

### 5. Post-Deployment Verification
1. Open your deployed frontend URL and register a user on `signup.html`.
2. Test `login.html`, `dashboard.html`, `create-resume.html`, `resume-preview.html` (PDF export), `improve-resume.html` (PDF/DOCX upload + Claude analysis), and `skills.html` (Claude recommendations + YouTube tutorials).
3. Once verified, you may safely remove the legacy `backend/api/*.php` and `backend/config/*.php` files if desired.
