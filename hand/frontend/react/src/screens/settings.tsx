// Profile and workspace settings, hand-written against generated hooks.
// Avatar upload uses the generated files client (uploadFile returns the
// storage key that the User.avatar file field holds).
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { meKeys, useLogout, useMe, useResendVerification } from "../generated/auth";
import { ApiError, downloadFile, uploadFile } from "../generated/client";
import { usePatchUser, useUpdateWorkspace, useWorkspaces, userKeys } from "../generated/hooks";
import { useSelectedWorkspace } from "./app";
import { Avatar, Badge, Button, Card, Field, Icon, Input } from "../ui";

function firstFieldError(err: unknown, fallback: string): string {
  return err instanceof ApiError ? Object.values(err.fieldErrors())[0] ?? fallback : fallback;
}

function ProfileCard() {
  const me = useMe();
  const queryClient = useQueryClient();
  const patchUser = usePatchUser(me.data?.id ?? "");
  const resend = useResendVerification();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (me.data?.name) setName(me.data.name);
  }, [me.data?.name]);

  // Avatar preview: the file field holds a storage key, resolve it to a blob.
  const avatarKey = me.data?.avatar ?? null;
  useEffect(() => {
    if (!avatarKey) {
      setAvatarUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    downloadFile(avatarKey)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      })
      .catch(() => setAvatarUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [avatarKey]);

  async function onSaveName(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await patchUser.mutateAsync({ name } as never);
      await queryClient.invalidateQueries({ queryKey: meKeys.me });
      setMessage("Profile saved.");
    } catch (err) {
      setError(firstFieldError(err, "Could not save profile"));
    }
  }

  async function onPickAvatar(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMessage("");
    setError("");
    try {
      const uploaded = await uploadFile(file);
      await patchUser.mutateAsync({ avatar: uploaded.key } as never);
      await queryClient.invalidateQueries({ queryKey: meKeys.me });
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      setMessage("Avatar updated.");
    } catch (err) {
      setError(firstFieldError(err, "Could not upload avatar"));
    }
  }

  const user = me.data;
  if (!user) return <p className="muted">Loading profile...</p>;

  return (
    <Card className="section-card">
      <h2>Profile</h2>
      <div className="avatar-row">
        <Avatar name={user.name || user.email} src={avatarUrl} />
        <div>
          <p className="muted" style={{ margin: "0 0 8px" }}>
            Stored as a file field on the user record. Upload replaces the current avatar.
          </p>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickAvatar} />
          <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={patchUser.isPending}>
            <Icon name="upload" small /> Upload avatar
          </Button>
        </div>
      </div>

      <form onSubmit={onSaveName}>
        <Field label="Display name" htmlFor="profile-name">
          <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </Field>
        <Button type="submit" disabled={patchUser.isPending || !name.trim()}>
          {patchUser.isPending ? "Saving..." : "Save name"}
        </Button>
      </form>
      {message ? <p className="success" style={{ marginTop: 12 }}>{message}</p> : null}
      {error ? <p className="form-errors" style={{ marginTop: 12 }}>{error}</p> : null}

      <dl className="kv" style={{ marginTop: 20 }}>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Email status</dt>
        <dd>
          {user.emailConfirmed ? (
            <Badge tone="accent">Verified</Badge>
          ) : (
            <>
              <Badge tone="danger">Not verified</Badge>{" "}
              <Button variant="secondary" onClick={() => resend.mutate({ email: user.email })} disabled={resend.isPending}>
                {resend.isPending ? "Sending..." : "Resend verification"}
              </Button>
            </>
          )}
        </dd>
        <dt>Platform role</dt>
        <dd>{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</dd>
      </dl>
    </Card>
  );
}

function WorkspaceCard() {
  const [workspaceId] = useSelectedWorkspace();
  const { data } = useWorkspaces();
  const workspace = (data?.items ?? []).find((w) => w.id === workspaceId);
  const update = useUpdateWorkspace(workspace?.id ?? "");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (workspace) {
      setName(workspace.name);
      setSlug(workspace.slug);
    }
  }, [workspace?.id, workspace?.name, workspace?.slug]);

  if (!workspace) return null;

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await update.mutateAsync({ name, slug, ownerId: workspace!.ownerId } as never);
      setMessage("Workspace saved.");
    } catch (err) {
      setError(firstFieldError(err, "Could not save workspace"));
    }
  }

  return (
    <Card className="section-card">
      <h2>Workspace</h2>
      <form onSubmit={onSave}>
        <Field label="Workspace name" htmlFor="ws-settings-name">
          <Input id="ws-settings-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Slug" htmlFor="ws-settings-slug">
          <Input id="ws-settings-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
        </Field>
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? "Saving..." : "Save workspace"}
        </Button>
      </form>
      {message ? <p className="success" style={{ marginTop: 12 }}>{message}</p> : null}
      {error ? <p className="form-errors" style={{ marginTop: 12 }}>{error}</p> : null}
    </Card>
  );
}

export function SettingsPage() {
  const logout = useLogout();
  return (
    <div className="rise">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Your profile and the selected workspace.</p>
        </div>
      </div>
      <ProfileCard />
      <WorkspaceCard />
      <Card className="section-card">
        <h2>Account</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Password changes go through the email reset flow, so a lost session cannot lock you out of recovery.
        </p>
        <Button variant="danger" onClick={logout}>
          <Icon name="logout" small /> Sign out everywhere
        </Button>
      </Card>
    </div>
  );
}
