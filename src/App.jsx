import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'
import { useLanguage } from './context/LanguageContext.jsx'
import Navbar from './components/layout/Navbar.jsx'
import ProtectedRoute from './components/layout/ProtectedRoute.jsx'

import LoginPage from './pages/LoginPage.jsx'
import AuthCallback from './pages/AuthCallback.jsx'

// Student pages
import StudentDashboard from './pages/student/StudentDashboard.jsx'
import ModuleView from './pages/student/ModuleView.jsx'
import LessonView from './pages/student/LessonView.jsx'
import HomeworkView from './pages/student/HomeworkView.jsx'
import StudySession from './pages/student/StudySession.jsx'
import Leaderboard from './pages/student/Leaderboard.jsx'
import LearnPath from './pages/student/LearnPath.jsx'
import Profile from './pages/student/Profile.jsx'

// Teacher pages
import TeacherDashboard from './pages/teacher/TeacherDashboard.jsx'
import DeckEditor from './pages/teacher/DeckEditor.jsx'
import ModuleEditor from './pages/teacher/ModuleEditor.jsx'
import LessonEditor from './pages/teacher/LessonEditor.jsx'
import HomeworkEditor from './pages/teacher/HomeworkEditor.jsx'
import HomeworkGrading from './pages/teacher/HomeworkGrading.jsx'
import ClassProgress from './pages/teacher/ClassProgress.jsx'
import StudentDetail from './pages/teacher/StudentDetail.jsx'
import CardAnalytics from './pages/teacher/CardAnalytics.jsx'
import WeeklyTestEditor from './pages/teacher/WeeklyTestEditor.jsx'
import WeeklyTestResults from './pages/teacher/WeeklyTestResults.jsx'
import WeeklyTestSession from './pages/student/WeeklyTestSession.jsx'
import MonthlyTestEditor from './pages/teacher/MonthlyTestEditor.jsx'
import MonthlyTestResults from './pages/teacher/MonthlyTestResults.jsx'
import MonthlyTestSession from './pages/student/MonthlyTestSession.jsx'
import TeacherLiveView from './pages/teacher/TeacherLiveView.jsx'

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import UserManager from './pages/admin/UserManager.jsx'
import SubjectManager from './pages/admin/SubjectManager.jsx'
import AdminReports from './pages/admin/AdminReports.jsx'
import GroupManager from './pages/admin/GroupManager.jsx'

