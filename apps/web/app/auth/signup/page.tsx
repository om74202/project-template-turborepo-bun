"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "../../../components/auth/auth-shell";

type Stage = "request" | "verify" | "password";

export default function SignupPage() {
  const [stage, setStage] = useState<Stage>("request");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const stageTitle = useMemo(() => {
    if (stage === "request") return "Create account";
    if (stage === "verify") return "Verify OTP";
    return "Set password";
  }, [stage]);

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.formErrors?.[0] ?? data?.error ?? "Failed to send OTP");
      }

      setStage("verify");
      setStatus(
        data.devOtp
          ? `OTP sent. Dev OTP: ${data.devOtp}`
          : "OTP sent successfully.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, otp }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.formErrors?.[0] ?? data?.error ?? "OTP verification failed");
      }

      setToken(data.token);
      setStage("password");
      setStatus("OTP verified. Set your password now.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, token }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.formErrors?.[0] ?? data?.error ?? "Failed to set password");
      }

      setStatus("Account created. Redirecting to login...");
      setTimeout(() => router.push("/auth/login"), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set password");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell
      title={stageTitle}
      subtitle="Use email or phone number and complete OTP verification."
      alternateLabel="Already registered?"
      alternateHref="/auth/login"
      alternateText="Log in"
    >
      {stage === "request" && (
        <form className="auth-form" onSubmit={handleRequestOtp}>
          <label htmlFor="identifier">Email or phone number</label>
          <input
            id="identifier"
            type="text"
            placeholder="name@example.com or +9199..."
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? "Sending..." : "Send OTP"}
          </button>
        </form>
      )}

      {stage === "verify" && (
        <form className="auth-form" onSubmit={handleVerifyOtp}>
          <label htmlFor="otp">Enter 6-digit OTP</label>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? "Verifying..." : "Verify OTP"}
          </button>
        </form>
      )}

      {stage === "password" && (
        <form className="auth-form" onSubmit={handleSetPassword}>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? "Saving..." : "Set Password"}
          </button>
        </form>
      )}

      {status && <p className="auth-status">{status}</p>}
      {error && <p className="auth-error">{error}</p>}
    </AuthShell>
  );
}
