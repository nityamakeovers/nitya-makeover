"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function Admin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(false);
  const [busy, setBusy] = useState(false);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const { error } = await supabase().auth.signInWithPassword({ email, password });
      setMessage(error ? error.message : "Signed in.");
      if (!error) setUser(true);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign in."); }
  }

  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("photo");
    if (!(file instanceof File) || !file.size) { setMessage("Choose a photo to upload."); return; }
    setBusy(true);
    try {
      const client = supabase();
      const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "-")}`;
      const { error: uploadError } = await client.storage.from("service-images").upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: publicFile } = client.storage.from("service-images").getPublicUrl(path);
      const { error: insertError } = await client.from("gallery").insert({ title: data.get("title"), category: data.get("category"), image_url: publicFile.publicUrl, alt_text: data.get("alt_text"), published: true });
      if (insertError) throw insertError;
      form.reset();
      setMessage("Photo uploaded and added to the public gallery.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Photo upload failed."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#073B2B] p-5"><div className="mx-auto mt-12 max-w-2xl rounded-3xl bg-[#f8f6f0] p-8"><p className="eyebrow text-[#98733e]">Private team access</p><h1 className="serif mt-3 text-4xl text-[#173c2c]">Makeup By Nitya Admin</h1>{!user ? <form onSubmit={login} className="mt-7 grid gap-3"><input className="field" type="email" placeholder="Admin email" value={email} onChange={event => setEmail(event.target.value)} required/><input className="field" type="password" placeholder="Password" value={password} onChange={event => setPassword(event.target.value)} required/><button className="btn gold">Sign In</button></form> : <section className="mt-7"><h2 className="serif text-2xl text-[#173c2c]">Upload real-work photo</h2><p className="mt-2 text-sm text-gray-600">Uploaded and published photos will appear in the website gallery.</p><form onSubmit={uploadPhoto} className="mt-5 grid gap-3"><input className="field" name="title" placeholder="Photo title" required/><select className="field" name="category" defaultValue="Makeup"><option>Makeup</option><option>Nails</option><option>Hair & Draping</option><option>Facial</option><option>Waxing</option></select><input className="field" name="alt_text" placeholder="Image description (optional)"/><input className="field" name="photo" type="file" accept="image/*" required/><button className="btn gold" disabled={busy}>{busy ? "Uploading…" : "Upload photo"}</button></form><p className="mt-5 text-sm text-gray-600">Artist experience details are displayed in the About section and can be updated in the website content.</p></section>}{message && <p role="status" className="mt-4 text-sm text-[#173c2c]">{message}</p>}<a href="/" className="mt-7 inline-block text-sm text-[#98733e]">← Back to website</a></div></main>;
}
