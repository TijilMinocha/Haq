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

          {/* Citizen & guest flows work without mandatory login (cases saved in localStorage) */}
          <Route path="/dashboard" element={<DashboardScreen />} />
          <Route path="/assistant" element={<AssistantScreen />} />
          <Route path="/resume" element={<ResumeScreen />} />
          <Route path="/case/:id/created" element={<CaseCreatedScreen />} />
          <Route path="/case/:id/event" element={<EventScreen />} />
          <Route path="/case/:id/scan" element={<ScanScreen />} />
          <Route path="/case/:id/result" element={<ResultScreen />} />
          <Route path="/case/:id/documents" element={<DocumentsScreen />} />
          <Route path="/case/:id/submit" element={<SubmitScreen />} />
          <Route path="/case/:id/alerts" element={<AlertsScreen />} />

          {/* Only Bank Mitra portal requires login */}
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
