import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

type EventInput = {
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string | null;
  capacity: number | null;
  registration_url: string | null;
  university_id: string | null;
  visibility: "public" | "private";
  status: "draft" | "published" | "cancelled" | "completed";
};

function parseEventInput(body: Record<string, unknown>): EventInput | string {
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const startsAt = String(body.starts_at ?? "");
  const endsAt = String(body.ends_at ?? "");
  const location = String(body.location ?? "").trim() || null;
  const universityId = String(body.university_id ?? "").trim() || null;
  const rawCapacity = body.capacity;
  const capacity = rawCapacity === null || rawCapacity === "" || rawCapacity === undefined
    ? null
    : Number(rawCapacity);
  const registrationUrl = String(body.registration_url ?? "").trim() || null;
  const visibility = String(body.visibility ?? "private");
  const status = String(body.status ?? "draft");

  if (!title || title.length > 120) return "Etkinlik başlığı 1–120 karakter arasında olmalıdır.";
  if (description.length > 5000) return "Açıklama en fazla 5000 karakter olabilir.";
  if (Number.isNaN(Date.parse(startsAt)) || Number.isNaN(Date.parse(endsAt))) return "Başlangıç ve bitiş tarihlerini kontrol edin.";
  if (Date.parse(endsAt) < Date.parse(startsAt)) return "Bitiş tarihi başlangıç tarihinden önce olamaz.";
  if (location && location.length > 200) return "Konum en fazla 200 karakter olabilir.";
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) return "Kapasite pozitif bir tam sayı olmalıdır.";
  if (registrationUrl) {
    if (registrationUrl.length > 500) return "Kayıt bağlantısı en fazla 500 karakter olabilir.";
    try {
      const parsed = new URL(registrationUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) return "Kayıt bağlantısı HTTP veya HTTPS olmalıdır.";
    } catch {
      return "Geçerli bir kayıt bağlantısı girin.";
    }
  }
  if (!["public", "private"].includes(visibility)) return "Geçersiz görünürlük seçimi.";
  if (!["draft", "published", "cancelled", "completed"].includes(status)) return "Geçersiz etkinlik durumu.";
  return {
    title,
    description,
    starts_at: new Date(startsAt).toISOString(),
    ends_at: new Date(endsAt).toISOString(),
    location,
    capacity,
    registration_url: registrationUrl,
    university_id: universityId,
    visibility: visibility as EventInput["visibility"],
    status: status as EventInput["status"],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Oturum bulunamadı." }, 401);
    const callerClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: authData, error: authError } = await callerClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Oturum geçersiz." }, 401);

    const callerId = authData.user.id;
    const { data: role, error: roleError } = await admin.from("platform_roles")
      .select("role")
      .eq("user_id", callerId)
      .in("role", ["admin", "super_admin"])
      .limit(1)
      .maybeSingle();
    if (roleError) throw roleError;
    if (!role) return json({ error: "Etkinlik yönetimi yalnızca platform yöneticilerine açıktır." }, 403);

    const body = await req.json() as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "list") {
      const [eventsResult, universitiesResult] = await Promise.all([
        admin.from("events")
          .select("id,title,description,starts_at,ends_at,location,capacity,registration_url,university_id,visibility,status,created_at,updated_at,archived_at,universities(name)")
          .order("starts_at", { ascending: true }),
        admin.from("universities").select("id,name").order("name"),
      ]);
      if (eventsResult.error) throw eventsResult.error;
      if (universitiesResult.error) throw universitiesResult.error;
      return json({ events: eventsResult.data ?? [], universities: universitiesResult.data ?? [] });
    }

    if (action === "create" || action === "update") {
      const parsed = parseEventInput(body);
      if (typeof parsed === "string") return json({ error: parsed }, 400);
      if (parsed.university_id) {
        const { data: university, error } = await admin.from("universities")
          .select("id").eq("id", parsed.university_id).maybeSingle();
        if (error) throw error;
        if (!university) return json({ error: "Seçilen üniversite bulunamadı." }, 404);
      }

      const eventId = action === "create"
        ? `event_${crypto.randomUUID().replaceAll("-", "")}`
        : String(body.event_id ?? "");
      if (!eventId) return json({ error: "Etkinlik kimliği eksik." }, 400);

      const writeResult = action === "create"
        ? await admin.from("events").insert({
            id: eventId,
            ...parsed,
            created_by: callerId,
          }).select("id").single()
        : await admin.from("events").update(parsed).eq("id", eventId).is("archived_at", null).select("id").maybeSingle();
      if (writeResult.error) throw writeResult.error;
      if (!writeResult.data) return json({ error: "Etkinlik bulunamadı veya arşivlenmiş." }, 404);

      await admin.from("audit_logs").insert({
        id: crypto.randomUUID(),
        actor_id: callerId,
        university_id: parsed.university_id,
        action: action === "create" ? "create_event" : "update_event",
        entity_type: "event",
        entity_id: eventId,
        metadata: { title: parsed.title, visibility: parsed.visibility, status: parsed.status },
      });
      return json({ success: true, event_id: eventId });
    }

    if (action === "archive") {
      const eventId = String(body.event_id ?? "");
      if (!eventId) return json({ error: "Etkinlik kimliği eksik." }, 400);
      const { data, error } = await admin.from("events")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", eventId)
        .is("archived_at", null)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Etkinlik bulunamadı veya zaten arşivlenmiş." }, 404);
      await admin.from("audit_logs").insert({
        id: crypto.randomUUID(),
        actor_id: callerId,
        action: "archive_event",
        entity_type: "event",
        entity_id: eventId,
        metadata: {},
      });
      return json({ success: true });
    }

    return json({ error: "Desteklenmeyen işlem." }, 400);
  } catch (error) {
    console.error("manage-events failed:", error);
    return json({ error: "Etkinlik işlemi tamamlanamadı. Lütfen tekrar deneyin." }, 500);
  }
});
