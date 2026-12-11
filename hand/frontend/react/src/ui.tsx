// Hand-written UI kit for the starter app. Generated code never imports
// this; screens compose these primitives with generated hooks/schemas.
// Swap this file (and only this file) to restyle with shadcn/MUI/etc.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import arrowRightOnRectangle from "./assets/icons/arrow-right-on-rectangle.svg?raw";
import badgeCheckFallback from "./assets/icons/check.svg?raw";
import briefcase from "./assets/icons/briefcase.svg?raw";
import clipboardDocumentCheck from "./assets/icons/clipboard-document-check.svg?raw";
import cloudArrowUp from "./assets/icons/cloud-arrow-up.svg?raw";
import cog6Tooth from "./assets/icons/cog-6-tooth.svg?raw";
import creditCard from "./assets/icons/credit-card.svg?raw";
import magnifyingGlass from "./assets/icons/magnifying-glass.svg?raw";
import plus from "./assets/icons/plus.svg?raw";
import trash from "./assets/icons/trash.svg?raw";
import users from "./assets/icons/users.svg?raw";

const ICONS: Record<string, string> = {
  projects: briefcase,
  tasks: clipboardDocumentCheck,
  members: users,
  billing: creditCard,
  settings: cog6Tooth,
  logout: arrowRightOnRectangle,
  plus,
  trash,
  search: magnifyingGlass,
  upload: cloudArrowUp,
  check: badgeCheckFallback,
};

export function Icon({ name, small = false }: { name: keyof typeof ICONS; small?: boolean }) {
  return (
    <span
      className={`icon${small ? " sm" : ""}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

export function LogoMark() {
  return <span className="logo-mark" aria-hidden="true" />;
}

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const { variant = "primary", className = "", ...rest } = props;
  return <button className={`btn ${variant === "primary" ? "" : variant} ${className}`} {...rest} />;
}

export function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <span className="error">{error}</span> : null}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className="input" {...props} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className="input" {...props} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export type BadgeTone = "primary" | "accent" | "danger" | "neutral";

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`badge b-${tone}`}>
      <span className="dot" aria-hidden="true" />
      {children}
    </span>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-banner" role="alert">
      <span>{message}</span>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {hint ? <p style={{ margin: "0 0 16px" }}>{hint}</p> : null}
      {action}
    </div>
  );
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: 42 }} />
      ))}
    </div>
  );
}

export function Avatar({ name, src }: { name: string; src?: string | null }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return (
    <div className="avatar" role="img" aria-label={name}>
      {src ? <img src={src} alt="" /> : initials || "?"}
    </div>
  );
}
