import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import PrivateRoute from './auth/PrivateRoute'
import PublicRoute from './auth/PublicRoute'
import RoleRoute from './auth/RoleRoute'
import CreateStudentPage from './pages/students/CreateStudentPage'
import { TASK_SCHEDULER, TRADING_LEDGER } from './utils/studentToolAccess'
import DashboardLayout from './components/layout/DashboardLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Unauthorized from "./pages/Unauthorized"
import ProfileView from './pages/profile/ProfileView'
import ProfileEdit from './pages/profile/ProfileEdit'
import ChangePassword from './pages/profile/ChangePassword'
import StudentsPage from './pages/students/StudentsPage'
import StudentDetailsPage from './pages/students/StudentDetailsPage'
import EnrollmentDetailsPage from './pages/enrollment/EnrollmentDetailsPage'  
import AssgnSubmsnDetailsPage from './pages/assignmentSubmissions/AssgnSubmsnDetailsPage'
import AttendanceDetailsPage from './pages/attendance/AttendanceDetailsPage'
import CoursewarePage from './pages/courseware/CoursewarePage'
import EbookPlayer from './pages/ebookplayer/EbookPlayer'
import LectureRecording from './pages/LectureRecording/LectureRecording'
import RecordingsDashboard from './pages/LectureRecording/RecordingsDashboard'
import CoursesPage from './pages/courses/CoursesPage'
import CourseDetailsPage from './pages/courses/CourseDetailsPage'
import RegistrationDetailsPage from './pages/Registrations/RegistrationDetailsPage'
import AllRegistrationsPage from './pages/Registrations/AllRegistrationsPage'
import ChapterDetailsPage from './pages/Chapters/ChapterDetailsPage'
import MonitorsPage from './pages/monitors/MonitorsPage'
import MonitorDetailsPage from './pages/monitors/MonitorDetailsPage'
import EbookDetailsPage from './pages/ebooks/EbookDetailsPage'
import AssignmentDetailsPage from './pages/assignment/AssignmentDetailsPage'
import TopicDetailsPage from './pages/topics/TopicDetailsPage'
import TopicViewPage from './pages/topicContent/TopicViewPage'
import LectureDetailsPage from './pages/Lectures/LectureDetailsPage'
import CourseTemplatesPage from './pages/CourseTemplate/CourseTemplatesPage'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import TradingLedgerPage from './pages/trackers/TradingLedgerPage'
import TaskSchedulerPage from './pages/trackers/TaskSchedulerPage'
import PwaInstallPrompt from './components/pwa/PwaInstallPrompt'
import DropdownSettingsPage from './pages/settings/DropdownSettingsPage'
import AssignmentsDashboardPage from './pages/assignments/AssignmentsDashboardPage'
import CourseOfferingsPage from './pages/courseOfferings/CourseOfferingsPage'
import CourseOfferingDetailsPage from './pages/courseOfferings/CourseOfferingDetailsPage'

