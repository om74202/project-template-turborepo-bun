"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "../../../components/auth/auth-shell";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginPageFallback />}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const callbackUrl = searchParams.get("callbackUrl") ?? "/";

    const result = await signIn("credentials", {
      identifier,
      password,
      callbackUrl,
      redirect: false,
    });

    setIsLoading(false);

    if (!result || result.error) {
      setError("Invalid credentials.");
      return;
    }

    router.push(result.url ?? callbackUrl);
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in using your email or phone number and password."
      alternateLabel="Need an account?"
      alternateHref="/auth/signup"
      alternateText="Sign up"
    >
      <form className="auth-form" onSubmit={handleLogin}>
        <label htmlFor="identifier">Email or phone number</label>
        <input
          id="identifier"
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="auth-alt" style={{ marginTop: 12 }}>
        <Link href="/auth/forgot-password">Forgot password?</Link>
      </p>
      {error && <p className="auth-error">{error}</p>}
    </AuthShell>
  );
}

function LoginPageFallback() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in using your email or phone number and password."
      alternateLabel="Need an account?"
      alternateHref="/auth/signup"
      alternateText="Sign up"
    >
      <div className="auth-status">Preparing login...</div>
    </AuthShell>
  );
}
