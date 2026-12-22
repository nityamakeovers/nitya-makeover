"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type GalleryPhoto = { id: string; title: string; category: string; image_url: string; alt_text: string | null };

export default function AboutPage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [experience, setExperience] = useState("");

  useEffect(() => {
    try {
      const db = supabase();
      void Promise.all([
        db.from("gallery").select("id,title,category,image_url,alt_text").eq("published", true).order("sort_order"),
        db.from("website_settings").select("artist_experience").eq("singleton", true).maybeSingle(),
      ]).then(([galleryResult, settingsResult]) => { if (!galleryResult.error && galleryResult.data) setPhotos(galleryResult.data); if (!settingsResult.error && settingsResult.data?.artist_experience) setExperience(settingsResult.data.artist_experience); setLoading(false); });
    } catch { setLoading(false); }
  }, []);

  return <main className="min-h-screen bg-[#f8f6f0] text-[#17231d]">
    <header className="bg-[#073B2B] py-5 text-white"><div className="container flex items-center justify-between"><a href="/" className="serif text-xl tracking-widest text-[#ead5a9]">MAKEUP BY NITYA</a><a href="/" className="text-sm">← Back to home</a></div></header>
    <section className="bg-[#f3eadb] py-16"><div className="container grid items-center gap-10 md:grid-cols-2"><div><p className="eyebrow text-[#98733e]">Meet your artist</p><h1 className="serif mt-3 text-4xl text-[#173c2c] md:text-5xl">Beauty, with a personal touch</h1><p className="mt-5 leading-7 text-gray-700">At Makeup By Nitya, every appointment starts with understanding your style and the occasion. From makeup and hairstyling to nails and skincare, each service is chosen to help you feel comfortable and confident.</p><p className="mt-4 whitespace-pre-line leading-7 text-gray-700">{experience || "Artist experience and training details will be shared here."}</p><a className="btn gold mt-6" href="/#booking">Book an appointment</a></div><div className="rounded-3xl border border-[#e5d6bd] bg-white p-8"><p className="eyebrow text-[#98733e]">Our approach</p><p className="serif mt-4 text-2xl leading-relaxed text-[#173c2c]">Thoughtful beauty services, tailored to your occasion and personal style.</p><p className="mt-4 text-sm leading-6 text-gray-600">Based in Kota, Rajasthan. Home service available by appointment.</p></div></div></section>
    <section id="gallery" className="scroll-mt-6 py-16"><div className="container"><div className="text-center"><p className="eyebrow text-[#98733e]">Real work</p><h2 className="serif mt-3 text-4xl text-[#173c2c]">Beauty Gallery</h2><p className="mt-3 text-sm text-gray-600">Nitya ke actual client work aur looks.</p></div>{loading ? <p className="mt-8 text-center text-sm text-gray-500">Gallery loading…</p> : photos.length ? <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{photos.map(photo => <figure key={photo.id} className="overflow-hidden rounded-2xl bg-[#f3eadb]"><img src={photo.image_url} alt={photo.alt_text || photo.title} loading="lazy" className="aspect-[4/5] w-full object-cover"/><figcaption className="p-3"><b className="text-sm text-[#173c2c]">{photo.title}</b><p className="mt-1 text-xs text-gray-500">{photo.category}</p></figcaption></figure>)}</div> : <p className="mt-8 rounded-xl bg-white p-6 text-center text-sm text-gray-600">Real-work photos upload hone ke baad yahan dikhengi.</p>}</div></section>
  </main>;
}
