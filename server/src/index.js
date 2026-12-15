import './env.js'; // must be the first import
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB } from './config/db.js';
import { errorHandler } from './utils/http.js';
import publicRoutes from './routes/public.routes.js';
import authRoutes from './routes/auth.routes.js';
import studentPortalRoutes from './routes/student.routes.js';
import studentsRoutes from './routes/students.routes.js';
import batchRoutes from './routes/batches.routes.js';
import enquiryRoutes from './routes/enquiries.routes.js';
import teamRoutes from './routes/team.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import feeRoutes from './routes/fees.routes.js';
import courseRoutes from './routes/courses.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import testRoutes from './routes/tests.routes.js';
import plannerRoutes from './routes/planner.routes.js';
import materialRoutes from './routes/materials.routes.js';
import staffAttendanceRoutes from './routes/staffAttendance.routes.js';
import leaveRoutes from './routes/leaves.routes.js';
import accountRoutes from './routes/accounts.routes.js';
import billRoutes from './routes/bills.routes.js';
import reportRoutes from './routes/reports.routes.js';
import questionRoutes from './routes/questions.routes.js';
import onlineTestRoutes from './routes/onlineTests.routes.js';
import studentTestRoutes from './routes/studentTests.routes.js';
import askRoutes from './routes/ask.routes.js';
import knowledgeRoutes from './routes/knowledge.routes.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet()); // standard security headers
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '100kb' }));

// Log each request while developing
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(req.method, req.originalUrl);
    next();
  });
}

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'ACME Portal' }));
app.use('/api/public/ask', askRoutes); // "Ask ACME" chatbot (before /api/public)
app.use('/api/public', publicRoutes); // website: courses, enquiry form
app.use('/api/auth', authRoutes); // staff + student login
app.use('/api/student/online-tests', studentTestRoutes); // students take online tests (before /api/student)
app.use('/api/student', studentPortalRoutes); // logged-in student's own data
app.use('/api/students', studentsRoutes); // staff: admissions + approvals
app.use('/api/batches', batchRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/fees', feeRoutes); // payments, receipts, dues
app.use('/api/courses', courseRoutes); // course & fee editing
app.use('/api/attendance', attendanceRoutes);
app.use('/api/tests', testRoutes); // weekly tests & marks
app.use('/api/planner', plannerRoutes); // lecture planner
app.use('/api/materials', materialRoutes); // notes & video lectures
app.use('/api/staff-attendance', staffAttendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/accounts', accountRoutes); // income & expense, daybook
app.use('/api/bills', billRoutes); // monthly bill reminders
app.use('/api/reports', reportRoutes);
app.use('/api/questions', questionRoutes); // MCQ question bank
app.use('/api/online-tests', onlineTestRoutes); // online MCQ & practical tests
app.use('/api/knowledge', knowledgeRoutes); // chatbot knowledge (owner/admin)

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`ACME Portal API running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
