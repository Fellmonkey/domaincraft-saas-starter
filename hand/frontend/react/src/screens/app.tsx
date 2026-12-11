// Protected application screens, hand-written against generated hooks.
// Everything data-shaped comes from generated hooks/schemas; this file
// only composes them (lists, forms, the subscription actions).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";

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
  useDeleteMembership,
  useDeleteProject,
  useDeleteWorkItem,
  projectKeys,
  useMemberships,
  useProjects,
  useSubscriptions,
  useUpdateMembership,
  useUsers,
  useWorkItems,
  useWorkspaces,
  workItemKeys,
} from "../generated/hooks";
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Icon, Input, Select, SkeletonRows, Textarea, type BadgeTone } from "../ui";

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
      <option value="">Select workspace...</option>
      {workspaces.map((w: Workspace) => (
        <option key={w.id} value={w.id}>
          {w.name}
        </option>
      ))}
    </Select>
  );
}

function label(wire: string): string {
  const spaced = wire.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function firstFieldError(err: unknown, fallback: string): string {
  return err instanceof ApiError ? Object.values(err.fieldErrors())[0] ?? fallback : fallback;
}

function ConfirmButton({
  labelText,
  confirmText = "Confirm",
  onConfirm,
}: {
  labelText: string;
  confirmText?: string;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      variant="danger"
      onClick={() => {
        if (armed) {
          onConfirm();
          setArmed(false);
        } else {
          setArmed(true);
        }
      }}
    >
      <Icon name="trash" small /> {armed ? confirmText : labelText}
    </Button>
  );
}

type CrudState<T> = { data: T | undefined; isLoading: boolean; isError: boolean; refetch: () => void };

function QueryBoundary<T>({
  state,
  skeletonRows = 3,
  errorMessage,
  empty,
  children,
}: {
  state: CrudState<T>;
  skeletonRows?: number;
  errorMessage: string;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (state.isLoading) return <SkeletonRows rows={skeletonRows} />;
  if (state.isError) return <ErrorBanner message={errorMessage} onRetry={() => void state.refetch()} />;
  if (!state.data) return <SkeletonRows rows={1} />;
  return <>{children(state.data)}</>;
}

function useUsersMap(): Map<string, { name: string; email: string }> {
  const { data } = useUsers();
  const map = new Map<string, { name: string; email: string }>();
  for (const u of data?.items ?? []) map.set(u.id, { name: u.name, email: u.email });
  return map;
}

const PROJECT_STATUS_TONES: Record<string, BadgeTone> = { active: "accent", archived: "neutral" };
const WORK_STATUS_TONES: Record<string, BadgeTone> = { todo: "neutral", in_progress: "primary", done: "accent" };
const MEMBER_STATUS_TONES: Record<string, BadgeTone> = { pending: "neutral", active: "accent" };
const SUB_STATUS_TONES: Record<string, BadgeTone> = {
  trialing: "primary",
  active: "accent",
  past_due: "danger",
  canceled: "neutral",
};

export function ProjectsPage({
  workspaceId,
  onSelectWorkspace,
}: {
  workspaceId: string;
  onSelectWorkspace: (id: string) => void;
}) {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const workspacesQuery = useWorkspaces();
  const workspaces = workspacesQuery.data?.items ?? [];

  const [wsName, setWsName] = useState("");
  const [slug, setSlug] = useState("");
  const [wsError, setWsError] = useState("");
  const createWorkspace = useCreateWorkspace();

  const [search, setSearch] = useState("");
  const projectsQuery = useProjects();
  // FK fields are not filter paths in the query contract (one-hop paths
  // are), so the workspace narrowing happens client-side over the
  // server-scoped list (the server still enforces membership visibility).
  const projects = (projectsQuery.data?.items ?? []).filter(
    (p: Project) =>
      (!workspaceId || p.workspaceId === workspaceId) &&
      (!search || p.name.toLowerCase().includes(search.toLowerCase())),
  );
  const deleteProject = useDeleteProject();

  const [projName, setProjName] = useState("");
  const [projDescription, setProjDescription] = useState("");
  const [projError, setProjError] = useState("");
  const createProject = useCreateProject();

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

  async function onCreateWorkspace(e: FormEvent) {
    e.preventDefault();
    setWsError("");
    try {
      const created = (await createWorkspace.mutateAsync({
        name: wsName,
        slug,
        ownerId: me.data?.id ?? "",
      } as never)) as Workspace;
      setWsName("");
      setSlug("");
      if (created?.id) onSelectWorkspace(created.id);
    } catch (err) {
      setWsError(firstFieldError(err, "Could not create workspace"));
    }
  }

  async function onCreateProject(e: FormEvent) {
    e.preventDefault();
    setProjError("");
    try {
      await createProject.mutateAsync({
        name: projName,
        description: projDescription || undefined,
        status: "active",
        workspaceId,
        ownerId: me.data?.id ?? "",
      } as never);
      setProjName("");
      setProjDescription("");
    } catch (err) {
      setProjError(firstFieldError(err, "Could not create project"));
    }
  }

  const selected = workspaces.find((w: Workspace) => w.id === workspaceId);

  return (
    <div className="rise">
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {selected ? `Projects in ${selected.name}` : "Pick a workspace in the sidebar to scope projects."}
          </p>
        </div>
      </div>

      <Card className="section-card">
        <h2>Workspaces</h2>
        <QueryBoundary
          state={workspacesQuery}
          errorMessage="Could not load workspaces."
          empty={undefined}
        >
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">No workspaces yet. Create your first one below.</p>
            ) : (
              <div className="chip-row">
                {data.items.map((w: Workspace) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`chip${w.id === workspaceId ? " active" : ""}`}
                    onClick={() => onSelectWorkspace(w.id)}
                  >
                    {w.name}
                  </button>
                ))}
              </div>
            )
          }
        </QueryBoundary>
        <form className="inline-form" onSubmit={onCreateWorkspace} style={{ marginBottom: 0 }}>
          <Field label="New workspace name" htmlFor="ws-name">
            <Input id="ws-name" value={wsName} onChange={(e) => setWsName(e.target.value)} required />
          </Field>
          <Field label="Slug" htmlFor="ws-slug">
            <Input id="ws-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
          </Field>
          <Button type="submit" disabled={createWorkspace.isPending}>
            <Icon name="plus" small /> {createWorkspace.isPending ? "Creating..." : "Create workspace"}
          </Button>
        </form>
        {wsError ? <p className="form-errors" style={{ marginTop: 12 }}>{wsError}</p> : null}
      </Card>

      <Card className="section-card">
        <h2>Projects</h2>
        <Field label="Search loaded projects" htmlFor="proj-search">
          <Input
            id="proj-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name"
          />
        </Field>
        <QueryBoundary
          state={projectsQuery}
          errorMessage="Could not load projects."
          skeletonRows={4}
        >
          {() =>
            projects.length === 0 ? (
              <EmptyState
                title={workspaceId ? "No projects here yet" : "No workspace selected"}
                hint={
                  workspaceId
                    ? "Create the first project below. Free plan workspaces can hold 3 active projects."
                    : "Create or pick a workspace above to start a project."
                }
              />
            ) : (
              <table className="data">
                <thead>
                  <tr><th>Project</th><th>Status</th><th aria-label="Actions" /></tr>
                </thead>
                <tbody>
                  {projects.map((p: Project) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.name}</strong>
                        {p.description ? <div className="muted">{p.description}</div> : null}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <Select
                            value={p.status}
                            disabled={!can("Project", "update")}
                            onChange={(e) => updateProjectStatus.mutate({ project: p, status: e.target.value })}
                            aria-label={`Status of ${p.name}`}
                          >
                            <option value="active">Active</option>
                            <option value="archived">Archived</option>
                          </Select>
                          <Badge tone={PROJECT_STATUS_TONES[p.status] ?? "neutral"}>{label(p.status)}</Badge>
                        </div>
                      </td>
                      <td className="row-actions">
                        {can("Project", "delete") ? (
                          <ConfirmButton
                            labelText="Delete"
                            confirmText="Confirm delete"
                            onConfirm={() => deleteProject.mutate(p.id)}
                          />
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }
        </QueryBoundary>

        <form className="inline-form" onSubmit={onCreateProject} style={{ marginTop: 18, marginBottom: 0 }}>
          <Field label="New project" htmlFor="proj-name">
            <Input id="proj-name" value={projName} onChange={(e) => setProjName(e.target.value)} required disabled={!workspaceId} />
          </Field>
          <Field label="Description (optional)" htmlFor="proj-desc">
            <Input id="proj-desc" value={projDescription} onChange={(e) => setProjDescription(e.target.value)} disabled={!workspaceId} />
          </Field>
          <Button type="submit" disabled={!workspaceId || createProject.isPending}>
            {createProject.isPending ? "Creating..." : "Create project"}
          </Button>
        </form>
        {projError ? <p className="form-errors" style={{ marginTop: 12 }}>{projError}</p> : null}
      </Card>
    </div>
  );
}

function TaskRow({
  task,
  assigneeOptions,
  onChange,
  onDelete,
}: {
  task: WorkItem;
  assigneeOptions: { value: string; label: string }[];
  onChange: (task: WorkItem, patch: Partial<WorkItem>) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <tr>
      <td>
        <strong>{task.title}</strong>
        {task.notes ? <div className="muted">{task.notes}</div> : null}
      </td>
      <td>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Select
            value={task.status}
            onChange={(e) => onChange(task, { status: e.target.value as WorkItem["status"] })}
            aria-label={`Status of ${task.title}`}
          >
            <option value="todo">Todo</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </Select>
          <Badge tone={WORK_STATUS_TONES[task.status] ?? "neutral"}>{label(task.status)}</Badge>
        </div>
      </td>
      <td>
        <Select
          value={task.priority}
          onChange={(e) => onChange(task, { priority: e.target.value as WorkItem["priority"] })}
          aria-label={`Priority of ${task.title}`}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Select>
      </td>
      <td>
        <Select
          value={task.assigneeId ?? ""}
          onChange={(e) => onChange(task, { assigneeId: (e.target.value || null) as WorkItem["assigneeId"] })}
          aria-label={`Assignee of ${task.title}`}
        >
          {assigneeOptions.map((o) => (
            <option key={o.value || "none"} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </td>
      <td>
        <Input
          type="date"
          value={task.dueDate ?? ""}
          onChange={(e) => onChange(task, { dueDate: (e.target.value || null) as WorkItem["dueDate"] })}
          aria-label={`Due date of ${task.title}`}
          style={{ width: "auto" }}
        />
      </td>
      <td className="row-actions">
        <ConfirmButton labelText="Delete" confirmText="Confirm delete" onConfirm={() => onDelete(task.id)} />
      </td>
    </tr>
  );
}

export function TasksPage({ workspaceId }: { workspaceId: string }) {
  const queryClient = useQueryClient();
  const usersMap = useUsersMap();
  const projectsQuery = useProjects();
  const scopedProjects = (projectsQuery.data?.items ?? []).filter(
    (p: Project) => !workspaceId || p.workspaceId === workspaceId,
  );
  const [projectId, setProjectId] = useState("");
  const effectiveProjectId = projectId || scopedProjects[0]?.id || "";

  const membershipsQuery = useMemberships();
  const assigneeOptions = (() => {
    const seen = new Map<string, string>();
    for (const m of membershipsQuery.data?.items ?? []) {
      if (m.workspaceId === workspaceId && m.userId && m.status === "active" && !seen.has(m.userId)) {
        seen.set(m.userId, usersMap.get(m.userId)?.name ?? m.email);
      }
    }
    return [
      { value: "", label: "Unassigned" },
      ...[...seen.entries()].map(([value, labelText]) => ({ value, label: labelText })),
    ];
  })();

  const tasksQuery = useWorkItems();
  const tasks = (tasksQuery.data?.items ?? []).filter((t: WorkItem) => t.projectId === effectiveProjectId);

  const createTask = useCreateWorkItem();
  const deleteTask = useDeleteWorkItem();
  // Status and priority are enums (excluded from generated PATCH DTOs), so
  // edits go through the full-update api function with cache invalidation.
  const updateTask = useMutation({
    mutationFn: (input: { task: WorkItem; patch: Partial<WorkItem> }) =>
      updateWorkItem(input.task.id, { ...input.task, ...input.patch } as never),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: workItemKeys.all }),
  });

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await createTask.mutateAsync({
        title,
        status: "todo",
        priority,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate || undefined,
        projectId: effectiveProjectId,
        workspaceId,
      } as never);
      setTitle("");
      setAssigneeId("");
      setDueDate("");
    } catch (err) {
      setError(firstFieldError(err, "Could not create task"));
    }
  }

  if (!workspaceId) {
    return (
      <div className="rise">
        <h1>Tasks</h1>
        <Card>
          <EmptyState title="Pick a workspace first" hint="Tasks live inside projects, and projects live inside workspaces." />
        </Card>
      </div>
    );
  }

  return (
    <div className="rise">
      <div className="page-head">
        <div>
          <h1>Tasks</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Work items for the selected project.</p>
        </div>
      </div>

      <Card className="section-card">
        <QueryBoundary state={projectsQuery} errorMessage="Could not load projects.">
          {() =>
            scopedProjects.length === 0 ? (
              <EmptyState
                title="No projects in this workspace yet"
                hint="Create a project first, then add tasks to it."
                action={<Link to="/app/projects" className="btn">Go to projects</Link>}
              />
            ) : (
              <Field label="Project" htmlFor="task-project">
                <Select id="task-project" value={effectiveProjectId} onChange={(e) => setProjectId(e.target.value)}>
                  {scopedProjects.map((p: Project) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </Field>
            )
          }
        </QueryBoundary>

        <form className="inline-form" onSubmit={onCreate}>
          <Field label="New task" htmlFor="task-title">
            <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} required disabled={!effectiveProjectId} />
          </Field>
          <Field label="Priority" htmlFor="task-priority">
            <Select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value)} disabled={!effectiveProjectId}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </Field>
          <Field label="Assignee" htmlFor="task-assignee">
            <Select id="task-assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={!effectiveProjectId}>
              {assigneeOptions.map((o) => (
                <option key={o.value || "none"} value={o.value}>{o.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Due date" htmlFor="task-due">
            <Input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={!effectiveProjectId} />
          </Field>
          <Button type="submit" disabled={!effectiveProjectId || createTask.isPending}>
            <Icon name="plus" small /> {createTask.isPending ? "Adding..." : "Add task"}
          </Button>
        </form>
        {error ? <p className="form-errors">{error}</p> : null}

        <QueryBoundary state={tasksQuery} errorMessage="Could not load tasks." skeletonRows={4}>
          {() =>
            tasks.length === 0 ? (
              <EmptyState title="No tasks in this project yet" hint="Add the first one with the form above." />
            ) : (
              <table className="data">
                <thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Assignee</th><th>Due</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {tasks.map((t: WorkItem) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      assigneeOptions={assigneeOptions}
                      onChange={(task, patch) => updateTask.mutate({ task, patch })}
                      onDelete={(id) => deleteTask.mutate(id)}
                    />
                  ))}
                </tbody>
              </table>
            )
          }
        </QueryBoundary>
      </Card>
    </div>
  );
}

function SubscriptionCard({ sub, workspaceName }: { sub: Subscription; workspaceName?: string }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const cancel = useCancelSubscription(sub.id);
  const canceled = sub.status === "canceled";

  return (
    <Card className="section-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ marginBottom: 2 }}>{workspaceName ?? "Workspace"}</h2>
          <p className="muted" style={{ margin: 0 }}>Plan {label(sub.plan)}</p>
        </div>
        <Badge tone={SUB_STATUS_TONES[sub.status] ?? "neutral"}>{label(sub.status)}</Badge>
      </div>
      <dl className="kv" style={{ margin: "16px 0" }}>
        <dt>Seats</dt>
        <dd>{sub.seats}</dd>
        {sub.currentPeriodEnd ? (
          <>
            <dt>Current period ends</dt>
            <dd>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(sub.currentPeriodEnd))}</dd>
          </>
        ) : null}
        {sub.stripeCustomerId ? (
          <>
            <dt>Stripe customer</dt>
            <dd className="mono">{sub.stripeCustomerId}</dd>
          </>
        ) : null}
      </dl>
      {message ? <p className={message.startsWith("Subscription canceled") ? "success" : "form-errors"}>{message}</p> : null}
      {!canceled ? (
        <form
          className="inline-form"
          style={{ marginBottom: 0 }}
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await cancel.mutateAsync({ reason: reason || undefined });
              setMessage("Subscription canceled.");
            } catch (err) {
              setMessage(firstFieldError(err, "Cancel failed. You may not have the Admin role."));
            }
          }}
        >
          <Field label="Cancellation reason (optional)" htmlFor={`cancel-reason-${sub.id}`}>
            <Input id={`cancel-reason-${sub.id}`} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Button type="submit" variant="danger" disabled={cancel.isPending}>
            {cancel.isPending ? "Canceling..." : "Cancel subscription"}
          </Button>
        </form>
      ) : null}
      <p className="muted" style={{ marginTop: 12 }}>
        This calls the declarative <span className="mono">cancel</span> action (Admin role) generated from domain.yaml.
        Plan changes arrive through the <span className="mono">stripeWebhook</span> project action.
      </p>
    </Card>
  );
}

