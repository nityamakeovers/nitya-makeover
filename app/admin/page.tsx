"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Tab = "Dashboard Overview" | "Services & Prices" | "Gallery Management" | "Bookings" | "Offers & Discounts" | "Website Settings";
type Service = { id: string; name: string; category: string; price: number | null; price_unit: string; description: string; image_url: string | null; active: boolean; sort_order: number };
type Price = { id: string; service_id: string; name: string; price: number; price_unit: string; sort_order: number };
type Photo = { id: string; title: string; category: string; image_url: string; alt_text: string | null; published: boolean; sort_order: number };
type Booking = { id: string; customer_name: string; phone: string; service_name: string; preferred_date: string; preferred_time: string; service_location: string; notes: string | null; status: string; created_at: string };
type Offer = { id: string; title: string; description: string; discount_type: "percent" | "fixed"; discount_value: number; starts_at: string; ends_at: string; active: boolean };
type Settings = { business_name: string; description: string; whatsapp_number: string; instagram_url: string; address: string; home_service_available: boolean; hero_heading: string; hero_text: string; contact_details: string; artist_experience: string };

const tabs: Tab[] = ["Dashboard Overview", "Services & Prices", "Gallery Management", "Bookings", "Offers & Discounts", "Website Settings"];
const categories = ["Nails", "Makeup", "Hair", "Draping", "Facial", "Waxing"];
const statuses = ["pending", "confirmed", "completed", "cancelled"];
const blankSettings: Settings = { business_name: "Makeup By Nitya", description: "", whatsapp_number: "919057635722", instagram_url: "https://instagram.com/makeup.by.nitya/", address: "Kota, Rajasthan", home_service_available: true, hero_heading: "Your beauty, beautifully expressed.", hero_text: "Makeup, hairstyling, nail artistry and beauty services for your special moments.", contact_details: "", artist_experience: "" };
const money = (n: number | null) => n == null ? "—" : `₹${Number(n).toLocaleString("en-IN")}`;

