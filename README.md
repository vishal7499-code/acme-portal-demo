# ACME Portal
**Live demo:** https://acme-portal-silk.vercel.app

| Role | Login |
|---|---|
| Student | Student ID `ACME2026-0002` · PIN `1639` |
| Faculty | Mobile `9000000001` · Password `demo1234` |

The first load can take up to a minute while the free server wakes up.

One website for **ACME Computer Institute, Gwalior**: a public website, a student portal with **CodeType AI** typing practice, and a staff portal for admissions, approvals, enquiries and batches.

**Stack:** MongoDB · Express · React (Vite) · Node.js · JWT · role-based access

## Who sees what

| User | Login | Can do |
|---|---|---|
| Visitor | none | See courses, send an enquiry, book a free demo class, take 2 free typing tests |
| Student | Student ID + 4-digit PIN | Dashboard, typing practice (results saved), progress |
| Faculty | Mobile + password | Add admissions (sent for approval), see **only their own batches**, manage enquiries |
| Admin / Owner | Mobile + password | Approve or reject admissions, create student logins, reset PINs, block students, manage batches and staff |

Every admission records **who added it** and **who approved it**.

## Phase 1 features
- Public website: Home, Courses, Contact/enquiry, demo class booking, free typing test
- Website enquiries go straight into the staff Enquiries list, with simple spam protection
- Admission → approval → automatic **Student ID** (e.g. `ACME2026-0001`) and **PIN**
- Login details shared on **WhatsApp** in one click
- Batches can hold students of different courses; faculty are assigned to batches
- Staff dashboard with pending approvals, new enquiries and demo bookings
- Student typing results saved to MongoDB

## Run it locally

### 1. Backend
```bash
cd server
copy .env.example .env        # Mac/Linux: cp .env.example .env
```
In `server/.env`, set `MONGO_URI` (end it with `/acme-portal`) and a long `JWT_SECRET`. Then:
```bash
npm install
npm run seed:courses
npm run create:staff -- owner "Owner Name" 9876543210 ownerpass123
npm run create:staff -- admin "Vishal Jha" 9xxxxxxxxx yourpass123
npm run dev
```

### 2. Frontend (second terminal)
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173

### 3. First-time setup in the app
1. Log in as **Staff** with the admin mobile and password.
2. **Team** → add each faculty member (mobile + password).
3. **Batches** → create batches and tick the teachers for each.
4. **Students** → add an admission. As admin it is approved at once and shows the Student ID + PIN.
5. Log out, choose **Student** and log in with that Student ID + PIN.

Fill in the institute's phone, address and WhatsApp number in `client/src/config/site.js`, and course fees/durations in `server/scripts/seed-courses.js` (before seeding) or in the database.

## Deployment
- **Database:** MongoDB Atlas (Network Access: allow 0.0.0.0/0)
- **Backend:** Render web service, root directory `server`, build `npm install`, start `npm start`, health check `/api/health`.
  Environment: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (the Vercel address), `NODE_ENV=production`
- **Frontend:** Vercel, root directory `client` (Vite). Environment: `VITE_API_URL=https://<render-service>.onrender.com/api`.
  `client/vercel.json` sends every page to `index.html`, so refreshing any page works.
- Every `git push` to `main` redeploys both automatically.

## API

| Method | Route | Who |
|---|---|---|
| GET | /api/public/courses | Anyone |
| POST | /api/public/enquiries | Anyone |
| POST | /api/auth/staff/login · /api/auth/student/login | Anyone |
| GET | /api/auth/me | Logged in |
| GET/POST | /api/student/me · /results · /summary | Student |
| GET/POST/PATCH | /api/students | Staff (faculty: own batches) |
| POST | /api/students/:id/approve · /reject · /reset-pin | Owner/Admin |
| GET/POST/PATCH | /api/batches | Staff (create/edit: Owner/Admin) |
| GET/POST/PATCH | /api/enquiries | Staff |
| GET/POST/PATCH | /api/team | Owner/Admin |
| GET | /api/dashboard | Staff |

## Roadmap
- [x] **Phase 1:** website, 3-role login, admissions + approvals, batches, enquiries, typing in student portal
- [x] **Phase 2:** fees (Cash / Online P / Online V), approvals, printable receipts, due list with WhatsApp reminders, course & fee editing, student fee page; security: login lockout, auto-logout, backups
- [x] **Phase 3:** attendance (P/A/L, monthly report), Saturday tests & marks with average and rank, weekly lecture planner, student attendance/marks/class diary
- [x] **Study material:** notes (Google Drive) and video lectures (YouTube unlisted) shared by batch, played inside the portal, with student progress and "who watched"
- [x] **Phase 4:** staff check-in/out, daily register & monthly report, leave requests with approval, income & expense with daybook (Cash / Online P / Online V), monthly bill reminders, printable monthly report
- [x] **Online tests:** MCQ question bank (typed or imported from Excel CSV, Hindi supported), timed MCQ tests with shuffled questions/options, auto-submit, one attempt, tab-switch tracking, results after the window closes, question analysis; practical tests marked with a checklist; scores flow into Tests & marks
- [ ] **Phase 5:** import old Excel data, Hindi typing, AI tutor, Flutter app
