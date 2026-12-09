import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

async function findOrInviteUser(email: string) {
  const normalized = email.trim().toLowerCase();
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((item) => item.email?.toLowerCase() === normalized);
    if (user) return { user, invited: false };
    if (data.users.length < 1000) break;
  }
  const { data, error } = await admin.auth.admin.inviteUserByEmail(normalized);
  if (error) throw error;
  if (!data.user) throw new Error("Davet edilen kullanıcı alınamadı.");
  return { user: data.user, invited: true };
}
async function getEmail(userId: string) {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  return data.user.email ?? "";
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
    const { data: superRole, error: superRoleError } = await admin.from("platform_roles")
      .select("user_id").eq("user_id", callerId).eq("role", "super_admin").maybeSingle();
    if (superRoleError) throw superRoleError;
    if (!superRole) return json({ error: "Bu işlem yalnızca Süper Yönetici tarafından yapılabilir." }, 403);

    const body = await req.json();
    const action = String(body.action ?? "");
    if (action === "list") {
      const [platformResult, membershipResult, universityResult] = await Promise.all([
        admin.from("platform_roles").select("user_id, role, granted_at, reason").order("granted_at", { ascending: false }),
        admin.from("university_memberships").select("user_id, university_id, role, status, joined_at, universities(name)")
          .eq("role", "university_admin").in("status", ["active", "suspended"]).order("joined_at", { ascending: false }),
        admin.from("universities").select("id, name, status").order("name"),
      ]);
      if (platformResult.error) throw platformResult.error;
      if (membershipResult.error) throw membershipResult.error;
      if (universityResult.error) throw universityResult.error;
      const platformRows = platformResult.data ?? [];
      const membershipRows = membershipResult.data ?? [];
      const ids = [...new Set([...platformRows.map((row) => row.user_id), ...membershipRows.map((row) => row.user_id)])];
      const emailPairs = await Promise.all(ids.map(async (id) => [id, await getEmail(id)] as const));
      const emailMap = Object.fromEntries(emailPairs);
      return json({
        canManageAdmins: true,
        platformAdmins: platformRows.map((row) => ({
          userId: row.user_id, email: emailMap[row.user_id] ?? "", role: row.role,
          grantedAt: row.granted_at, reason: row.reason ?? "",
        })),
        universityAdmins: membershipRows.map((row) => ({
          userId: row.user_id, email: emailMap[row.user_id] ?? "", universityId: row.university_id,
          universityName: Array.isArray(row.universities) ? row.universities[0]?.name ?? "" : row.universities?.name ?? "",
          status: row.status, joinedAt: row.joined_at,
        })),
        universities: universityResult.data ?? [],
      });
    }

    if (action === "grant") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const role = String(body.role ?? "");
      const reason = String(body.reason ?? "").trim().slice(0, 300);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Geçerli bir e-posta adresi girin." }, 400);
      if (!["admin", "university_admin"].includes(role)) return json({ error: "Geçersiz yetki türü." }, 400);
      if (role === "university_admin" && !String(body.universityId ?? "")) return json({ error: "Üniversite seçilmelidir." }, 400);
      const { user, invited } = await findOrInviteUser(email);
      if (user.id === callerId) return json({ error: "Kendinize yetki atayamazsınız." }, 400);

      if (role === "admin") {
        const { error } = await admin.from("platform_roles").upsert({
          user_id: user.id, role: "admin", granted_by: callerId, reason: reason || null,
        }, { onConflict: "user_id,role" });
        if (error) throw error;
        const { error: metadataError } = await admin.auth.admin.updateUserById(user.id, {
          app_metadata: { ...(user.app_metadata ?? {}), role: "admin" },
        });
        if (metadataError) throw metadataError;
      } else {
        const universityId = String(body.universityId);
        const { data: university, error: universityError } = await admin.from("universities")
          .select("id").eq("id", universityId).maybeSingle();
        if (universityError) throw universityError;
        if (!university) return json({ error: "Üniversite bulunamadı." }, 404);
        const now = new Date().toISOString();
        const { error } = await admin.from("university_memberships").upsert({
          university_id: universityId, user_id: user.id, role: "university_admin", status: "active",
          decided_at: now, decided_by: callerId,
        }, { onConflict: "university_id,user_id" });
        if (error) throw error;
      }
      await admin.from("audit_logs").insert({
        id: crypto.randomUUID(), actor_id: callerId,
        university_id: role === "university_admin" ? String(body.universityId) : null,
        action: "grant_role", entity_type: "user", entity_id: user.id,
        metadata: { email, role, invited, reason },
      });
      return json({ success: true, invited, email, role });
    }

    if (action === "revoke") {
      const userId = String(body.userId ?? "");
      const role = String(body.role ?? "");
      if (!userId || !["admin", "university_admin"].includes(role)) return json({ error: "Geçersiz yetki kaldırma isteği." }, 400);
      if (userId === callerId) return json({ error: "Kendi Süper Yönetici erişiminizi kaldıramazsınız." }, 400);
      if (role === "admin") {
        const { data: protectedSuperAdmin, error: protectedRoleError } = await admin.from("platform_roles")
          .select("user_id").eq("user_id", userId).eq("role", "super_admin").maybeSingle();
        if (protectedRoleError) throw protectedRoleError;
        if (protectedSuperAdmin) {
          return json({ error: "Süper Yönetici yetkisi bu ekrandan kaldırılamaz." }, 403);
        }
        const { error } = await admin.from("platform_roles").delete().eq("user_id", userId).eq("role", "admin");
        if (error) throw error;
        const { data: stillSuper, error: checkError } = await admin.from("platform_roles")
          .select("user_id").eq("user_id", userId).eq("role", "super_admin").maybeSingle();
        if (checkError) throw checkError;
        if (!stillSuper) {
          const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId);
          if (targetError) throw targetError;
          const metadata = { ...(target.user.app_metadata ?? {}) };
          delete metadata.role;
          const { error: metadataError } = await admin.auth.admin.updateUserById(userId, { app_metadata: metadata });
          if (metadataError) throw metadataError;
        }
      } else {
        const { error } = await admin.from("university_memberships").update({ status: "suspended", is_primary: false })
          .eq("user_id", userId).eq("university_id", String(body.universityId ?? "")).eq("role", "university_admin");
        if (error) throw error;
      }
      await admin.from("audit_logs").insert({
        id: crypto.randomUUID(), actor_id: callerId,
        university_id: role === "university_admin" ? String(body.universityId) : null,
        action: "revoke_role", entity_type: "user", entity_id: userId, metadata: { role },
      });
      return json({ success: true });
    }
    return json({ error: "Desteklenmeyen işlem." }, 400);
  } catch (error) {
    console.error("manage-admins failed:", error);
    return json({ error: "Yönetici işlemi tamamlanamadı. Lütfen tekrar deneyin." }, 500);
  }
});