function App() {
  return (
  
    <AuthProvider>
      <BrowserRouter>
        <PwaInstallPrompt />
        <Routes>
  <Route path="/" element={<Navigate to="/dashboard" replace />} />
  <Route
     path="/login" element={
    <PublicRoute><Login /></PublicRoute>
    
    } 
    />
  <Route path="/unauthorized" element={<Unauthorized />} />
  <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
  <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />

  {/* Protected Dashboard routes */}
  <Route path="/dashboard" element={<PrivateRoute><DashboardLayout /></PrivateRoute>}>
    <Route index element={<Dashboard />} />
    <Route path="students">
      <Route index element={<RoleRoute roles={["ADMIN", "MONITOR"]}><StudentsPage /></RoleRoute>} /> 
      <Route path="add" element={<RoleRoute roles={["ADMIN"]}><CreateStudentPage /></RoleRoute>} />
      <Route path=":id" element={<RoleRoute roles={["ADMIN", "MONITOR"]}><StudentDetailsPage /></RoleRoute>} />
      <Route path=":id/enrollment/:enrl_id" element={<RoleRoute roles={["ADMIN", "MONITOR"]}><EnrollmentDetailsPage /></RoleRoute>} />
    </Route>
    <Route path="monitors">
      <Route index element={<RoleRoute roles={["ADMIN"]}><MonitorsPage /></RoleRoute>} />
      <Route path=":id" element={<RoleRoute roles={["ADMIN"]}><MonitorDetailsPage /></RoleRoute>} />
    </Route>
    <Route path="assignment-submissions/:id/" element={<RoleRoute roles={["ADMIN", "MONITOR","STUDENT"]}><AssgnSubmsnDetailsPage /></RoleRoute>} />
    <Route path="topics/:topic_id" element={<TopicViewPage />} />
    <Route path="attendance/:id" element={<RoleRoute roles={["ADMIN", "MONITOR"]}><AttendanceDetailsPage /></RoleRoute>} />
    <Route path="courseswares" element={<RoleRoute roles={["STUDENT"]}><CoursewarePage /></RoleRoute>} />
    <Route path="courses">
      <Route index element={<RoleRoute roles={["ADMIN", "MONITOR"]}><CoursesPage /></RoleRoute>} />
      <Route path=":id" element={<RoleRoute roles={["ADMIN", "MONITOR"]}><CourseDetailsPage /></RoleRoute>} />
      <Route path=":id/registrations/:reg_id" element={<RoleRoute roles={["ADMIN"]}><RegistrationDetailsPage /></RoleRoute>} />
      <Route path=":id/chapters/:chapter_id" element={<RoleRoute roles={["ADMIN"]}><ChapterDetailsPage /></RoleRoute>} />
      <Route path=":id/ebooks/:ebook_id" element={<RoleRoute roles={["ADMIN"]}><EbookDetailsPage /></RoleRoute>} />
      <Route path=":id/lectures/:lecture_id" element={<RoleRoute roles={["ADMIN"]}><LectureDetailsPage /></RoleRoute>} />
      <Route path=":id/chapters/:chapter_id/assignments/:assignment_id" element={<RoleRoute roles={["ADMIN"]}><AssignmentDetailsPage /></RoleRoute>} />
      <Route path=":id/chapters/:chapter_id/topics/:topic_id" element={<RoleRoute roles={["ADMIN"]}><TopicDetailsPage /></RoleRoute>} />
    </Route>
    <Route path="course-templates" element={<RoleRoute roles={["ADMIN"]}><CourseTemplatesPage /></RoleRoute>} />
    <Route path="course-offerings">
      <Route index element={<RoleRoute roles={["ADMIN"]}><CourseOfferingsPage /></RoleRoute>} />
      <Route path=":courseType" element={<RoleRoute roles={["ADMIN"]}><CourseOfferingDetailsPage /></RoleRoute>} />
    </Route>
    <Route path="assignments" element={<RoleRoute roles={["ADMIN"]}><AssignmentsDashboardPage /></RoleRoute>} />
    <Route path="registrations" element={<RoleRoute roles={["ADMIN"]}><AllRegistrationsPage /></RoleRoute>} />
    <Route path="lecture-recordings" element={<RoleRoute roles={["ADMIN"]}><RecordingsDashboard /></RoleRoute>} />
    <Route path="ebook-progress" element={<RoleRoute roles={["ADMIN"]}><RecordingsDashboard key="ebooks" mode="ebooks" /></RoleRoute>} />
    <Route path="lecture-attendance" element={<RoleRoute roles={["ADMIN"]}><RecordingsDashboard key="attendance" mode="attendance" /></RoleRoute>} />
    <Route path="ebook-progress" element={<RoleRoute roles={["ADMIN"]}><RecordingsDashboard key="ebooks" mode="ebooks" /></RoleRoute>} />
    <Route path="lecture-attendance" element={<RoleRoute roles={["ADMIN"]}><RecordingsDashboard key="attendance" mode="attendance" /></RoleRoute>} />
    <Route path="trading-ledger" element={<RoleRoute roles={["ADMIN", "STUDENT"]} requiredTool={TRADING_LEDGER}><TradingLedgerPage /></RoleRoute>} />
    <Route path="task-scheduler" element={<RoleRoute roles={["ADMIN", "STUDENT"]} requiredTool={TASK_SCHEDULER}><TaskSchedulerPage /></RoleRoute>} />
    <Route path="settings">
      <Route index element={<Navigate to="dropdowns" replace />} />
      <Route path="dropdowns" element={<RoleRoute roles={["ADMIN"]}><DropdownSettingsPage /></RoleRoute>} />
    </Route>
    
    <Route path="profile" element={<ProfileView />} />
    <Route path="profile/edit" element={<ProfileEdit />} />
    <Route path="profile/change-password" element={<ChangePassword />} />
    <Route path="ebook-player/:ProgressId" element={<RoleRoute roles={["STUDENT"]}><EbookPlayer /></RoleRoute>}  /> 
    <Route path="lecture-recording/:AttendanceId" element={<RoleRoute roles={["STUDENT"]}><LectureRecording /></RoleRoute>}  />
  </Route>
</Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
