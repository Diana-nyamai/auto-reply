"use client";

import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignInForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const result = await signIn("credentials", {
        email: values.get("email"), password: values.get("password"), callbackUrl: "/dashboard", redirect: false,
      });
      if (!result?.ok) throw new Error("Check your email and password.");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Sign-in failed. Try again.");
      setPending(false);
    }
  }
  return <form className="form-stack mt-6" onSubmit={submit}>
    <label>Email<Input type="email" name="email" autoComplete="username" required /></label>
    <label>Password<Input type="password" name="password" autoComplete="current-password" required /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <Button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
  </form>;
}
