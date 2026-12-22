"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const client = supabase();
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) throw error || new Error("Could not verify account.");
      const { data: owner, error: ownerError } = await client.from("owner_accounts").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (ownerError || !owner) { await client.auth.signOut(); throw new Error("This account is not authorized as the website owner."); }
      router.replace("/admin"); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Sign in failed."); }
    finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#073B2B] p-4"><section className="w-full max-w-md rounded-3xl bg-[#f8f6f0] p-7 sm:p-9"><a href="/" className="eyebrow text-[#98733e]">Makeup By Nitya</a><h1 className="serif mt-3 text-3xl text-[#173c2c]">Owner sign in</h1><p className="mt-2 text-sm text-gray-600">Private dashboard access</p><form onSubmit={login} className="mt-7 grid gap-4"><label className="grid gap-1 text-sm">Owner email<input className="field" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required/></label><label className="grid gap-1 text-sm">Password<input className="field" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required/></label><button className="btn gold w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</button></form>{message && <p role="alert" className="mt-4 text-sm text-red-700">{message}</p>}<a href="/" className="mt-6 inline-block text-sm text-[#98733e]">← Back to website</a></section></main>;
}
