import { createBrowserClient } from "@supabase/ssr";
export const supabase = () => {
 const u=process.env.NEXT_PUBLIC_SUPABASE_URL, k=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!u||!k) throw new Error("Add Supabase URL and anon key to .env.local");
 return createBrowserClient(u,k);
};