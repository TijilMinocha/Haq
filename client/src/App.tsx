import { useSyncExternalStore, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { LandingScreen } from '@/features/landing/LandingScreen';
import { CaseCreatedScreen } from '@/features/cases/CaseCreatedScreen';
import { ResumeScreen } from '@/features/cases/ResumeScreen';
import { EventScreen } from '@/features/event/EventScreen';
import { ScanScreen } from '@/features/scan/ScanScreen';
import { ResultScreen } from '@/features/result/ResultScreen';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { SubmitScreen } from '@/features/submit/SubmitScreen';
import { AlertsScreen } from '@/features/alerts/AlertsScreen';
import { OperatorLoginScreen } from '@/features/operator/OperatorLoginScreen';
import { OperatorCasesScreen } from '@/features/operator/OperatorCasesScreen';
import { DemoScreen } from '@/features/demo/DemoScreen';
import { AssistantScreen } from '@/features/assistant/AssistantScreen';
import { AccountScreen } from '@/features/account/AccountScreen';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { isOperator, subscribeOperator } from '@/lib/authStore';

function RequireAuth({
  children,
  loginPath = '/account',
}: {
  children: ReactNode;
  loginPath?: string;
}) {
  const loggedIn = useSyncExternalStore(subscribeOperator, isOperator);
  const location = useLocation();
  if (!loggedIn) {
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<LandingScreen />} />
          <Route path="/account" element={<AccountScreen />} />
          <Route path="/operator/login" element={<OperatorLoginScreen />} />
          <Route path="/demo" element={<DemoScreen />} />

          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/assistant"
            element={
              <RequireAuth>
                <AssistantScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/resume"
            element={
              <RequireAuth>
                <ResumeScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/created"
            element={
              <RequireAuth>
                <CaseCreatedScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/event"
            element={
              <RequireAuth>
                <EventScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/scan"
            element={
              <RequireAuth>
                <ScanScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/result"
            element={
              <RequireAuth>
                <ResultScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/documents"
            element={
              <RequireAuth>
                <DocumentsScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/submit"
            element={
              <RequireAuth>
                <SubmitScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/case/:id/alerts"
            element={
              <RequireAuth>
                <AlertsScreen />
              </RequireAuth>
            }
          />
          <Route
            path="/operator"
            element={
              <RequireAuth loginPath="/operator/login">
                <OperatorCasesScreen />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
