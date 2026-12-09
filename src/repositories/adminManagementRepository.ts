import { supabase } from '../lib/supabase';

export type ManagedPlatformRole = {
  userId: string;
  email: string;
  role: 'super_admin' | 'admin';
  grantedAt: string;
  reason: string;
};

export type ManagedUniversityRole = {
  userId: string;
  email: string;
  universityId: string;
  universityName: string;
  status: 'active' | 'suspended';
  joinedAt: string | null;
};

export type ManagedUniversity = { id: string; name: string; status: string };

export type AdminManagementData = {
  canManageAdmins: boolean;
  platformAdmins: ManagedPlatformRole[];
  universityAdmins: ManagedUniversityRole[];
  universities: ManagedUniversity[];
};

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Yönetici yönetimi için Supabase bağlantısı gerekli.');
  const { data, error } = await supabase.functions.invoke<T>('manage-admins', { body });
  if (error) throw new Error(error.message || 'Yönetici servisine ulaşılamadı.');
  if (!data) throw new Error('Yönetici servisinden yanıt alınamadı.');
  const payload = data as T & { error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload;
}

export function listManagedAdmins() {
  return invoke<AdminManagementData>({ action: 'list' });
}

export function grantManagedRole(input: {
  email: string;
  role: 'admin' | 'university_admin';
  universityId?: string;
  reason?: string;
}) {
  return invoke<{ success: true; invited: boolean; email: string; role: string }>({
    action: 'grant',
    ...input,
  });
}

export function revokeManagedRole(input: {
  userId: string;
  role: 'admin' | 'university_admin';
  universityId?: string;
}) {
  return invoke<{ success: true }>({ action: 'revoke', ...input });
}
