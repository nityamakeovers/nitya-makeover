"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { services as seedServices, waxing as seedWaxing } from "@/lib/services";
import { supabase } from "@/lib/supabase";

const inr = (n: number | null) => n === null ? "—" : `₹${n.toLocaleString("en-IN")}`;

const categories = [
  { id: "makeup", title: "Makeup", description: "Party makeup and HD makeup looks.", services: ["Makeup"], color: "#fce7f3", image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=80" },
  { id: "nails", title: "Nails", description: "Gel polish, extensions and nail art.", services: ["Nails"], color: "#ede9fe", image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80" },
  { id: "hair-draping", title: "Hair & Draping", description: "Hairstyling and saree draping.", services: ["Hair", "Draping"], color: "#ffedd5", image: "https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=900&q=80" },
  { id: "facial", title: "Facial", description: "Basic, Lotus and Kanpeki facial services.", services: ["Facial"], color: "#dcfce7", image: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80" },
  { id: "waxing", title: "Waxing", description: "Honey wax and Rica wax options.", services: [], color: "#dbeafe", image: "https://images.unsplash.com/photo-1515377905703-c4788e51af15?auto=format&fit=crop&w=900&q=80" },
];

const descriptions: Record<string, string> = {
  "Gel Polish Manicure": "Gel polish application for a smooth, glossy finish.",
  "Cat Eye Gel Polish": "Cat eye polish with a reflective finish.",
  "Classic French Manicure": "Classic French tip nail finish.",
  "Nail Extensions": "Nail extensions for added length and shape.",
  "Nail Refill or Removal": "Refill or removal service for existing nail work.",
  "Custom Nail Design": "Custom nail design, priced per finger.",
  "Nail Art Design": "Decorative nail art, priced per finger.",
  "Cat Eye Nail Extensions": "Nail extensions finished with cat eye polish.",
  "Chrome French Manicure": "French nail design with a chrome finish.",
  "Ombre Nail Art": "Ombre nail art with a blended colour effect.",
  "Ombre Nail Extensions": "Nail extensions finished with ombre art.",
  "Classic Party Makeup": "Party makeup for your occasion.",
  "Signature Party Makeup": "Party makeup for a polished occasion look.",
  "HD Occasion Makeup": "HD makeup application for a smooth camera-ready finish.",
  "Classic Hairstyling": "Classic hairstyling, priced per style.",
  "Signature Hairstyling": "Signature hairstyling, priced per style.",
  "Outfit Draping": "Outfit draping service, priced per drape.",
  "Saree Draping & Styling": "Saree draping and styling, priced per drape.",
  "Classic Facial": "Classic facial care session.",
  "Lotus Radiance Facial": "Lotus facial care session.",
  "Kanpeki Signature Facial": "Kanpeki facial care session.",
};

export default function Home() {
  const [catalog, setCatalog] = useState<Array<{ id?: string; name: string; category: string; price: number | null; price_unit: string; description: string; variants: Array<{ id: string; name: string; price: number; price_unit: string }> }>>([
    ...seedServices.map(service => ({ ...service, price_unit: service.unit, description: descriptions[service.name] || "", variants: [] })),
    ...seedWaxing.map(item => ({ name: item.name, category: "Waxing", price: null, price_unit: "per service", description: "", variants: [ ...(item.honey === null ? [] : [{ id: `${item.name}-honey`, name: "Honey Wax", price: item.honey, price_unit: "per service" }]), { id: `${item.name}-rica`, name: "Rica Wax", price: item.rica, price_unit: "per service" } ] })),
  ]);
  const [publicOffers, setPublicOffers] = useState<Array<{ id: string; title: string; description: string; discount_type: string; discount_value: number }>>([]);
  const [siteSettings, setSiteSettings] = useState<{ business_name: string; whatsapp_number: string; instagram_url: string; address: string; home_service_available: boolean; hero_heading: string; hero_text: string; contact_details: string } | null>(null);
  const [activeCategory, setActiveCategory] = useState("makeup");
  const menuRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<Record<string, { key: string; name: string; price: number; unit: string; category: string }>>({});
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try {
      const db = supabase();
      void Promise.all([
        db.from("services").select("id,name,category,price,price_unit,description,service_prices(id,name,price,price_unit)").eq("active", true).order("sort_order"),
        db.from("offers").select("id,title,description,discount_type,discount_value").eq("active", true).lte("starts_at", new Date().toISOString().slice(0, 10)).gte("ends_at", new Date().toISOString().slice(0, 10)),
        db.from("website_settings").select("business_name,whatsapp_number,instagram_url,address,home_service_available,hero_heading,hero_text,contact_details").eq("singleton", true).maybeSingle(),
      ]).then(([serviceResult, offerResult, settingResult]) => {
        if (serviceResult.data?.length) setCatalog(serviceResult.data.map((service: any) => ({ ...service, variants: service.service_prices || [] })));
        if (offerResult.data) setPublicOffers(offerResult.data);
        if (settingResult.data) setSiteSettings(settingResult.data);
      });
    } catch { /* Keep the existing catalogue visible until Supabase is configured. */ }
  }, []);
  const selectedServices = Object.values(selected);
  const total = selectedServices.reduce((sum, item) => sum + item.price, 0);
  const toggleService = (key: string, item: { name: string; price: number; unit: string; category: string }) => {
    setSelected(current => {
      const next = { ...current };
      if (next[key]) delete next[key]; else next[key] = { ...item, key };
      return next;
    });
  };
  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedServices.length) { setNotice("Pehle kam se kam ek service select karein."); return; }
    const data = new FormData(event.currentTarget);
    const waWindow = window.open("about:blank", "_blank");
    const items = selectedServices.map(item => `• ${item.name}: ${inr(item.price)} (${item.unit})`).join("\n");
    const message = `Appointment request\nName: ${data.get("name")}\nMobile: ${data.get("mobile")}\nAddress: ${data.get("address")}\nLocation: ${data.get("location")}\nServices:\n${items}\nEstimated total: ${inr(total)}\nPreferred date: ${data.get("date")}\nPreferred time: ${data.get("time")}`;
    let saved = false;
    try {
      const { error } = await supabase().from("bookings").insert({ customer_name: String(data.get("name")), phone: String(data.get("mobile")), service_name: selectedServices.map(item => item.name).join(", "), preferred_date: data.get("date"), preferred_time: data.get("time"), service_location: data.get("location"), notes: `Address: ${data.get("address")}\nEstimated total: ${inr(total)}`, status: "pending" });
      saved = !error;
    } catch { saved = false; }
    const whatsappUrl = `https://wa.me/${(siteSettings?.whatsapp_number || "919057635722").replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
    if (waWindow) waWindow.location.href = whatsappUrl; else window.location.href = whatsappUrl;
    setNotice(saved ? "Request WhatsApp mein khul gayi hai aur booking save ho gayi." : "Request WhatsApp mein khul gayi hai. Booking database mein save nahi hui—Supabase setup check karein.");
  };
  return <>
    <header className="sticky top-0 z-20 bg-[#073B2B] text-white">
      <div className="container flex min-h-20 flex-wrap items-center justify-between gap-x-4 py-2">
        <a href="#" className="serif text-xl tracking-widest text-[#ead5a9]">{siteSettings?.business_name || "MAKEUP BY NITYA"}</a>
        <nav className="hidden gap-6 text-sm md:flex"><a href="#services">Services</a><a href="/about">About</a><a href="/about#gallery">Gallery</a><a href="#booking">Booking</a><a href="#contact">Contact</a></nav>
        <a className="btn gold text-sm" href="#booking">Book Now</a>
        <nav aria-label="Main navigation" className="flex w-full gap-5 overflow-x-auto whitespace-nowrap border-t border-white/15 pt-2 text-xs md:hidden"><a href="#services">Services</a><a href="/about">About</a><a href="/about#gallery">Gallery</a><a href="#booking">Booking</a><a href="#contact">Contact</a></nav>
      </div>
    </header>

    <section className="bg-[#073B2B] text-white">
      <div className="container grid min-h-[500px] items-center gap-10 py-16 md:grid-cols-2">
        <div><p className="eyebrow text-[#d9bd85]">{siteSettings?.address || "Kota, Rajasthan"} • Beauty Studio</p><h1 className="serif mt-6 text-5xl leading-tight md:text-7xl">{siteSettings?.hero_heading || <>Your beauty,<br/><i className="text-[#e5c990]">beautifully</i> expressed.</>}</h1><p className="mt-6 max-w-lg leading-7 text-white/75">{siteSettings?.hero_text || "Makeup, hairstyling, nail artistry and beauty services for your special moments."}</p><div className="mt-8 flex flex-wrap gap-3"><a className="btn gold" href="#services">Explore Services</a><a className="btn outline" href="#booking">Request Appointment</a></div><p className="mt-8 text-xs text-white/70">✦ {siteSettings?.home_service_available === false ? "Studio appointments available" : "Home service available"} · Appointments by request</p></div>
        <div className="flex aspect-[4/5] max-h-[430px] items-center justify-center rounded-t-full rounded-b-3xl border border-[#c9a66b] bg-gradient-to-br from-[#e6d7c0] to-[#a7b9a8] p-8 text-center text-[#073B2B]"><div><div className="serif text-5xl">Makeup<br/>By Nitya</div><p className="mt-5 text-xs tracking-[.3em]">BEAUTY • ELEGANCE • YOU</p><div className="mx-auto my-6 h-px w-20 bg-[#b18b4e]"/><p className="text-xs tracking-widest">MAKEUP | HAIR | NAILS | SKIN</p></div></div>
      </div>
    </section>

    {publicOffers.length > 0 && <section className="bg-[#fff8e9] py-8"><div className="container"><p className="eyebrow text-center text-[#98733e]">Current offers</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{publicOffers.map(offer => <article key={offer.id} className="rounded-xl border border-[#e5d6bd] bg-white p-4"><h2 className="serif text-xl text-[#173c2c]">{offer.title}</h2><p className="mt-1 font-semibold text-[#98733e]">{offer.discount_type === "percent" ? `${offer.discount_value}% off` : `₹${offer.discount_value} off`}</p>{offer.description && <p className="mt-2 text-sm text-gray-600">{offer.description}</p>}</article>)}</div></div></section>}

    <section id="services" className="container py-16">
      <div className="text-center"><p className="eyebrow text-[#98733e]">Explore what we offer</p><h2 className="serif mt-3 text-4xl text-[#173c2c]">Our Services</h2><p className="mt-3 text-sm text-gray-500">Choose a category to see available services and prices.</p></div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-9 sm:gap-4 lg:grid-cols-3">{categories.map(category => <button type="button" onClick={() => { setActiveCategory(category.id); requestAnimationFrame(() => menuRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }} key={category.id} style={{ backgroundColor: category.color }} aria-pressed={activeCategory === category.id} className={`card min-w-0 p-0 text-left transition hover:-translate-y-1 hover:shadow-xl ${activeCategory === category.id ? "ring-2 ring-[#073B2B]" : ""}`}><img src={category.image} alt={`${category.title} beauty service`} loading="lazy" className="h-20 w-full object-cover sm:h-32 lg:h-40"/><div className="p-3 sm:p-5"><h3 className="serif text-base leading-tight text-[#173c2c] sm:text-xl">{category.title}</h3><p className="mt-1 line-clamp-2 text-[11px] leading-snug text-gray-700 sm:mt-2 sm:text-sm">{category.description}</p><p className="mt-2 text-[9px] font-bold text-[#173c2c] sm:mt-4 sm:text-xs">{activeCategory === category.id ? "SELECTED" : "VIEW PRICES →"}</p></div></button>)}</div>
    </section>

    {categories.filter(category => category.id === activeCategory).map(category => <section id="service-menu" ref={menuRef} key={category.id} className="scroll-mt-28 border-t border-[#e8e1d5] bg-white py-9 sm:py-14"><div className="container"><p className="eyebrow text-[#98733e]">Select one or more services</p><h2 className="serif mt-2 text-2xl text-[#173c2c] sm:text-3xl">{category.title} price menu</h2>
      <div className="mt-4 rounded-2xl bg-[#f3eadb] p-3 sm:mt-6 sm:p-6">{category.id === "waxing" ? <div className="grid grid-cols-2 gap-2 sm:gap-3">{catalog.filter(service => service.category === "Waxing").map(service => <article key={service.id || service.name} className="min-w-0 rounded-xl border border-[#e5d6bd] bg-[#f3eadb] p-2 sm:p-4"><b className="text-xs sm:text-base">{service.name}</b><div className="mt-2 grid gap-1">{service.variants.map(variant => { const key = `${service.name}-${variant.name}`; return <label key={variant.id} className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/70 p-2 text-[10px] sm:gap-2 sm:p-3 sm:text-sm"><input type="checkbox" checked={Boolean(selected[key])} onChange={() => toggleService(key, { name: `${service.name} (${variant.name})`, price: variant.price, unit: variant.price_unit, category: "Waxing" })}/><span>{variant.name}: <b>{inr(variant.price)}</b></span></label>; })}</div></article>)}</div> : <div className="grid grid-cols-2 gap-2 sm:gap-3">{catalog.filter(service => category.services.includes(service.category)).map(service => <label key={service.id || service.name} className="flex min-w-0 cursor-pointer gap-2 rounded-xl border border-[#e5d6bd] bg-[#f3eadb] p-2.5 sm:gap-3 sm:p-4"><input className="mt-0.5 h-4 w-4 shrink-0 accent-[#073B2B]" type="checkbox" checked={Boolean(selected[service.name])} onChange={() => toggleService(service.name, { name: service.name, price: service.price || 0, unit: service.price_unit, category: category.title })}/><span className="min-w-0"><span className="grid gap-1"><b className="text-xs leading-snug sm:text-base">{service.name}</b><b className="text-xs text-[#98733e] sm:text-sm">{inr(service.price)}</b></span><span className="mt-1 hidden line-clamp-2 text-xs text-gray-600 sm:block">{service.description || descriptions[service.name]}</span><span className="mt-1 block text-[10px] text-gray-500 sm:mt-2 sm:text-xs">{service.price_unit}</span></span></label>)}</div>}</div>
    </div></section>)}

    <section className="bg-[#f8f6f0] py-12"><div className="container"><h2 className="serif text-3xl text-[#173c2c]">Your selected services</h2>{selectedServices.length ? <div className="mt-5 overflow-hidden rounded-2xl border border-[#e9e3d7] bg-white">{selectedServices.map(item => <div key={item.key} className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eee9df] p-4"><span><b>{item.name}</b><span className="ml-2 text-xs text-gray-500">{item.category} · {item.unit}</span></span><span className="flex items-center gap-4"><b className="text-[#98733e]">{inr(item.price)}</b><button type="button" onClick={() => setSelected(current => { const next = { ...current }; delete next[item.key]; return next; })} aria-label={`Remove ${item.name}`} className="rounded-full border border-red-200 px-3 py-1 text-sm font-semibold text-red-700 hover:bg-red-50">Remove</button></span></div>)}<div className="flex justify-between bg-[#073B2B] p-4 text-white"><b>Estimated total</b><b>{inr(total)}</b></div></div> : <p className="mt-3 text-sm text-gray-500">Abhi koi service select nahi ki gayi.</p>}</div></section>

    <section id="booking" className="scroll-mt-20 bg-[#073B2B] py-16 text-white"><div className="container grid gap-8 md:grid-cols-2"><div><p className="eyebrow text-[#d9bd85]">Let&apos;s plan your look</p><h2 className="serif mt-3 text-4xl">Request an Appointment</h2><p className="mt-4 text-sm leading-6 text-white/70">Apni details dein. Selected services aur estimated total WhatsApp request mein include honge.</p><p className="mt-7 text-sm">📍 {siteSettings?.address || "Kota, Rajasthan"}</p><p className="mt-2 text-sm">🏠 {siteSettings?.home_service_available === false ? "Studio appointments available" : "Home service available"}</p><div className="mt-6 rounded-xl bg-white/10 p-4"><b>{selectedServices.length} service(s) selected</b><p className="mt-1 text-sm">Estimated total: {inr(total)}</p></div></div><form onSubmit={submitBooking} className="grid gap-3 rounded-2xl bg-[#f8f6f0] p-6 text-[#17231d]"><input className="field" name="name" placeholder="Full name" autoComplete="name" required/><input className="field" name="mobile" type="tel" placeholder="Mobile number" autoComplete="tel" required/><textarea className="field" name="address" placeholder="Full address" autoComplete="street-address" rows={3} required/><select className="field" name="location" defaultValue="Home service"><option>Home service</option><option>Studio appointment</option></select><label className="grid gap-1 text-sm text-gray-700">Preferred date<input className="field" name="date" type="date" required/></label><label className="grid gap-1 text-sm text-gray-700">Preferred time<input className="field" name="time" type="time" required/></label><button className="btn gold">Continue on WhatsApp</button><p className="text-xs text-gray-500">Review your selected services and prices above before continuing.</p>{notice && <p role="status" className="text-sm text-[#173c2c]">{notice}</p>}</form></div></section>

    <footer id="contact" className="bg-[#04291e] py-8 text-center text-white"><p className="serif text-xl tracking-widest text-[#e5c990]">{siteSettings?.business_name || "MAKEUP BY NITYA"}</p><p className="mt-2 text-xs text-white/60">{siteSettings?.address || "Kota, Rajasthan"} · WhatsApp {siteSettings?.whatsapp_number || "9057635722"}{siteSettings?.contact_details ? ` · ${siteSettings.contact_details}` : ""}</p><div className="mt-4 flex justify-center gap-6 text-sm"><a href={`https://wa.me/${(siteSettings?.whatsapp_number || "919057635722").replace(/\D/g, "")}`}>WhatsApp</a><a href={siteSettings?.instagram_url || "https://instagram.com/makeup.by.nitya/"}>Instagram</a><a href="/about">About</a><a href="/admin/login">Owner</a></div><p className="mt-5 text-[10px] text-white/40">© 2026 {siteSettings?.business_name || "Makeup By Nitya"}</p></footer>
  </>;
}
