import { supabase } from '../lib/supabase';

export interface CommunityAuthor {
  username: string | null;
  nickname: string;
  avatar_path: string | null;
}

export interface CommunityComment {
  id: string;
  body: string;
  created_at: string;
  author_profile_id: string;
  author: CommunityAuthor | null;
}

export interface CommunityPost {
  id: string;
  body: string;
  created_at: string;
  author_profile_id: string;
  author: CommunityAuthor | null;
  reaction_count: number;
  liked_by_me: boolean;
  comments: CommunityComment[];
}

type RawAuthor = {
  username?: string | null;
  nickname?: string | null;
  avatar_path?: string | null;
};

function client() {
  if (!supabase) throw new Error('Topluluk servisi şu anda kullanılamıyor.');
  return supabase;
}

function author(value: unknown): CommunityAuthor | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== 'object') return null;
  const item = row as RawAuthor;
  return {
    username: typeof item.username === 'string' ? item.username : null,
    nickname: typeof item.nickname === 'string' && item.nickname.trim() ? item.nickname : 'Oyuncu',
    avatar_path: typeof item.avatar_path === 'string' ? item.avatar_path : null,
  };
}

function makeId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (!uuid) throw new Error('Bu tarayıcı güvenli içerik kimliği üretemiyor.');
  return `${prefix}_${uuid.replaceAll('-', '').toLowerCase()}`;
}

export async function listCommunityPosts(viewerProfileId?: string | null): Promise<CommunityPost[]> {
  const { data, error } = await client()
    .from('community_posts')
    .select(`
      id, body, created_at, author_profile_id,
      profiles!community_posts_author_profile_id_fkey(username,nickname,avatar_path),
      community_post_reactions(profile_id),
      community_post_comments(
        id, body, created_at, author_profile_id,
        profiles!community_post_comments_author_profile_id_fkey(username,nickname,avatar_path)
      )
    `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;

  return (data || []).map((raw: any) => {
    const reactions = Array.isArray(raw.community_post_reactions) ? raw.community_post_reactions : [];
    const comments = Array.isArray(raw.community_post_comments) ? raw.community_post_comments : [];
    return {
      id: String(raw.id),
      body: String(raw.body),
      created_at: String(raw.created_at),
      author_profile_id: String(raw.author_profile_id),
      author: author(raw.profiles),
      reaction_count: reactions.length,
      liked_by_me: Boolean(viewerProfileId && reactions.some((reaction: any) => reaction.profile_id === viewerProfileId)),
      comments: comments.map((comment: any) => ({
        id: String(comment.id),
        body: String(comment.body),
        created_at: String(comment.created_at),
        author_profile_id: String(comment.author_profile_id),
        author: author(comment.profiles),
      })),
    } satisfies CommunityPost;
  });
}

export async function createCommunityPost(profileId: string, body: string): Promise<void> {
  const cleanBody = body.trim();
  if (!cleanBody || cleanBody.length > 1200) throw new Error('Gönderi 1–1200 karakter arasında olmalıdır.');
  const { error } = await client().from('community_posts').insert({
    id: makeId('post'),
    author_profile_id: profileId,
    body: cleanBody,
  });
  if (error) throw error;
}

export async function toggleCommunityReaction(
  postId: string,
  profileId: string,
  liked: boolean
): Promise<void> {
  const query = client().from('community_post_reactions');
  const result = liked
    ? await query.delete().eq('post_id', postId).eq('profile_id', profileId)
    : await query.insert({ post_id: postId, profile_id: profileId });
  if (result.error) throw result.error;
}

export async function createCommunityComment(
  postId: string,
  profileId: string,
  body: string
): Promise<void> {
  const cleanBody = body.trim();
  if (!cleanBody || cleanBody.length > 500) throw new Error('Yorum 1–500 karakter arasında olmalıdır.');
  const { error } = await client().from('community_post_comments').insert({
    id: makeId('comment'),
    post_id: postId,
    author_profile_id: profileId,
    body: cleanBody,
  });
  if (error) throw error;
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const { error } = await client().from('community_posts').delete().eq('id', postId);
  if (error) throw error;
}

export async function reportCommunityPost(input: {
  reporterId: string;
  authorProfileId: string;
  postId: string;
  postBody: string;
  reason: string;
}): Promise<void> {
  const reason = input.reason.trim();
  if (!reason || reason.length > 1000) throw new Error('Şikâyet nedeni 1–1000 karakter arasında olmalıdır.');
  const { error } = await client().from('reports').insert({
    id: makeId('report'),
    reporter_id: input.reporterId,
    target_type: 'profile',
    profile_id: input.authorProfileId,
    category: 'community_post',
    description: reason,
    target_snapshot: { post_id: input.postId, post_body: input.postBody.slice(0, 1200) },
    status: 'pending',
    assignee_id: null,
  });
  if (error) throw error;
}
