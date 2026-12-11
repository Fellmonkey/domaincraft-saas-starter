// App shell: routes + protected layout. Screens are hand-written
// (src/screens), data comes from the generated hooks (src/generated).
import { type ReactNode, useEffect } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";

import { consumeOAuthTokenFromUrl, useMe } from "./generated/auth";
import { useWorkspaces } from "./generated/hooks";
import { BillingPage, MembersPage, ProjectsPage, SessionBar, TasksPage, WorkspaceSwitcher, useSelectedWorkspace } from "./screens/app";
import { AuthCallbackPage, ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from "./screens/auth";
import { LandingPage } from "./screens/landing";
import { SettingsPage } from "./screens/settings";
import { Icon, LogoMark } from "./ui";

// OAuth callbacks land on /auth/callback: consume the fragment token
// before anything renders queries against it.
consumeOAuthTokenFromUrl();

function ProtectedLayout({ children }: { children: (workspaceId: string, setWorkspaceId: (id: string) => void) => ReactNode }) {
  const me = useMe();
  const [workspaceId, setWorkspaceId] = useSelectedWorkspace();
  const workspaces = useWorkspaces();
  const location = useLocation();

  // First workspace wins until the user picks another one (sidebar or chips).
  useEffect(() => {
    const first = workspaces.data?.items[0];
    if (!workspaceId && first) setWorkspaceId(first.id);
  }, [workspaceId, workspaces.data, setWorkspaceId]);

  if (me.isLoading) return <div className="center-page"><p className="muted">Loading...</p></div>;
  if (me.isError) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <LogoMark /> DomainStarter
        </div>
        <WorkspaceSwitcher value={workspaceId} onChange={setWorkspaceId} />
        <NavLink className="nav-link" to="/app/projects"><Icon name="projects" /> Projects</NavLink>
        <NavLink className="nav-link" to="/app/tasks"><Icon name="tasks" /> Tasks</NavLink>
        <NavLink className="nav-link" to="/app/members"><Icon name="members" /> Members</NavLink>
        <NavLink className="nav-link" to="/app/billing"><Icon name="billing" /> Billing</NavLink>
        <NavLink className="nav-link" to="/app/settings"><Icon name="settings" /> Settings</NavLink>
        <div className="spacer" />
        <SessionBar />
      </aside>
      <main className="main">{children(workspaceId, setWorkspaceId)}</main>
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
      <Route path="*" element={<Navigate to="/" replace />} />
      <Route path="/app" element={<Navigate to="/app/projects" replace />} />
      <Route path="/app/projects" element={<ProtectedLayout>{(ws, setWs) => <ProjectsPage workspaceId={ws} onSelectWorkspace={setWs} />}</ProtectedLayout>} />
      <Route path="/app/tasks" element={<ProtectedLayout>{(ws) => <TasksPage workspaceId={ws} />}</ProtectedLayout>} />
      <Route path="/app/members" element={<ProtectedLayout>{(ws) => <MembersPage workspaceId={ws} />}</ProtectedLayout>} />
      <Route path="/app/billing" element={<ProtectedLayout>{() => <BillingPage />}</ProtectedLayout>} />
      <Route path="/app/settings" element={<ProtectedLayout>{() => <SettingsPage />}</ProtectedLayout>} />
    </Routes>
  );
}
