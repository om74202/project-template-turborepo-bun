import type { ReactNode } from "react";
import Link from "next/link";

type AuthShellProps = {
  title: string;
  subtitle: string;
  alternateLabel: string;
  alternateHref: string;
  alternateText: string;
  children: ReactNode;
};

export function AuthShell({
  title,
  subtitle,
  alternateLabel,
  alternateHref,
  alternateText,
  children,
}: AuthShellProps) {
  return (
    <div className="auth-page">
      <div className="auth-background" />
      <main className="auth-card">
        <p className="auth-kicker">Project Template</p>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        <div className="auth-content">{children}</div>
        <p className="auth-alt">
          {alternateLabel} <Link href={alternateHref}>{alternateText}</Link>
        </p>
      </main>
    </div>
  );
}
