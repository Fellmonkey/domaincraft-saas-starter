// Auth screens, written by hand against the generated auth hooks
// (generated/auth.ts). Swap/add screens freely; regeneration never
// touches this file.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  beginOAuth,
  consumeOAuthTokenFromUrl,
  useForgotPassword,
  useLogin,
  useRegister,
  useResendVerification,
  useResetPassword,
  useVerifyEmail,
} from "../generated/auth";
import { ApiError } from "../generated/client";
import { AuthProviders } from "../generated/types";
import { Button, Card, Field, Input, LogoMark } from "../ui";

function useFormErrors(): [Record<string, string>, (e: unknown) => void] {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const capture = (e: unknown) => {
    if (e instanceof ApiError) setErrors(e.fieldErrors());
    else setErrors({ form: "Something went wrong. Please try again." });
  };
  return [errors, capture];
}

function OAuthButtons() {
  if ((AuthProviders as readonly string[]).length === 0) return null;
  return (
    <>
      <div className="divider">or continue with</div>
      <div className="oauth-row">
        {AuthProviders.map((provider) => (
          <Button key={provider} variant="secondary" onClick={() => beginOAuth(provider)}>
            {provider[0].toUpperCase() + provider.slice(1)}
          </Button>
        ))}
      </div>
    </>
  );
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, capture] = useFormErrors();
  const login = useLogin();
  const navigate = useNavigate();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await login.mutateAsync({ email, password });
      navigate("/app/projects");
    } catch (err) {
      capture(err);
    }
  }

  return (
    <div className="center-page">
      <Card>
        <div className="auth-card">
          <div className="brand-row"><LogoMark /> DomainStarter</div>
          <h1>Sign in</h1>
          <form onSubmit={onSubmit}>
            {errors.form ? <p className="form-errors">{errors.form}</p> : null}
            <Field label="Email" error={errors.email}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Password" error={errors.password}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </Field>
            <Button type="submit" disabled={login.isPending} style={{ width: "100%", justifyContent: "center" }}>
              {login.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <OAuthButtons />
          <p className="muted" style={{ marginTop: 16 }}>
            No account? <Link to="/register">Register</Link> · <Link to="/auth/forgot-password">Forgot password?</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, capture] = useFormErrors();
  const [sent, setSent] = useState(false);
  const register = useRegister();
  const resend = useResendVerification();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      // The generated RegisterRequest is {email, password} by contract;
      // display name is set later from the profile (not a register field).
      await register.mutateAsync({ email, password });
      setSent(true);
    } catch (err) {
      capture(err);
    }
  }

  if (sent) {
    return (
      <div className="center-page">
        <Card>
          <div className="auth-card">
            <h1>Check your email</h1>
            <p className="muted">
              We sent a verification link to {email}. Verify it, then sign in. With the default log mail provider the
              link is in the API log.
            </p>
            <Button
              variant="secondary"
              onClick={() => resend.mutate({ email })}
              disabled={resend.isPending}
            >
              {resend.isPending ? "Sending…" : "Resend verification email"}
            </Button>
            <p className="muted" style={{ marginTop: 16 }}>
              <Link to="/login">Back to sign in</Link>
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="center-page">
      <Card>
        <div className="auth-card">
          <div className="brand-row"><LogoMark /> DomainStarter</div>
          <h1>Create account</h1>
          <form onSubmit={onSubmit}>
            {errors.form ? <p className="form-errors">{errors.form}</p> : null}
            <Field label="Email" error={errors.email}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Password" error={errors.password}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            </Field>
            <Button type="submit" disabled={register.isPending} style={{ width: "100%", justifyContent: "center" }}>
              {register.isPending ? "Creating…" : "Create account"}
            </Button>
          </form>
          <p className="muted">You'll set your display name in Settings after signing in.</p>
          <OAuthButtons />
          <p className="muted" style={{ marginTop: 16 }}>
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const verify = useVerifyEmail();
  const resend = useResendVerification();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (token && !done && !verify.isPending && !verify.isSuccess) {
      verify.mutate({ token }, { onSuccess: () => setDone(true) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="center-page">
      <Card>
        <div className="auth-card">
          <div className="brand-row"><LogoMark /> DomainStarter</div>
          <h1>Verify your email</h1>
          {verify.isPending ? <p className="muted">Verifying…</p> : null}
          {done ? <p className="success">Email verified. You can now sign in.</p> : null}
          {verify.isError ? (
            <>
              <p className="form-errors">The link is invalid or has expired. Request a new one:</p>
              {resend.isSuccess ? (
                <p className="success">Verification email sent. Check your inbox (or the API log with the log mail provider).</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    resend.mutate({ email });
                  }}
                >
                  <Field label="Email">
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                  </Field>
                  <Button type="submit" disabled={resend.isPending} style={{ width: "100%", justifyContent: "center" }}>
                    {resend.isPending ? "Sending…" : "Resend verification email"}
                  </Button>
                </form>
              )}
            </>
          ) : null}
          <Link to="/login">Go to sign in</Link>
        </div>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const forgot = useForgotPassword();
  return (
    <div className="center-page">
      <Card>
        <div className="auth-card">
          <div className="brand-row"><LogoMark /> DomainStarter</div>
          <h1>Forgot password</h1>
          {forgot.isSuccess ? (
            <p className="success">If an account exists for that email, a reset link has been sent.</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                forgot.mutate({ email });
              }}
            >
              <Field label="Email">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </Field>
              <Button type="submit" disabled={forgot.isPending} style={{ width: "100%", justifyContent: "center" }}>
                {forgot.isPending ? "Sending…" : "Send reset link"}
              </Button>
            </form>
          )}
          <p className="muted" style={{ marginTop: 16 }}>
            <Link to="/login">Back to sign in</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [errors, capture] = useFormErrors();
  const reset = useResetPassword();
  const navigate = useNavigate();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await reset.mutateAsync({ token, password });
      navigate("/login");
    } catch (err) {
      capture(err);
    }
  }

  return (
    <div className="center-page">
      <Card>
        <div className="auth-card">
          <div className="brand-row"><LogoMark /> DomainStarter</div>
          <h1>Set a new password</h1>
          {errors.form ? <p className="form-errors">{errors.form}</p> : null}
          <form onSubmit={onSubmit}>
            <Field label="New password" error={errors.password}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
            </Field>
            <Button type="submit" disabled={reset.isPending} style={{ width: "100%", justifyContent: "center" }}>
              {reset.isPending ? "Saving…" : "Reset password"}
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  useEffect(() => {
    if (consumeOAuthTokenFromUrl()) {
      navigate("/app/projects", { replace: true });
    } else {
      navigate("/login", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="center-page">
      <p className="muted">Signing you in…</p>
    </div>
  );
}
