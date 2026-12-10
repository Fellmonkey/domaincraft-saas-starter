// Hand-written UI kit for the starter app. Generated code never imports
// this — screens compose these primitives with generated hooks/schemas.
// Swap this file (and only this file) to restyle with shadcn/MUI/etc.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const { variant = "primary", className = "", ...rest } = props;
  return <button className={`btn ${variant === "primary" ? "" : variant} ${className}`} {...rest} />;
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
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

export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>;
}
