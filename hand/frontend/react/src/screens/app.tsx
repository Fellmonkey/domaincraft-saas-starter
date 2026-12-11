// Protected application screens — hand-written against generated hooks.
// Everything data-shaped comes from generated hooks/schemas; this file
// only composes them (lists, forms, the subscription actions).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { useCan, useLogout, useMe } from "../generated/auth";
import { ApiError } from "../generated/client";
import type { Membership, Project, Subscription, WorkItem, Workspace } from "../generated/types";
import { updateProject, updateWorkItem } from "../generated/api";
import {
  useCancelSubscription,
  useCreateMembership,
  useCreateProject,
  useCreateWorkItem,
  useCreateWorkspace,
  useDeleteProject,
  projectKeys,
  useMemberships,
  useProjects,
  useSubscriptions,
  useWorkItems,
  useWorkspaces,
  workItemKeys,
} from "../generated/hooks";
import { Button, Field, Input, Select } from "../ui";

export function useSelectedWorkspace(): [string, (id: string) => void] {
  const [id, setId] = useState(() => localStorage.getItem("dc_workspace") ?? "");
  const select = (next: string) => {
    setId(next);
    localStorage.setItem("dc_workspace", next);
  };
  return [id, select];
}

export function WorkspaceSwitcher({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useWorkspaces();
  const workspaces = data?.items ?? [];
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Workspace">
      <option value="">Select workspace…</option>
      {workspaces.map((w: Workspace) => (
        <option key={w.id} value={w.id}>
          {w.name}
        </option>
      ))}
    </Select>
  );
}

export function ProjectsPage({ workspaceId }: { workspaceId: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const createWorkspace = useCreateWorkspace();
  const { data } = useWorkspaces();
  const me = useMe();
  // FK fields are not filter paths in the query contract (one-hop paths
  // are), so the workspace narrowing happens client-side over the
  // server-scoped list (the server still enforces membership visibility).
  const projectsQuery = useProjects();
  const projects = {
    data: projectsQuery.data
      ? { ...projectsQuery.data, items: projectsQuery.data.items.filter((p: Project) => !workspaceId || p.workspaceId === workspaceId) }
      : undefined,
  };
  const createProject = useCreateProject();
  const queryClient = useQueryClient();
  // Status is an enum (excluded from generated PATCH DTOs): go through the
  // full-update api function and invalidate the entity cache.
  const updateProjectStatus = useMutation({
    mutationFn: (input: { project: Project; status: string }) =>
      updateProject(input.project.id, {
        name: input.project.name,
        description: input.project.description,
        status: input.status,
        ownerId: input.project.ownerId,
        workspaceId: input.project.workspaceId,
      } as never),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
  const deleteProject = useDeleteProject();
  const can = useCan();

  async function onCreateWorkspace(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await createWorkspace.mutateAsync({ name, slug, ownerId: me.data?.id ?? "" } as never);
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.fieldErrors())[0] ?? "Could not create workspace" : "Could not create workspace");
    }
  }

  return (
    <div>
      <h1>Projects</h1>
      <form className="inline-form" onSubmit={onCreateWorkspace}>
        <Field label="New workspace name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Slug">
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} required />
        </Field>
        <Button type="submit" disabled={createWorkspace.isPending}>Create workspace</Button>
      </form>
      {error ? <p className="form-errors">{error}</p> : null}
      <p className="muted">
        {data?.totalCount ?? 0} workspace(s). Pick one in the sidebar to scope projects.
      </p>

      <table className="data">
        <thead>
          <tr><th>Name</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {(projects.data?.items ?? []).map((p: Project) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>
                <Select
                  value={p.status}
                  disabled={!can("Project", "update")}
                  onChange={(e) => updateProjectStatus.mutate({ project: p, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </Select>
              </td>
              <td className="row-actions">
                {can("Project", "delete") ? (
                  <Button variant="danger" onClick={() => deleteProject.mutate(p.id)}>Delete</Button>
                ) : null}
              </td>
            </tr>
          ))}
          {projects.data && projects.data.items.length === 0 ? (
            <tr><td colSpan={3} className="muted">No projects yet in this workspace.</td></tr>
          ) : null}
        </tbody>
      </table>

      <CreateProjectForm workspaceId={workspaceId} onCreate={async (input) => { await createProject.mutateAsync(input); }} />
    </div>
  );
}

function CreateProjectForm({
  workspaceId,
  onCreate,
}: {
  workspaceId: string;
  onCreate: (input: never) => Promise<unknown>;
}) {
  const [name, setName] = useState("");
  const me = useMe();
  if (!workspaceId) return null;
  return (
    <form
      className="inline-form"
      style={{ marginTop: 18 }}
      onSubmit={async (e) => {
        e.preventDefault();
        await onCreate({ name, workspaceId, ownerId: me.data?.id ?? "" } as never);
        setName("");
      }}
    >
      <Field label="New project">
        <Input value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Button type="submit">Create project</Button>
    </form>
  );
}

export function TasksPage({ workspaceId }: { workspaceId: string }) {
  const { data: projects } = useProjects();
  const scopedProjects = (projects?.items ?? []).filter((p: Project) => !workspaceId || p.workspaceId === workspaceId);
  const [projectId, setProjectId] = useState("");
  const effectiveProjectId = projectId || scopedProjects[0]?.id || "";
  const tasksQuery = useWorkItems();
  const tasks = {
    data: tasksQuery.data
      ? { ...tasksQuery.data, items: tasksQuery.data.items.filter((t: WorkItem) => t.projectId === effectiveProjectId) }
      : undefined,
  };
  const createTask = useCreateWorkItem();
  const queryClient = useQueryClient();
  // Status is an enum: generated PATCH excludes enums, so status changes go
  // through the full-update api function with cache invalidation.
  const updateTaskStatus = useMutation({
    mutationFn: (input: { id: string; status: string }) => updateWorkItem(input.id, { status: input.status } as never),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: workItemKeys.all }),
  });
  const [title, setTitle] = useState("");

  return (
    <div>
      <h1>Tasks</h1>
      <Field label="Project">
        <Select value={effectiveProjectId} onChange={(e) => setProjectId(e.target.value)}>
          {scopedProjects.map((p: Project) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
      </Field>
      <form
        className="inline-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await createTask.mutateAsync({ title, projectId: effectiveProjectId, workspaceId } as never);
          setTitle("");
        }}
      >
        <Field label="New task">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Button type="submit" disabled={!effectiveProjectId}>Add task</Button>
      </form>
      <table className="data">
        <thead><tr><th>Title</th><th>Status</th><th>Priority</th><th>Assignee</th></tr></thead>
        <tbody>
          {(tasks.data?.items ?? []).map((t: WorkItem) => (
            <tr key={t.id}>
              <td>{t.title}</td>
              <td>
                <Select value={t.status} onChange={(e) => updateTaskStatus.mutate({ id: t.id, status: e.target.value })}>
                  <option value="todo">Todo</option>
                  <option value="in_progress">In progress</option>
                  <option value="done">Done</option>
                </Select>
              </td>
              <td>{t.priority}</td>
              <td>{t.assigneeId ?? "—"}</td>
            </tr>
          ))}
          {tasks.data && tasks.data.items.length === 0 ? (
            <tr><td colSpan={4} className="muted">No tasks in this project yet.</td></tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function BillingPage() {
  const { data } = useSubscriptions();
  const sub: Subscription | undefined = data?.items[0];
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const cancel = useCancelSubscription(sub?.id ?? "");

  if (!sub) return <p className="muted">No subscription yet — create a workspace first.</p>;
  return (
    <div>
      <h1>Billing</h1>
      <div className="card" style={{ maxWidth: 520 }}>
        <p><strong>Plan:</strong> {sub.plan}</p>
        <p><strong>Status:</strong> {sub.status}</p>
        <p><strong>Seats:</strong> {sub.seats}</p>
        {sub.currentPeriodEnd ? <p><strong>Current period ends:</strong> {sub.currentPeriodEnd}</p> : null}
        {message ? <p className="success">{message}</p> : null}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await cancel.mutateAsync({ reason: reason || undefined });
              setMessage("Subscription canceled.");
            } catch (err) {
              setMessage(err instanceof ApiError ? "Cancel failed — you may not have the Admin role." : "Cancel failed.");
            }
          }}
        >
          <Field label="Cancellation reason (optional)">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Button type="submit" variant="danger" disabled={cancel.isPending}>
            {cancel.isPending ? "Canceling…" : "Cancel subscription"}
          </Button>
        </form>
        <p className="muted" style={{ marginTop: 12 }}>
          This calls the declarative <code>cancel</code> action (Admin role) generated from `domain.yaml`.
        </p>
      </div>
    </div>
  );
}

