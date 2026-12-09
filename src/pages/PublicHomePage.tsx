import React, { useEffect, useState } from 'react';
import { ArrowRight, Shield, Trophy, Users, CalendarDays, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { BrandMark } from '../components/BozokBrand';
import { Badge, Button, EmptyState } from '../components/ui';
import { PLATFORM_BRAND } from '../constants/brand';
import { isSupabaseConfigured } from '../lib/supabase';
import { listPublicTournaments, type PublicTournament } from '../repositories/publicCommunityRepository';
import { isPublicTournamentInDiscovery } from '../services/tournamentVisibility';

const publicStatusLabels: Record<string, string> = {
  draft: 'Taslak', planned: 'Planlandı', registration_open: 'Kayıt açık',
  registration_closed: 'Kayıt kapalı', ongoing: 'Devam ediyor',
  completed: 'Tamamlandı', cancelled: 'İptal edildi',
};

export const PublicHomePage: React.FC = () => {
  const { db } = useEsports();
  const [publicTournaments, setPublicTournaments] = useState<PublicTournament[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicTournaments()
      .then((items) => { if (active) setPublicTournaments(items || []); })
      .catch(() => { if (active) setPublicTournaments([]); });
    return () => { active = false; };
  }, []);

  const tournaments = [...db.tournaments]
    .filter(isPublicTournamentInDiscovery)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const featuredRemoteTournaments = publicTournaments.slice(0, 3);

  return (
    <div>
      <section className="arena-hero">
        <div aria-hidden="true" className="arena-hero-grid pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="arena-hero-glow pointer-events-none absolute -right-40 -top-40 rounded-full" />
        <div className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:px-12 lg:py-20">
          <div className="relative z-10 max-w-3xl">
            <div className="arena-kicker"><span className="arena-kicker-dot" /> ORGANİZASYON VE REKABET <span className="arena-kicker-line" /> 01 / KEŞFET</div>
            <h1 className="arena-display mt-8 text-white">
              eSPORT<br /><span className="arena-brand-initial">MANAGER</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-zinc-300 sm:text-lg">
              Oyuncular, takımlar ve turnuvalar için tek merkez. Organizasyonunu oluştur, rekabeti takip et ve sahadaki yerini al.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/register" className="arena-cta-primary">Platforma katıl <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/tournaments" className="arena-cta-secondary">Turnuvaları keşfet <Trophy className="h-4 w-4" /></Link>
            </div>
            <div className="mt-12 grid max-w-xl grid-cols-3 border-t border-white/10 pt-5">
              <Link to="/players" className="group border-r border-white/10 pr-3">
                <span className="block text-sm font-extrabold text-white">OYUNCULAR</span><span className="mt-2 block text-xs text-zinc-500 group-hover:text-zinc-300">Profilleri keşfet</span>
              </Link>
              <Link to="/teams" className="group border-r border-white/10 px-4">
                <span className="block text-sm font-extrabold text-white">TAKIMLAR</span><span className="mt-2 block text-xs text-zinc-500 group-hover:text-zinc-300">Kadroları incele</span>
              </Link>
              <Link to="/tournaments" className="group pl-4">
                <span className="block text-sm font-extrabold text-white">TURNUVALAR</span><span className="mt-2 block text-xs text-zinc-500 group-hover:text-zinc-300">Takvime göz at</span>
              </Link>
            </div>
          </div>

          <div className="arena-showcase relative mx-auto w-full max-w-[510px]">
            <div className="arena-showcase-top">
              <span className="flex items-center gap-2"><span className="arena-live-dot" /> PLATFORM KİMLİĞİ</span>
              <span>EST. / ESPORT</span>
            </div>
            <div className="arena-showcase-main">
              <div className="arena-showcase-watermark">EM</div>
              <div className="relative z-10 flex min-h-[330px] flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div><p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#d8b75e]">REKABETİN MERKEZİ</p><p className="mt-3 max-w-[230px] text-sm leading-6 text-zinc-400">Bir kulüpten daha fazlası. OYUNCU OL. TAKIM KUR. REKABETE KATIL. Oyuncu, takım ve turnuva yönetimi.</p></div>
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center border border-[#c9a44d]/35 bg-[#0b0c0e] p-2"><BrandMark className="h-full w-full object-contain" /></span>
                </div>
                <div className="mt-12">
                  <p className="text-xs font-bold uppercase tracking-[.18em] text-zinc-500">KENDİ HİKÂYENİ YAZ</p>
                  <h2 className="mt-3 max-w-sm font-black leading-[.95] tracking-[-.05em] text-white text-4xl sm:text-5xl">PLANLA.<br />MÜCADELE ET.<br /><span className="text-[#d8b75e]">KAZAN.</span></h2>
                </div>
                <div className="mt-9 grid grid-cols-3 gap-2">
                  <Link to="/players" className="arena-mini-tile"><Users className="h-4 w-4" /><span>OYUNCU</span></Link>
                  <Link to="/teams" className="arena-mini-tile"><Shield className="h-4 w-4" /><span>TAKIM</span></Link>
                  <Link to="/tournaments" className="arena-mini-tile"><Swords className="h-4 w-4" /><span>REKABET</span></Link>
                </div>
              </div>
            </div>
            <div className="arena-showcase-foot"><span>{PLATFORM_BRAND.name}</span><span>ORGANİZASYON PLATFORMU</span></div>
            <div className="arena-index-mark">01 — 03 / PLATFORM</div>
          </div>
        </div>
      </section>

      <div className="arena-content mx-auto max-w-[1440px] space-y-16 px-5 pb-20 sm:px-8 lg:px-12">
        <section aria-labelledby="active-tournaments" className="arena-section-featured">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">01 / TAKVİM</p><h2 id="active-tournaments" className="mt-2 text-2xl font-black text-bozok-text">Yaklaşan turnuvalar</h2></div>
            <Link to="/tournaments" className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">Tüm turnuvalar <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {(isSupabaseConfigured ? featuredRemoteTournaments.length : tournaments.length) ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {isSupabaseConfigured ? featuredRemoteTournaments.map((tournament) => (
                <Link key={tournament.tournament_id} to={`/tournaments/${encodeURIComponent(tournament.tournament_id)}`} className="arena-tournament-card group rounded-2xl border border-bozok-border bg-bozok-card p-6 transition">
                  <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Trophy className="h-5 w-5" /></span><Badge>{publicStatusLabels[tournament.status] || 'Yayımlandı'}</Badge></div>
                  <h3 className="mt-5 text-xl font-black tracking-tight text-bozok-text group-hover:text-bozok-primary">{tournament.name}</h3>
                  <p className="mt-1 text-sm text-bozok-muted">{tournament.game_name}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted"><span>{tournament.starts_at ? new Date(tournament.starts_at).toLocaleDateString('tr-TR') : 'Tarih açıklanmadı'}</span><span>{tournament.approved_entry_count}{tournament.max_entries ? ` / ${tournament.max_entries}` : ''} katılımcı</span></div>
                </Link>
              )) : tournaments.map((tournament) => (
                <Link key={tournament.id} to={`/tournaments/${tournament.id}`} className="arena-tournament-card group rounded-2xl border border-bozok-border bg-bozok-card p-6 transition">
                  <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><CalendarDays className="h-5 w-5" /></span><TournamentStatusBadge status={tournament.status} /></div>
                  <h3 className="mt-5 text-xl font-black tracking-tight text-bozok-text group-hover:text-bozok-primary">{tournament.name}</h3>
                  <p className="mt-1 text-sm text-bozok-muted">{tournament.gameSnapshot.name}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted"><span>{formatDisplayDate(tournament.date)}</span><span>{tournament.teams.length} takım</span></div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="Şu anda listelenecek turnuva yok" description="Yeni turnuvalar yayınlandığında takvim ve katılım bilgileri bu bölümde yer alacak." action={<Link to="/tournaments"><Button variant="secondary">Turnuva arşivine git</Button></Link>} />
          )}
        </section>
      </div>
    </div>
  );
};