export function BillingPage() {
  const subsQuery = useSubscriptions();
  const workspacesQuery = useWorkspaces();
  const workspaceNames = new Map<string, string>(
    (workspacesQuery.data?.items ?? []).map((w: Workspace) => [w.id, w.name]),
  );

  return (
    <div className="rise">
      <div className="page-head">
        <div>
          <h1>Billing</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            One subscription per workspace. Plan limits (projects, seats) follow the plan.
          </p>
        </div>
      </div>
      <QueryBoundary state={subsQuery} errorMessage="Could not load subscriptions." skeletonRows={2}>
        {(data) =>
          data.items.length === 0 ? (
            <Card>
              <EmptyState title="No subscription yet" hint="Create a workspace first. It starts on the Free plan." />
            </Card>
          ) : (
            data.items.map((sub: Subscription) => (
              <SubscriptionCard key={sub.id} sub={sub} workspaceName={workspaceNames.get(sub.workspaceId)} />
            ))
          )
        }
      </QueryBoundary>
    </div>
  );
}

function MembershipRow({
  membership,
  isSelf,
  onRemove,
}: {
  membership: Membership;
  isSelf: boolean;
  onRemove: (id: string) => void;
}) {
  const update = useUpdateMembership(membership.id);
  const isOwner = membership.role === "owner";
  return (
    <tr>
      <td>{membership.email}</td>
      <td>
        {isOwner ? (
          <Badge tone="primary">{label(membership.role)}</Badge>
        ) : (
          <Select
            value={membership.role}
            onChange={(e) =>
              update.mutate({
                workspaceId: membership.workspaceId,
                userId: membership.userId,
                email: membership.email,
                role: e.target.value,
                status: membership.status,
              } as never)
            }
            aria-label={`Role of ${membership.email}`}
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </Select>
        )}
      </td>
      <td>
        <Badge tone={MEMBER_STATUS_TONES[membership.status] ?? "neutral"}>{label(membership.status)}</Badge>
      </td>
      <td className="row-actions">
        {!isOwner && !isSelf ? (
          <ConfirmButton labelText="Remove" confirmText="Confirm remove" onConfirm={() => onRemove(membership.id)} />
        ) : null}
      </td>
    </tr>
  );
}