export function MembersPage({ workspaceId }: { workspaceId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [error, setError] = useState("");
  // FK fields are not filter paths in the query contract (one-hop paths
  // are), so the workspace narrowing happens client-side over the
  // server-scoped list (the server still enforces membership visibility).
  const membershipsQuery = useMemberships();
  const memberships = membershipsQuery.data?.items.filter(
    (m: Membership) => !workspaceId || m.workspaceId === workspaceId,
  ) ?? [];
  const invite = useCreateMembership();

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      // A pending invite reserves a seat; it activates when the invited
      // user registers with this email (see AuthService hand hook).
      await invite.mutateAsync({ workspaceId, email, role, status: "pending" });
      setEmail("");
      setRole("member");
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.fieldErrors())[0] ?? "Could not send invite" : "Could not send invite");
    }
  }

  if (!workspaceId) {
    return (
      <div>
        <h1>Members</h1>
        <p className="muted">Pick a workspace in the sidebar to manage its members.</p>
      </div>
    );
  }

  return (
    <div>
      <h1>Members</h1>
      <form className="inline-form" onSubmit={onInvite}>
        <Field label="Invite email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </Select>
        </Field>
        <Button type="submit" disabled={invite.isPending}>Send invite</Button>
      </form>
      {error ? <p className="form-errors">{error}</p> : null}
      <table className="data">
        <thead><tr><th>Email</th><th>Role</th><th>Status</th></tr></thead>
        <tbody>
          {memberships.map((m: Membership) => (
            <tr key={m.id}>
              <td>{m.email}</td>
              <td>{m.role}</td>
              <td>{m.status}</td>
            </tr>
          ))}
          {membershipsQuery.data && memberships.length === 0 ? (
            <tr><td colSpan={3} className="muted">No members yet in this workspace.</td></tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function SessionBar() {
  const me = useMe();
  const logout = useLogout();
  return (
    <div>
      <p className="muted">{me.data?.email ?? "…"}</p>
      <Button variant="secondary" onClick={logout}>Sign out</Button>
    </div>
  );
}
