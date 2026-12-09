import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, UserPlus, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, Badge, Button, Card, EmptyState, Input, LoadingState } from '../components/ui';
import { cancelFriendRequest, ensureFriendshipIdentity, listMyFriendships, removeFriend, respondToFriendRequest, sendFriendRequest, subscribeToFriendPresence, type FriendshipRow } from '../repositories/friendshipRepository';

const pageClass = 'mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8';
const nameOf = (item: FriendshipRow) => item.nickname || (item.username ? `@${item.username}` : item.player_code);
const dateOf = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('tr-TR');
};

export const FriendsPage: React.FC = () => {
  const [code, setCode] = useState('');
  const [myCode, setMyCode] = useState('');
  const [myProfileId, setMyProfileId] = useState('');
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => new Set());
  const [items, setItems] = useState<FriendshipRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [identity, friendships] = await Promise.all([ensureFriendshipIdentity(), listMyFriendships()]);
      setMyCode(identity.player_code);
      setMyProfileId(identity.profile_id);
      setItems(friendships);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Arkadaş listesi yüklenemedi.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!myProfileId) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const friendIds = items.filter((item) => item.relationship === 'friend' && item.presence_key).map((item) => item.presence_key as string);
    void subscribeToFriendPresence(myProfileId, friendIds, setOnlineIds)
      .then((stop) => { if (cancelled) stop(); else cleanup = stop; })
      .catch(() => setOnlineIds(new Set()));
    return () => { cancelled = true; cleanup?.(); };
  }, [myProfileId, items]);

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true); setError(''); setNotice('');
    try {
      await sendFriendRequest(code);
      setCode('');
      setNotice('Arkadaşlık isteği gönderildi; karşı tarafa bildirim iletildi.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'İstek gönderilemedi.'); }
    finally { setSubmitting(false); }
  };
  const act = async (item: FriendshipRow, action: 'accept' | 'reject' | 'cancel' | 'remove') => {
    setBusyId(item.friendship_id); setError(''); setNotice('');
    try {
      if (action === 'accept') await respondToFriendRequest(item.friendship_id, true);
      if (action === 'reject') await respondToFriendRequest(item.friendship_id, false);
      if (action === 'cancel') await cancelFriendRequest(item.friendship_id);
      if (action === 'remove') await removeFriend(item.friendship_id);
      setNotice(action === 'accept' ? 'Arkadaşlık isteği kabul edildi.' : action === 'reject' ? 'İstek reddedildi.' : action === 'cancel' ? 'İstek iptal edildi.' : 'Arkadaş kaldırıldı.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'İşlem tamamlanamadı.'); }
    finally { setBusyId(''); }
  };
  const accepted = items.filter((item) => item.relationship === 'friend');
  const incoming = items.filter((item) => item.relationship === 'incoming');
  const outgoing = items.filter((item) => item.relationship === 'outgoing');

  const row = (item: FriendshipRow, actions: React.ReactNode) => (
    <Card key={item.friendship_id} className="flex flex-wrap items-center gap-3 p-4">
      <Avatar name={nameOf(item)} src={item.avatar_url || undefined} />
      <div className="min-w-0 flex-1">
        {item.username ? (
          <Link
            to={`/players/${encodeURIComponent(item.username)}`}
            className="inline-flex max-w-full items-center gap-1 truncate font-semibold text-bozok-text hover:text-bozok-primary"
          >
            <span className="truncate">{nameOf(item)}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </Link>
        ) : (
          <p className="truncate font-semibold text-bozok-text">{nameOf(item)}</p>
        )}
        <p className="text-xs text-bozok-muted">{item.username ? `@${item.username} · ` : ''}{item.player_code} · {dateOf(item.created_at)}</p>
        {item.relationship === 'friend' && <p className={`mt-1 flex items-center gap-1.5 text-xs ${item.presence_key && onlineIds.has(item.presence_key) ? 'text-emerald-400' : 'text-bozok-muted'}`}><span className={`h-2 w-2 rounded-full ${item.presence_key && onlineIds.has(item.presence_key) ? 'bg-emerald-400' : 'bg-bozok-muted/60'}`} />{item.presence_key && onlineIds.has(item.presence_key) ? 'Çevrimiçi' : 'Çevrimdışı'}</p>}
      </div>
      {actions}
    </Card>
  );

  return <main className={pageClass}>
    <header className="mb-7">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Topluluk</p>
      <h1 className="mt-2 text-3xl font-black text-bozok-text">Arkadaşlarım</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-bozok-muted">Oyuncu kodunu paylaş, arkadaşlarını bul ve isteklerini yönet. Arkadaşlıklar takım davetlerinden bağımsızdır.</p>
    </header>
    <Card className="mb-6 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-bozok-muted">Senin oyuncu kodun</p><p className="mt-1 text-2xl font-black tracking-wider text-bozok-text">{myCode || '...'}</p><p className="mt-1 text-xs text-bozok-muted">Arkadaşların seni bu kodla bulabilir.</p></div>
        <Button type="button" disabled={!myCode} onClick={() => void navigator.clipboard.writeText(myCode).then(() => setNotice('Oyuncu kodun kopyalandı.'), () => setError('Kod kopyalanamadı; elle seçip kopyalayabilirsin.'))}><Copy className="h-4 w-4" /> Kodu kopyala</Button>
      </div>
      <form onSubmit={(event) => void send(event)} className="mt-6 border-t border-bozok-border pt-5">
        <label htmlFor="friend-code" className="mb-2 block text-sm font-semibold text-bozok-text">Oyuncu koduyla arkadaş ekle</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="friend-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="CA-XXXXXX" maxLength={9} autoComplete="off" required />
          <Button type="submit" variant="primary" disabled={submitting || !code.trim()}><UserPlus className="h-4 w-4" />{submitting ? 'Gönderiliyor...' : 'İstek gönder'}</Button>
        </div>
      </form>
    </Card>
    {error && <Card role="alert" className="mb-4 border-bozok-primary/35 p-4 text-sm text-bozok-primary">{error}</Card>}
    {notice && <Card role="status" className="mb-4 border-emerald-900/60 p-4 text-sm text-emerald-200">{notice}</Card>}
    {loading ? <LoadingState label="Arkadaş listesi yükleniyor..." /> : <div className="space-y-7">
      <section>
        <div className="mb-3 flex items-center gap-2"><Users className="h-5 w-5 text-bozok-primary" /><h2 className="text-lg font-bold text-bozok-text">Arkadaşların</h2><Badge>{accepted.length}</Badge></div>
        {accepted.length ? <div className="grid gap-3 sm:grid-cols-2">{accepted.map((item) => row(item, <Button type="button" variant="ghost" disabled={busyId === item.friendship_id} onClick={() => void act(item, 'remove')}><X className="h-4 w-4" /> Kaldır</Button>))}</div> : <EmptyState title="Henüz arkadaşın yok" description="Yukarıya arkadaşının oyuncu kodunu girerek ilk isteğini gönderebilirsin." />}
      </section>
      <section>
        <div className="mb-3 flex items-center gap-2"><UserPlus className="h-5 w-5 text-bozok-primary" /><h2 className="text-lg font-bold text-bozok-text">Gelen istekler</h2><Badge tone={incoming.length ? 'amber' : 'neutral'}>{incoming.length}</Badge></div>
        {incoming.length ? <div className="space-y-3">{incoming.map((item) => row(item, <><Button type="button" variant="primary" disabled={busyId === item.friendship_id} onClick={() => void act(item, 'accept')}><Check className="h-4 w-4" /> Kabul et</Button><Button type="button" variant="danger" disabled={busyId === item.friendship_id} onClick={() => void act(item, 'reject')}>Reddet</Button></>))}</div> : <p className="text-sm text-bozok-muted">Bekleyen gelen isteğin yok.</p>}
      </section>
      <section>
        <div className="mb-3 flex items-center gap-2"><UserPlus className="h-5 w-5 text-bozok-primary" /><h2 className="text-lg font-bold text-bozok-text">Gönderdiğin istekler</h2><Badge>{outgoing.length}</Badge></div>
        {outgoing.length ? <div className="space-y-3">{outgoing.map((item) => row(item, <><Badge tone="amber">Yanıt bekleniyor</Badge><Button type="button" variant="ghost" disabled={busyId === item.friendship_id} onClick={() => void act(item, 'cancel')}>İptal et</Button></>))}</div> : <p className="text-sm text-bozok-muted">Bekleyen gönderilmiş isteğin yok.</p>}
      </section>
    </div>}
  </main>;
};