export function MembersPage({ workspaceId }: { workspaceId: string }) {
  const me = useMe();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [error, setError] = useState("");
  // FK fields are not filter paths in the query contract (one-hop paths
  // are), so the workspace narrowing happens client-side over the
  // server-scoped list (the server still enforces membership visibility).
  const membershipsQuery = useMemberships();
  const memberships = (membershipsQuery.data?.items ?? []).filter(
    (m: Membership) => !workspaceId || m.workspaceId === workspaceId,
  );
  const subsQuery = useSubscriptions();
  const subscription = (subsQuery.data?.items ?? []).find((s: Subscription) => s.workspaceId === workspaceId);
  const seatsUsed = memberships.filter(
    (m: Membership) => m.status === "active" || m.status === "pending",
  ).length;
  const invite = useCreateMembership();
  const remove = useDeleteMembership();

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
      setError(firstFieldError(err, "Could not send invite"));
    }
  }

  if (!workspaceId) {
    return (
      <div className="rise">
        <h1>Members</h1>
        <Card>
          <EmptyState title="Pick a workspace first" hint="Members belong to a workspace. Create one on the Projects page." />
        </Card>
      </div>
    );
  }

  return (
    <div className="rise">
      <div className="page-head">
        <div>
          <h1>Members</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {subscription
              ? `${seatsUsed} of ${subscription.seats} seats used on the ${label(subscription.plan)} plan. Pending invites reserve a seat.`
              : "Pending invites reserve a seat. Accounts activate when the invited user registers."}
          </p>
        </div>
      </div>

      <Card className="section-card">
        <form className="inline-form" onSubmit={onInvite}>
          <Field label="Invite email" htmlFor="invite-email">
            <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Role" htmlFor="invite-role">
            <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          <Button type="submit" disabled={invite.isPending}>
            <Icon name="plus" small /> {invite.isPending ? "Sending..." : "Send invite"}
          </Button>
        </form>
        {error ? <p className="form-errors">{error}</p> : null}

        <QueryBoundary state={membershipsQuery} errorMessage="Could not load members." skeletonRows={3}>
          {() =>
            memberships.length === 0 ? (
              <EmptyState title="No members yet" hint="Invite the first teammate above." />
            ) : (
              <table className="data">
                <thead><tr><th>Email</th><th>Role</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {memberships.map((m: Membership) => (
                    <MembershipRow
                      key={m.id}
                      membership={m}
                      isSelf={m.userId === me.data?.id}
                      onRemove={(id) => remove.mutate(id)}
                    />
                  ))}
                </tbody>
              </table>
            )
          }
        </QueryBoundary>
      </Card>
    </div>
  );
}

export function SessionBar() {
  const me = useMe();
  const logout = useLogout();
  return (
    <div className="session-block">
      <p>{me.data?.email ?? "..."}</p>
      <Button variant="secondary" onClick={logout}>
        <Icon name="logout" small /> Sign out
      </Button>
    </div>
  );
}
