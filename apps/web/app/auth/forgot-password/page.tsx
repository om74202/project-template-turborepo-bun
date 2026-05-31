"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "../../../components/auth/auth-shell";

type Stage = "request" | "verify" | "reset";

export default function ForgotPasswordPage() {
  const [stage, setStage] = useState<Stage>("request");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/request-reset-otp", {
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
        data.devOtp ? `OTP sent. Dev OTP: ${data.devOtp}` : "OTP sent successfully.",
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
      const res = await fetch("/api/auth/verify-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, otp }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.formErrors?.[0] ?? data?.error ?? "OTP verification failed");
      }

      setToken(data.token);
      setStage("reset");
      setStatus("OTP verified. Set your new password.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, token, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.formErrors?.[0] ?? data?.error ?? "Failed to reset password");
      }

      setStatus("Password updated. Redirecting to login...");
      setTimeout(() => router.push("/auth/login"), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell
      title="Reset password"
      subtitle="Verify OTP and create a new password different from your current one."
      alternateLabel="Remember your password?"
      alternateHref="/auth/login"
      alternateText="Log in"
    >
      {stage === "request" && (
        <form className="auth-form" onSubmit={handleRequestOtp}>
          <label htmlFor="identifier">Email or phone number</label>
          <input
            id="identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? "Sending..." : "Send reset OTP"}
          </button>
        </form>
      )}

      {stage === "verify" && (
        <form className="auth-form" onSubmit={handleVerifyOtp}>
          <label htmlFor="otp">Enter OTP</label>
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

      {stage === "reset" && (
        <form className="auth-form" onSubmit={handleResetPassword}>
          <label htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <label htmlFor="confirmPassword">Confirm new password</label>
          <input
            id="confirmPassword"
            type="password"
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <button type="submit" disabled={isLoading}>
            {isLoading ? "Updating..." : "Reset password"}
          </button>
        </form>
      )}

      {status && <p className="auth-status">{status}</p>}
      {error && <p className="auth-error">{error}</p>}
    </AuthShell>
  );
}
