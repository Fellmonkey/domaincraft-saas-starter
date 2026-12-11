// App shell: routes + protected layout. Screens are hand-written
// (src/screens), data comes from the generated hooks (src/generated).
import { type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";

import { consumeOAuthTokenFromUrl, useMe } from "./generated/auth";
import { BillingPage, MembersPage, ProjectsPage, SessionBar, TasksPage, WorkspaceSwitcher, useSelectedWorkspace } from "./screens/app";
import { AuthCallbackPage, ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from "./screens/auth";
import { LandingPage } from "./screens/landing";

// OAuth callbacks land on /auth/callback — consume the fragment token
// before anything renders queries against it.
consumeOAuthTokenFromUrl();

function ProtectedLayout({ children }: { children: (workspaceId: string) => ReactNode }) {
  const me = useMe();
  const [workspaceId, setWorkspaceId] = useSelectedWorkspace();
  const location = useLocation();

  if (me.isLoading) return <div className="center-page"><p className="muted">Loading…</p></div>;
  if (me.isError) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">DomainStarter</div>
        <WorkspaceSwitcher value={workspaceId} onChange={setWorkspaceId} />
        <NavLink to="/app/projects">Projects</NavLink>
        <NavLink to="/app/tasks">Tasks</NavLink>
        <NavLink to="/app/members">Members</NavLink>
        <NavLink to="/app/billing">Billing</NavLink>
        <div className="spacer" />
        <SessionBar />
      </aside>
      <main className="main">{children(workspaceId)}</main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/auth/verify-email" element={<VerifyEmailPage />} />
      <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
      <Route path="/app/projects" element={<ProtectedLayout>{(ws) => <ProjectsPage workspaceId={ws} />}</ProtectedLayout>} />
      <Route path="/app/tasks" element={<ProtectedLayout>{(ws) => <TasksPage workspaceId={ws} />}</ProtectedLayout>} />
      <Route path="/app/members" element={<ProtectedLayout>{(ws) => <MembersPage workspaceId={ws} />}</ProtectedLayout>} />
      <Route path="/app/billing" element={<ProtectedLayout>{() => <BillingPage />}</ProtectedLayout>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
