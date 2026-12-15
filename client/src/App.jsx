import { Routes, Route, Navigate } from 'react-router-dom';
import RequireAuth from './components/RequireAuth.jsx';
import PublicLayout from './components/PublicLayout.jsx';
import PortalLayout from './components/PortalLayout.jsx';
import Typing from './components/Typing.jsx';

import Home from './pages/public/Home.jsx';
import Courses from './pages/public/Courses.jsx';
import Contact from './pages/public/Contact.jsx';
import Login from './pages/Login.jsx';

import StudentHome from './pages/student/StudentHome.jsx';
import StudentProgress from './pages/student/StudentProgress.jsx';

import StaffHome from './pages/staff/StaffHome.jsx';
import Students from './pages/staff/Students.jsx';
import Approvals from './pages/staff/Approvals.jsx';
import Enquiries from './pages/staff/Enquiries.jsx';
import Batches from './pages/staff/Batches.jsx';
import Team from './pages/staff/Team.jsx';
import Fees from './pages/staff/Fees.jsx';
import CoursesAdmin from './pages/staff/CoursesAdmin.jsx';
import StudentFees from './pages/student/StudentFees.jsx';
import Receipt from './pages/Receipt.jsx';
import Attendance from './pages/staff/Attendance.jsx';
import Tests from './pages/staff/Tests.jsx';
import TestMarks from './pages/staff/TestMarks.jsx';
import Planner from './pages/staff/Planner.jsx';
import StudentAttendance from './pages/student/StudentAttendance.jsx';
import StudentMarks from './pages/student/StudentMarks.jsx';
import Materials from './pages/staff/Materials.jsx';
import StudentMaterials from './pages/student/StudentMaterials.jsx';
import MyAttendance from './pages/staff/MyAttendance.jsx';
import StaffAttendance from './pages/staff/StaffAttendance.jsx';
import Accounts from './pages/staff/Accounts.jsx';
import Bills from './pages/staff/Bills.jsx';
import Reports from './pages/staff/Reports.jsx';
import QuestionBank from './pages/staff/QuestionBank.jsx';
import OnlineTests from './pages/staff/OnlineTests.jsx';
import OnlineTestResults from './pages/staff/OnlineTestResults.jsx';
import StudentTests from './pages/student/StudentTests.jsx';
import TakeTest from './pages/student/TakeTest.jsx';
import TestResult from './pages/student/TestResult.jsx';
import Knowledge from './pages/staff/Knowledge.jsx';

const APPROVERS = ['owner', 'admin'];

const studentLinks = [
  { to: '/student', label: 'Dashboard', end: true },
  { to: '/student/typing', label: 'Typing practice' },
  { to: '/student/tests', label: 'Online tests' },
  { to: '/student/materials', label: 'Study material' },
  { to: '/student/attendance', label: 'Attendance' },
  { to: '/student/marks', label: 'Test marks' },
  { to: '/student/fees', label: 'My fees' },
  { to: '/student/progress', label: 'My progress' },
];

const staffLinks = [
  { to: '/staff', label: 'Dashboard', end: true },
  { to: '/staff/approvals', label: 'Approvals', roles: APPROVERS },
  { to: '/staff/attendance', label: 'Attendance' },
  { to: '/staff/online-tests', label: 'Online tests' },
  { to: '/staff/questions', label: 'Question bank' },
  { to: '/staff/tests', label: 'Tests & marks' },
  { to: '/staff/planner', label: 'Lecture planner' },
  { to: '/staff/materials', label: 'Study material' },
  { to: '/staff/students', label: 'Students' },
  { to: '/staff/fees', label: 'Fees' },
  { to: '/staff/enquiries', label: 'Enquiries' },
  { to: '/staff/batches', label: 'Batches' },
  { to: '/staff/accounts', label: 'Income & expense' },
  { to: '/staff/bills', label: 'Bills', roles: APPROVERS },
  { to: '/staff/reports', label: 'Reports', roles: APPROVERS },
  { to: '/staff/staff-attendance', label: 'Staff attendance', roles: APPROVERS },
  { to: '/staff/me', label: 'My attendance & leave' },
  { to: '/staff/courses', label: 'Courses & fees', roles: APPROVERS },
  { to: '/staff/knowledge', label: 'AI Knowledge', roles: APPROVERS },
  { to: '/staff/team', label: 'Team', roles: APPROVERS },
];

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="courses" element={<Courses />} />
        <Route path="contact" element={<Contact />} />
        <Route path="typing-test" element={<Typing guest />} />
      </Route>
      <Route path="/login" element={<Login />} />
      <Route
        path="/receipt/:id"
        element={
          <RequireAuth>
            <Receipt />
          </RequireAuth>
        }
      />

      {/* Student portal */}
      <Route
        path="/student"
        element={
          <RequireAuth kind="student">
            <PortalLayout links={studentLinks} />
          </RequireAuth>
        }
      >
        <Route index element={<StudentHome />} />
        <Route path="typing" element={<Typing />} />
        <Route path="tests" element={<StudentTests />} />
        <Route path="tests/:id" element={<TakeTest />} />
        <Route path="tests/:id/result" element={<TestResult />} />
        <Route path="materials" element={<StudentMaterials />} />
        <Route path="attendance" element={<StudentAttendance />} />
        <Route path="marks" element={<StudentMarks />} />
        <Route path="fees" element={<StudentFees />} />
        <Route path="progress" element={<StudentProgress />} />
      </Route>

      {/* Staff portal: owner, admin, faculty */}
      <Route
        path="/staff"
        element={
          <RequireAuth kind="staff">
            <PortalLayout links={staffLinks} />
          </RequireAuth>
        }
      >
        <Route index element={<StaffHome />} />
        <Route path="students" element={<Students />} />
        <Route path="fees" element={<Fees />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="tests" element={<Tests />} />
        <Route path="tests/:id" element={<TestMarks />} />
        <Route path="planner" element={<Planner />} />
        <Route path="materials" element={<Materials />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="online-tests" element={<OnlineTests />} />
        <Route path="online-tests/:id" element={<OnlineTestResults />} />
        <Route path="questions" element={<QuestionBank />} />
        <Route path="me" element={<MyAttendance />} />
        <Route
          path="bills"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <Bills />
            </RequireAuth>
          }
        />
        <Route
          path="reports"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <Reports />
            </RequireAuth>
          }
        />
        <Route
          path="staff-attendance"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <StaffAttendance />
            </RequireAuth>
          }
        />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="batches" element={<Batches />} />
        <Route
          path="approvals"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <Approvals />
            </RequireAuth>
          }
        />
        <Route
          path="courses"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <CoursesAdmin />
            </RequireAuth>
          }
        />
        <Route
          path="knowledge"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <Knowledge />
            </RequireAuth>
          }
        />
        <Route
          path="team"
          element={
            <RequireAuth kind="staff" roles={APPROVERS}>
              <Team />
            </RequireAuth>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