function AppRoutes() {
  const { currentUser, loading } = useAuth()
  const { t } = useLanguage()

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        color: 'var(--outline)',
        fontFamily: 'var(--font-body)',
        fontSize: '0.95rem',
        gap: 12,
      }}>
        <span style={{ fontSize: '1.5rem' }}>🎓</span>
        {t('common.loading')}
      </div>
    )
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: currentUser ? '64px' : '0' }}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        <Route path="/" element={
          currentUser
            ? <Navigate to={`/${currentUser.role}`} replace />
            : <Navigate to="/login" replace />
        } />

        {/* Student */}
        <Route path="/student" element={<ProtectedRoute roles={['student']}><StudentDashboard /></ProtectedRoute>} />
        <Route path="/modules/:moduleId" element={<ProtectedRoute roles={['student','teacher']}><ModuleView /></ProtectedRoute>} />
        <Route path="/modules/:moduleId/lessons/:lessonId" element={<ProtectedRoute><LessonView /></ProtectedRoute>} />
        <Route path="/homework/:homeworkId" element={<ProtectedRoute roles={['student']}><HomeworkView /></ProtectedRoute>} />
        <Route path="/study/:deckId" element={<ProtectedRoute roles={['student']}><StudySession /></ProtectedRoute>} />
        <Route path="/learn" element={<ProtectedRoute roles={['student']}><LearnPath /></ProtectedRoute>} />
        <Route path="/leaderboard" element={<ProtectedRoute roles={['student']}><Leaderboard /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute roles={['student']}><Profile /></ProtectedRoute>} />

        {/* Teacher */}
        <Route path="/teacher" element={<ProtectedRoute roles={['teacher']}><TeacherDashboard /></ProtectedRoute>} />
        <Route path="/teacher/decks/new" element={<ProtectedRoute roles={['teacher']}><DeckEditor /></ProtectedRoute>} />
        <Route path="/teacher/decks/:deckId/edit" element={<ProtectedRoute roles={['teacher']}><DeckEditor /></ProtectedRoute>} />
        <Route path="/teacher/modules/new" element={<ProtectedRoute roles={['teacher']}><ModuleEditor /></ProtectedRoute>} />
        <Route path="/teacher/modules/:moduleId" element={<ProtectedRoute roles={['teacher']}><ModuleEditor /></ProtectedRoute>} />
        <Route path="/teacher/lessons/:lessonId/edit" element={<ProtectedRoute roles={['teacher']}><LessonEditor /></ProtectedRoute>} />
        <Route path="/teacher/homework/new" element={<ProtectedRoute roles={['teacher']}><HomeworkEditor /></ProtectedRoute>} />
        <Route path="/teacher/homework/:homeworkId/edit" element={<ProtectedRoute roles={['teacher']}><HomeworkEditor /></ProtectedRoute>} />
        <Route path="/teacher/homework/:homeworkId/grade" element={<ProtectedRoute roles={['teacher']}><HomeworkGrading /></ProtectedRoute>} />
        <Route path="/teacher/progress" element={<ProtectedRoute roles={['teacher']}><ClassProgress /></ProtectedRoute>} />
        <Route path="/teacher/students/:studentId" element={<ProtectedRoute roles={['teacher']}><StudentDetail /></ProtectedRoute>} />
        <Route path="/teacher/analytics" element={<ProtectedRoute roles={['teacher']}><CardAnalytics /></ProtectedRoute>} />
        <Route path="/teacher/tests/new" element={<ProtectedRoute roles={['teacher']}><WeeklyTestEditor /></ProtectedRoute>} />
        <Route path="/teacher/tests/:testId/edit" element={<ProtectedRoute roles={['teacher']}><WeeklyTestEditor /></ProtectedRoute>} />
        <Route path="/teacher/tests/:testId/results" element={<ProtectedRoute roles={['teacher']}><WeeklyTestResults /></ProtectedRoute>} />
        <Route path="/teacher/tests/:testId/live" element={<ProtectedRoute roles={['teacher']}><TeacherLiveView /></ProtectedRoute>} />
        <Route path="/tests/:testId" element={<ProtectedRoute roles={['student']}><WeeklyTestSession /></ProtectedRoute>} />
        <Route path="/teacher/monthly/new" element={<ProtectedRoute roles={['teacher']}><MonthlyTestEditor /></ProtectedRoute>} />
        <Route path="/teacher/monthly/:testId/edit" element={<ProtectedRoute roles={['teacher']}><MonthlyTestEditor /></ProtectedRoute>} />
        <Route path="/teacher/monthly/:testId/results" element={<ProtectedRoute roles={['teacher']}><MonthlyTestResults /></ProtectedRoute>} />
        <Route path="/teacher/monthly/:testId/live" element={<ProtectedRoute roles={['teacher']}><TeacherLiveView monthly /></ProtectedRoute>} />
        <Route path="/monthly/:testId" element={<ProtectedRoute roles={['student']}><MonthlyTestSession /></ProtectedRoute>} />

        {/* Admin */}
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/users" element={<ProtectedRoute roles={['admin']}><UserManager /></ProtectedRoute>} />
        <Route path="/admin/subjects" element={<ProtectedRoute roles={['admin']}><SubjectManager /></ProtectedRoute>} />
        <Route path="/admin/reports" element={<ProtectedRoute roles={['admin']}><AdminReports /></ProtectedRoute>} />
        <Route path="/admin/groups" element={<ProtectedRoute roles={['admin']}><GroupManager /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </main>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