export default function AdminDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const [services, setServices] = useState<Service[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [settings, setSettings] = useState<Settings>(blankSettings);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [editService, setEditService] = useState<Service | null>(null);
  const [editOffer, setEditOffer] = useState<Offer | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true); setNotice("");
    try {
      const db = supabase();
      const [s, p, g, b, o, w] = await Promise.all([
        db.from("services").select("*").order("sort_order").order("name"),
        db.from("service_prices").select("*").order("sort_order"),
        db.from("gallery").select("*").order("sort_order"),
        db.from("bookings").select("*").order("created_at", { ascending: false }),
        db.from("offers").select("*").order("created_at", { ascending: false }),
        db.from("website_settings").select("*").eq("singleton", true).maybeSingle(),
      ]);
      for (const result of [s, p, g, b, o, w]) if (result.error) throw result.error;
      setServices((s.data || []) as Service[]); setPrices((p.data || []) as Price[]); setPhotos((g.data || []) as Photo[]); setBookings((b.data || []) as Booking[]); setOffers((o.data || []) as Offer[]);
      if (w.data) setSettings(w.data as Settings);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load dashboard data."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);
  const toast = (text: string) => setNotice(text);

  async function logout() { await supabase().auth.signOut(); router.replace("/admin/login"); router.refresh(); }

  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = event.currentTarget; const data = new FormData(form); const rawFile = data.get("image");
    try {
      const db = supabase();
      let imageUrl = String(data.get("image_url") || "");
      if (rawFile instanceof File && rawFile.size) {
        const path = `services/${Date.now()}-${rawFile.name.replace(/[^a-zA-Z0-9.-]/g, "-")}`;
        const { error } = await db.storage.from("service-images").upload(path, rawFile, { contentType: rawFile.type }); if (error) throw error;
        imageUrl = db.storage.from("service-images").getPublicUrl(path).data.publicUrl;
      }
      const variantLines = String(data.get("variants") || "").trim();
      const basePrice = String(data.get("price") || "");
      if (!basePrice && !variantLines) throw new Error("Enter a base price or at least one price variant.");
      const record = { name: String(data.get("name")), category: String(data.get("category")), price: basePrice ? Number(basePrice) : null, price_unit: String(data.get("price_unit")), description: String(data.get("description")), image_url: imageUrl || null, active: data.get("active") === "on", sort_order: Number(data.get("sort_order") || 0) };
      const result = editService ? await db.from("services").update(record).eq("id", editService.id).select("id").single() : await db.from("services").insert(record).select("id").single();
      if (result.error) throw result.error;
      const serviceId = result.data.id;
      const { error: deleteError } = await db.from("service_prices").delete().eq("service_id", serviceId); if (deleteError) throw deleteError;
      const variantsText = variantLines;
      const variants = variantsText.split("\n").map(line => line.split("|").map(part => part.trim())).filter(parts => parts.length >= 2 && parts[0] && Number.isFinite(Number(parts[1]))).map(([name, price, unit], sort_order) => ({ service_id: serviceId, name, price: Number(price), price_unit: unit || "per service", sort_order }));
      if (variants.length) { const { error } = await db.from("service_prices").insert(variants); if (error) throw error; }
      setEditService(null); form.reset(); await loadData(); toast("Service saved. Public menu is updated.");
    } catch (error) { toast(error instanceof Error ? error.message : "Could not save service."); }
    finally { setBusy(false); }
  }

  async function deleteService(service: Service) {
    if (!window.confirm(`Delete ${service.name}? This cannot be undone.`)) return;
    const { error } = await supabase().from("services").delete().eq("id", service.id);
    if (error) toast(error.message); else { await loadData(); toast("Service deleted."); }
  }

  async function savePhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const form = event.currentTarget; const data = new FormData(form);
    const files = data.getAll("photos").filter((file): file is File => file instanceof File && file.size > 0);
    if (!files.length) { toast("Select at least one image."); setBusy(false); return; }
    try {
      const db = supabase();
      for (const file of files) {
        const path = `gallery/${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "-")}`;
        const { error: uploadError } = await db.storage.from("service-images").upload(path, file, { contentType: file.type }); if (uploadError) throw uploadError;
        const imageUrl = db.storage.from("service-images").getPublicUrl(path).data.publicUrl;
        const title = files.length === 1 ? String(data.get("title") || file.name) : file.name;
        const { error } = await db.from("gallery").insert({ title, category: data.get("category"), image_url: imageUrl, alt_text: title, published: data.get("published") === "on" }); if (error) throw error;
      }
      form.reset(); await loadData(); toast(`${files.length} image(s) uploaded.`);
    } catch (error) { toast(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setBusy(false); }
  }

  async function updatePhoto(photo: Photo, patch: Partial<Photo>) { const { error } = await supabase().from("gallery").update(patch).eq("id", photo.id); if (error) toast(error.message); else { await loadData(); toast("Gallery updated."); } }
  async function deletePhoto(photo: Photo) {
    if (!window.confirm(`Delete gallery image “${photo.title}”?`)) return;
    const db = supabase();
    const { error } = await db.from("gallery").delete().eq("id", photo.id);
    if (error) toast(error.message); else {
      const marker = "/service-images/"; const path = photo.image_url.includes(marker) ? photo.image_url.split(marker)[1] : "";
      if (path) await db.storage.from("service-images").remove([path]);
      await loadData(); toast("Image deleted.");
    }
  }

  async function setBookingStatus(booking: Booking, status: string) { const { error } = await supabase().from("bookings").update({ status }).eq("id", booking.id); if (error) toast(error.message); else { await loadData(); toast(`Booking marked ${status}.`); } }

  async function saveOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const data = new FormData(event.currentTarget);
    const record = { title: data.get("title"), description: data.get("description"), discount_type: data.get("discount_type"), discount_value: Number(data.get("discount_value")), starts_at: data.get("starts_at"), ends_at: data.get("ends_at"), active: data.get("active") === "on" };
    try { const result = editOffer ? await supabase().from("offers").update(record).eq("id", editOffer.id) : await supabase().from("offers").insert(record); if (result.error) throw result.error; setEditOffer(null); await loadData(); toast("Offer saved."); }
    catch (error) { toast(error instanceof Error ? error.message : "Could not save offer."); }
    finally { setBusy(false); }
  }
  async function deleteOffer(offer: Offer) { if (!window.confirm(`Delete offer “${offer.title}”?`)) return; const { error } = await supabase().from("offers").delete().eq("id", offer.id); if (error) toast(error.message); else { await loadData(); toast("Offer deleted."); } }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const data = new FormData(event.currentTarget);
    const record: Settings = { business_name: String(data.get("business_name")), description: String(data.get("description")), whatsapp_number: String(data.get("whatsapp_number")), instagram_url: String(data.get("instagram_url")), address: String(data.get("address")), home_service_available: data.get("home_service_available") === "on", hero_heading: String(data.get("hero_heading")), hero_text: String(data.get("hero_text")), contact_details: String(data.get("contact_details")), artist_experience: String(data.get("artist_experience")) };
    try { const { error } = await supabase().from("website_settings").upsert({ singleton: true, ...record }, { onConflict: "singleton" }); if (error) throw error; setSettings(record); toast("Website settings saved."); }
    catch (error) { toast(error instanceof Error ? error.message : "Could not save settings."); }
    finally { setBusy(false); }
  }

  const panel = "rounded-2xl border border-[#e9e3d7] bg-white p-5 shadow-sm sm:p-6";
  const input = "field";
  return <main className="min-h-screen bg-[#f8f6f0] text-[#17231d]"><div className="mx-auto max-w-[1500px] lg:flex">
    <aside className="bg-[#073B2B] p-4 text-white lg:min-h-screen lg:w-64 lg:shrink-0 lg:p-6"><div className="flex items-center justify-between lg:block"><a href="/" className="serif text-lg tracking-widest text-[#ead5a9]">MAKEUP BY NITYA</a><button onClick={logout} className="rounded-lg border border-white/20 px-3 py-2 text-sm lg:mt-8">Log out</button></div><nav className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:mt-10 lg:flex-col">{tabs.map(item => <button key={item} onClick={() => setTab(item)} className={`shrink-0 rounded-xl px-3 py-3 text-left text-sm ${tab === item ? "bg-[#c9a66b] font-semibold text-[#10251b]" : "text-white/80 hover:bg-white/10"}`}>{item}</button>)}</nav></aside>
    <section className="min-w-0 flex-1 p-4 sm:p-7 lg:p-10"><div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow text-[#98733e]">Owner dashboard</p><h1 className="serif mt-2 text-3xl text-[#173c2c] sm:text-4xl">{tab}</h1></div><button onClick={() => void loadData()} className="rounded-lg border border-[#d8c9ad] px-3 py-2 text-sm">Refresh data</button></div>
      {notice && <div role="status" className="mb-5 rounded-xl border border-[#d8c9ad] bg-[#fff8e9] p-3 text-sm">{notice}</div>}
      {loading ? <div className="grid gap-4 sm:grid-cols-2"><div className={`${panel} h-32 animate-pulse bg-[#eee9df]`}/><div className={`${panel} h-32 animate-pulse bg-[#eee9df]`}/><div className={`${panel} h-32 animate-pulse bg-[#eee9df]`}/></div> : <>
      {tab === "Dashboard Overview" && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Active Services", services.filter(x => x.active).length], ["Gallery Images", photos.length], ["Pending Bookings", bookings.filter(x => x.status === "pending").length], ["Active Offers", offers.filter(x => x.active).length]].map(([label, value]) => <article key={String(label)} className={panel}><p className="text-sm text-gray-500">{label}</p><p className="serif mt-3 text-4xl text-[#173c2c]">{value}</p></article>)}</div><section className={`${panel} mt-6`}><h2 className="serif text-2xl text-[#173c2c]">Recent booking requests</h2>{bookings.slice(0, 5).map(item => <div key={item.id} className="flex flex-wrap justify-between gap-3 border-b py-3 text-sm"><span><b>{item.customer_name}</b> · {item.service_name}</span><span className="capitalize text-[#98733e]">{item.status}</span></div>)}{!bookings.length && <p className="mt-4 text-sm text-gray-500">No bookings yet.</p>}</section></>}

      {tab === "Services & Prices" && <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.75fr)]"><section className={panel}><h2 className="serif text-2xl text-[#173c2c]">{editService ? "Edit service" : "Add service"}</h2><p className="mt-2 text-xs text-gray-500">Optional variants: one per line in format Name | price | unit (example: Honey Wax | 200 | per service).</p><form key={editService?.id || "new-service"} onSubmit={saveService} className="mt-4 grid gap-3"><input className={input} name="name" placeholder="Service name" defaultValue={editService?.name} required/><select className={input} name="category" defaultValue={editService?.category || "Makeup"}>{categories.map(x => <option key={x}>{x}</option>)}</select><div className="grid grid-cols-2 gap-3"><input className={input} name="price" type="number" min="0" step="0.01" placeholder="Base price (optional with variants)" defaultValue={editService?.price ?? ""}/><input className={input} name="price_unit" placeholder="Price unit" defaultValue={editService?.price_unit || "per service"} required/></div><textarea className={input} name="description" placeholder="Description" rows={3} defaultValue={editService?.description || ""}/><textarea className={input} name="variants" placeholder="Price variants: Name | price | unit" rows={3} defaultValue={editService ? prices.filter(x => x.service_id === editService.id).map(x => `${x.name} | ${x.price} | ${x.price_unit}`).join("\n") : ""}/><input className={input} name="image_url" placeholder="Image URL (optional)" defaultValue={editService?.image_url || ""}/><label className="text-sm">Upload image<input className={`${input} mt-1`} name="image" type="file" accept="image/*"/></label><input className={input} name="sort_order" type="number" placeholder="Display order" defaultValue={editService?.sort_order || 0}/><label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={editService?.active ?? true}/> Published on website</label><div className="flex gap-2"><button disabled={busy} className="btn gold">{busy ? "Saving…" : "Save service"}</button>{editService && <button type="button" onClick={() => setEditService(null)} className="rounded-full border px-4">Cancel</button>}</div></form></section><div className="grid gap-3">{services.map(service => <article key={service.id} className={panel}><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">{service.name}</h3><p className="text-sm text-gray-500">{service.category} · {money(service.price)} {service.price_unit} · {service.active ? "Published" : "Hidden"}</p>{prices.filter(x => x.service_id === service.id).map(price => <p key={price.id} className="mt-1 text-xs text-gray-600">{price.name}: {money(price.price)} / {price.price_unit}</p>)}</div><div className="flex gap-2"><button onClick={() => setEditService(service)} className="rounded-lg border px-3 py-2 text-sm">Edit</button><button onClick={() => void deleteService(service)} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Delete</button></div></div></article>)}{!services.length && <p className={`${panel} text-sm text-gray-500`}>No services found. Run the dashboard migration and seed the existing catalogue first.</p>}</div></div>}

      {tab === "Gallery Management" && <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]"><form onSubmit={savePhotos} className={`${panel} grid gap-3`}><h2 className="serif text-2xl text-[#173c2c]">Upload gallery images</h2><input className={input} name="title" placeholder="Title (single image)"/><select className={input} name="category" defaultValue="Makeup">{categories.map(x => <option key={x}>{x}</option>)}</select><input className={input} name="photos" type="file" accept="image/*" multiple required/><label className="flex items-center gap-2 text-sm"><input name="published" type="checkbox" defaultChecked/> Publish after upload</label><button className="btn gold" disabled={busy}>{busy ? "Uploading…" : "Upload images"}</button></form><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{photos.map(photo => <article key={photo.id} className="overflow-hidden rounded-2xl border bg-white"><img src={photo.image_url} alt={photo.alt_text || photo.title} className="aspect-square w-full object-cover"/><div className="grid gap-2 p-3"><input className={input} aria-label="Photo title" defaultValue={photo.title} onBlur={event => event.target.value !== photo.title && void updatePhoto(photo, { title: event.target.value })}/><input className={input} aria-label="Alternative image description" defaultValue={photo.alt_text || ""} placeholder="Image description" onBlur={event => event.target.value !== (photo.alt_text || "") && void updatePhoto(photo, { alt_text: event.target.value })}/><select className={input} defaultValue={photo.category} onChange={event => void updatePhoto(photo, { category: event.target.value })}>{categories.map(x => <option key={x}>{x}</option>)}</select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={photo.published} onChange={event => void updatePhoto(photo, { published: event.target.checked })}/> Published</label><button onClick={() => void deletePhoto(photo)} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Delete image</button></div></article>)}{!photos.length && <p className={`${panel} text-sm text-gray-500`}>No photos yet. Upload images to start your gallery.</p>}</div></div>}

      {tab === "Bookings" && <section className={panel}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="serif text-2xl text-[#173c2c]">Customer requests</h2><select className={`${input} max-w-52`} value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All statuses</option>{statuses.map(x => <option key={x} value={x}>{x}</option>)}</select></div><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead><tr className="border-b text-gray-500"><th className="p-3">Customer</th><th className="p-3">Service</th><th className="p-3">Appointment</th><th className="p-3">Location / notes</th><th className="p-3">Status</th><th className="p-3">Contact</th></tr></thead><tbody>{bookings.filter(x => filter === "all" || x.status === filter).map(item => { const digits = item.phone.replace(/\D/g, ""); const waPhone = digits.length === 10 ? `91${digits}` : digits; return <tr key={item.id} className="border-b align-top"><td className="p-3"><b>{item.customer_name}</b><p>{item.phone}</p></td><td className="p-3">{item.service_name}</td><td className="p-3">{item.preferred_date}<p>{item.preferred_time}</p></td><td className="p-3">{item.service_location}<p>{item.notes}</p></td><td className="p-3"><select aria-label="Booking status" className="rounded-lg border p-2 capitalize" value={item.status} onChange={event => void setBookingStatus(item, event.target.value)}>{statuses.map(x => <option key={x}>{x}</option>)}</select></td><td className="p-3"><a className="rounded-lg bg-[#e8f4ed] px-3 py-2 text-[#075b38]" target="_blank" rel="noreferrer" href={`https://wa.me/${waPhone}`}>WhatsApp</a></td></tr>; })}</tbody></table>{!bookings.length && <p className="p-5 text-sm text-gray-500">No booking requests yet.</p>}</div></section>}

      {tab === "Offers & Discounts" && <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]"><form key={editOffer?.id || "new-offer"} onSubmit={saveOffer} className={`${panel} grid gap-3`}><h2 className="serif text-2xl text-[#173c2c]">{editOffer ? "Edit offer" : "Create offer"}</h2><input className={input} name="title" placeholder="Offer title" defaultValue={editOffer?.title} required/><textarea className={input} name="description" placeholder="Description" defaultValue={editOffer?.description}/><select className={input} name="discount_type" defaultValue={editOffer?.discount_type || "percent"}><option value="percent">Percentage discount</option><option value="fixed">Fixed amount discount</option></select><input className={input} name="discount_value" type="number" min="0.01" step="0.01" placeholder="Discount value" defaultValue={editOffer?.discount_value} required/><label className="grid gap-1 text-sm">Starts<input className={input} name="starts_at" type="date" defaultValue={editOffer?.starts_at} required/></label><label className="grid gap-1 text-sm">Ends<input className={input} name="ends_at" type="date" defaultValue={editOffer?.ends_at} required/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editOffer?.active ?? true}/> Active</label><button className="btn gold" disabled={busy}>Save offer</button>{editOffer && <button type="button" onClick={() => setEditOffer(null)} className="rounded-lg border px-3 py-2">Cancel editing</button>}</form><div className="grid gap-3">{offers.map(offer => <article key={offer.id} className={panel}><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">{offer.title}</h3><p className="text-sm text-gray-600">{offer.discount_type === "percent" ? `${offer.discount_value}%` : money(offer.discount_value)} discount · {offer.starts_at} to {offer.ends_at} · {offer.active ? "Active" : "Disabled"}</p><p className="mt-1 text-sm">{offer.description}</p></div><div className="flex gap-2"><button onClick={() => setEditOffer(offer)} className="rounded-lg border px-3 py-2 text-sm">Edit</button><button onClick={() => void deleteOffer(offer)} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Delete</button></div></div></article>)}{!offers.length && <p className={`${panel} text-sm text-gray-500`}>No offers created.</p>}</div></div>}

      {tab === "Website Settings" && <form onSubmit={saveSettings} className={`${panel} grid max-w-3xl gap-4 md:grid-cols-2`}><label className="grid gap-1 text-sm">Business name<input className={input} name="business_name" defaultValue={settings.business_name} required/></label><label className="grid gap-1 text-sm">WhatsApp number<input className={input} name="whatsapp_number" defaultValue={settings.whatsapp_number} required/></label><label className="grid gap-1 text-sm md:col-span-2">Business description<textarea className={input} name="description" rows={2} defaultValue={settings.description}/></label><label className="grid gap-1 text-sm">Instagram URL<input className={input} name="instagram_url" type="url" defaultValue={settings.instagram_url}/></label><label className="grid gap-1 text-sm">Address / location<input className={input} name="address" defaultValue={settings.address}/></label><label className="grid gap-1 text-sm md:col-span-2">Homepage hero heading<input className={input} name="hero_heading" defaultValue={settings.hero_heading} required/></label><label className="grid gap-1 text-sm md:col-span-2">Homepage hero text<textarea className={input} name="hero_text" rows={3} defaultValue={settings.hero_text}/></label><label className="grid gap-1 text-sm md:col-span-2">Artist experience, training and profile<textarea className={input} name="artist_experience" rows={4} defaultValue={settings.artist_experience} placeholder="Add the artist's real experience and background"/></label><label className="grid gap-1 text-sm md:col-span-2">Contact details<textarea className={input} name="contact_details" rows={2} defaultValue={settings.contact_details}/></label><label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="home_service_available" defaultChecked={settings.home_service_available}/> Home service available</label><button className="btn gold md:col-span-2" disabled={busy}>Save website settings</button></form>}
      </>}
    </section>
  </div></main>;
}
