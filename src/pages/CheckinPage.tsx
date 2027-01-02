import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Check, ChevronDown, Loader2, RotateCcw, Search, Ticket, X } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Participant } from '../types';

type CardArt = { icon: string; title: string; accent: string };
const cardArts: CardArt[] = [
  { icon: '♉', title: 'Tài Lộc', accent: 'from-red-950 to-black' },
  { icon: '✿', title: 'Phú Quý', accent: 'from-[#6f160e] to-black' },
  { icon: '✷', title: 'Thịnh Vượng', accent: 'from-orange-950 to-black' },
  { icon: '★', title: 'Bứt Phá', accent: 'from-[#8e3508] to-black' },
  { icon: '♣', title: 'May Mắn', accent: 'from-[#421b0b] to-black' },
];
const wishes = ['Bứt phá mọi giới hạn, rực rỡ mọi hành trình!', 'May mắn đồng hành, thành công thăng hoa!', 'Năm mới tăng tốc, về đích thật ngoạn mục!', 'Chúc bạn vạn sự như ý, triệu điều bất ngờ!', 'Mở lộc đầu năm, mở ra thật nhiều cơ hội!', 'Năng lượng căng đầy, niềm vui đong đầy!', 'Một năm mới thật chill, thật vui và thật thắng!', 'Tỏa sáng theo cách riêng của bạn!', 'Chọn đúng vận may, chạm ngay thành công!', '2027: Cùng nhau bứt phá, cùng nhau rực rỡ!'];
const checkedInKey = 'yep_2026_checked_in_id';
const RESET_PIN = import.meta.env.VITE_RESET_PIN || 'XUANCAU2026';
const GOOGLE_SCRIPT_URL = import.meta.env.VITE_SHEET_WEBHOOK_URL || '';
const formatLucky = (value: number | null) => value == null ? '--' : value.toString().padStart(2, '0');
const randomFrom = <T,>(values: T[]) => { const bytes = new Uint32Array(1); crypto.getRandomValues(bytes); return values[bytes[0] % values.length]; };
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const compressImage = async (file: File, maxWidth = 1280, quality = 0.8): Promise<Blob> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const ratio = Math.min(1, maxWidth / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Không thể khởi tạo canvas nén ảnh.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('Không thể tạo ảnh JPEG nén.');
  return blob;
};

export function CheckinPage() {
  const [query, setQuery] = useState('');
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [results, setResults] = useState<Participant[]>([]);
  const [checkedIn, setCheckedIn] = useState<Participant[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCard, setSelectedCard] = useState<number | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [revealedNumber, setRevealedNumber] = useState<number | null>(null);
  const [revealReady, setRevealReady] = useState(false);
  const [countdown, setCountdown] = useState(15);
  const [anticipation, setAnticipation] = useState(3);
  const [wish, setWish] = useState('');
  const [error, setError] = useState('');
  const canSearch = useMemo(() => query.trim().length > 0, [query]);

  const loadCheckedIn = async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase.from('yep_participants').select('*').eq('is_checked_in', true).order('checked_in_at', { ascending: false });
    setCheckedIn((data as Participant[] | null) ?? []);
  };

  useEffect(() => {
    const storedId = window.localStorage.getItem(checkedInKey);
    if (storedId) setLockedId(storedId);
    if (storedId && isSupabaseConfigured) {
      supabase.from('yep_participants').select('*').eq('id', storedId).maybeSingle().then(({ data }) => { if (data) setParticipant(data as Participant); setBooting(false); });
    } else setBooting(false);
    void loadCheckedIn();
    if (!isSupabaseConfigured) return;
    const channel = supabase.channel('yep-checkin-live').on('postgres_changes', { event: '*', schema: 'public', table: 'yep_participants' }, () => { void loadCheckedIn(); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    const header = document.querySelector('main header');
    if (header && !header.querySelector('[data-yep-site-nav]')) {
      header.classList.add('yep-gala-header');
      const brand = header.querySelector(':scope > div');
      if (brand) {
        const logoLink = document.createElement('a');
        logoLink.href = '/';
        logoLink.setAttribute('aria-label', 'Trang chủ Xuân Cầu YEP');
        logoLink.className = 'flex cursor-pointer items-center gap-3';
        logoLink.innerHTML = '<img src="/logo.png" alt="Xuân Cầu" class="h-10 w-auto object-contain md:h-11">';
        brand.replaceWith(logoLink);
      }
      const title = document.createElement('div');
      title.dataset.yepSiteNav = 'true';
      title.className = 'yep-gala-header-title';
      title.innerHTML = '<strong>YEAR END PARTY 2026</strong><span>ENJOY THE SHOW</span>';
      const luckyLink = document.createElement('a');
      luckyLink.href = '/luckydraw/';
      luckyLink.className = 'yep-site-nav-lucky';
      luckyLink.title = 'Lucky Draw';
      luckyLink.setAttribute('aria-label', 'Lucky Draw');
      luckyLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.8 2.8M15.2 15.2 18 18M18 6l-2.8 2.8M8.8 15.2 6 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
      header.prepend(title);
      header.append(luckyLink);
    }
    const sections = Array.from(document.querySelectorAll('main section'));
    const photoSection = sections.find((section) => section.textContent?.includes('Ảnh check-in sự kiện'));
    const listSection = sections.find((section) => section.textContent?.includes('Danh sách đã check-in'));
    if (photoSection && listSection && listSection.parentElement) listSection.parentElement.insertBefore(photoSection, listSection);
    const checkinTable = listSection?.querySelector('table');
    checkinTable?.classList.add('checkin-list-table');
  }, [booting]);

  useEffect(() => {
    if (!canSearch || !isSupabaseConfigured || lockedId) { setResults([]); return; }
    const timer = window.setTimeout(async () => { const term = query.trim(); const { data } = await supabase.from('yep_participants').select('*').or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`).limit(6); setResults((data as Participant[] | null) ?? []); }, 250);
    return () => window.clearTimeout(timer);
  }, [query, canSearch, lockedId]);

  useEffect(() => {
    if (!showResults || !query || results.length === 0) return;
    const input = document.querySelector<HTMLInputElement>('input[placeholder="VD: 0901 234 567"]');
    const dropdown = input?.parentElement?.nextElementSibling;
    if (!(dropdown instanceof HTMLElement)) return;
    Array.from(dropdown.querySelectorAll<HTMLButtonElement>('button')).forEach((row, index) => {
      const item = results[index] as (Participant & { checked_in?: boolean }) | undefined;
      const isCheckedIn = item && (item.lucky_number != null || item.checked_in === true || item.is_checked_in === true);
      if (!isCheckedIn || row.querySelector('[data-checked-in-badge]')) return;
      row.classList.add('gap-3');
      row.querySelector('span.min-w-0')?.classList.add('flex-1');
      const badge = document.createElement('span');
      badge.dataset.checkedInBadge = 'true';
      badge.className = 'ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600';
      badge.title = 'Đã check-in';
      badge.textContent = '✓';
      row.appendChild(badge);
    });
  }, [showResults, query, results]);

  useEffect(() => {
    if (!revealReady || selectedCard === null) return;
    setCountdown(15);
    const timer = window.setInterval(() => setCountdown((current) => { if (current <= 1) { window.clearInterval(timer); setSelectedCard(null); return 0; } return current - 1; }), 1000);
    return () => window.clearInterval(timer);
  }, [revealReady, selectedCard]);

  const selectParticipant = (item: Participant) => { setParticipant(item); setQuery(item.full_name); setShowResults(false); setError(''); setSelectedCard(null); setRevealedNumber(null); setRevealReady(false); if (item.is_checked_in) { setLockedId(item.id); window.localStorage.setItem(checkedInKey, item.id); } };
  const findParticipant = async () => {
    if (!canSearch || lockedId) return;
    setLoading(true); setError('');
    try {
      const term = query.trim(); const { data, error: dbError } = await supabase.from('yep_participants').select('*').or(`phone.eq.${term},full_name.ilike.%${term}%`).limit(1).maybeSingle();
      if (dbError) throw dbError;
      if (!data) setError('Không tìm thấy thông tin. Hãy kiểm tra lại số điện thoại hoặc họ tên.'); else selectParticipant(data as Participant);
    } catch { setError(isSupabaseConfigured ? 'Không thể kết nối dữ liệu. Vui lòng thử lại sau.' : 'Chưa cấu hình Supabase. Hãy thêm VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào file .env.'); } finally { setLoading(false); }
  };

  const updateParticipant = (patch: Partial<Participant>) => setParticipant((current) => current ? { ...current, ...patch } : current);
  const resetToSearch = () => { if (lockedId) return; setParticipant(null); setQuery(''); setResults([]); setSelectedCard(null); setRevealedNumber(null); setRevealReady(false); setError(''); };
  const goHome = () => { window.localStorage.removeItem(checkedInKey); setLockedId(null); setParticipant(null); setQuery(''); setResults([]); setSelectedCard(null); setRevealedNumber(null); setRevealReady(false); setError(''); };

  const assignLuckyNumber = async (participantOverride: Participant | null = participant) => {
    if (!participantOverride) throw new Error('NO_PARTICIPANT');
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const [{ data: issued, error: readError }, { count }] = await Promise.all([
        supabase.from('yep_participants').select('lucky_number').eq('is_checked_in', true).not('lucky_number', 'is', null),
        supabase.from('yep_participants').select('id', { count: 'exact', head: true }),
      ]);
      if (readError) throw readError;
      const used = new Set((issued ?? []).map((row) => Number(row.lucky_number))); const maxNumber = Math.max(50, count ?? 50); const available = Array.from({ length: maxNumber }, (_, index) => index + 1).filter((number) => !used.has(number));
      if (!available.length) throw new Error('NO_NUMBERS');
      const luckyNumber = randomFrom(available); const checkedInAt = new Date().toISOString();
      const { data: updated, error: updateError } = await supabase.from('yep_participants').update({ lucky_number: luckyNumber, is_checked_in: true, checked_in_at: checkedInAt }).eq('id', participantOverride.id).eq('is_checked_in', false).is('lucky_number', null).select('*').maybeSingle();
      if (!updateError && updated) return updated as Participant;
      if (updateError?.code !== '23505' && !updated) throw new Error('ALREADY_CHECKED_IN');
      if (updateError && updateError.code !== '23505') throw updateError;
    }
    throw new Error('DUPLICATE_RETRY_EXHAUSTED');
  };

  const syncToSheet = (updated: Participant) => { const webhook = import.meta.env.VITE_SHEET_WEBHOOK_URL; if (!webhook) return; const checkedInAt = updated.checked_in_at ? new Date(updated.checked_in_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; void fetch(webhook, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: updated.id, lucky_number: updated.lucky_number, checked_in_at: checkedInAt }) }).catch(() => undefined); };

  const chooseCard = async (index: number, participantOverride: Participant | null = participant) => {
    if (!participantOverride || (!participantOverride.is_guest && !participantOverride.gift_received) || saving || selectedCard !== null) return;
    if (participantOverride !== participant) setParticipant(participantOverride);
    setSelectedCard(index); setSaving(true); setError(''); setWish(randomFrom(wishes)); setIsFlipped(false); setRevealReady(false);
    try {
      const seconds = randomFrom([3, 4]);
      for (let second = seconds; second > 0; second -= 1) { setAnticipation(second); await wait(1000); }
      const updated = await assignLuckyNumber(participantOverride); setParticipant(updated); setLockedId(updated.id); window.localStorage.setItem(checkedInKey, updated.id); syncToSheet(updated); setRevealedNumber(updated.lucky_number); setIsFlipped(true); confetti({ particleCount: 150, spread: 95, origin: { y: 0.58 }, colors: ['#FF671D', '#F7C948', '#FFFFFF', '#B91C1C'] }); void loadCheckedIn(); await wait(850); setRevealReady(true);
    } catch (drawError) { setSelectedCard(null); setIsFlipped(false); setError(drawError instanceof Error && drawError.message === 'NO_NUMBERS' ? 'Đã phát hết số may mắn.' : drawError instanceof Error && drawError.message === 'ALREADY_CHECKED_IN' ? 'Bạn đã được check-in ở thiết bị khác.' : 'Lật thẻ chưa thành công. Vui lòng thử lại.'); } finally { setSaving(false); }
  };
  const closeReveal = () => { if (revealReady) setSelectedCard(null); };

  if (booting) return <div className="grid min-h-screen place-items-center bg-ink text-white"><Loader2 className="animate-spin text-electric" /></div>;
  const needsGift = Boolean(participant && !participant.is_guest && !participant.gift_received);
  return <main style={{ backgroundImage: "url('/bg-yep.jpg')" }} className="relative min-h-screen overflow-hidden bg-cover bg-center bg-fixed px-4 py-6 sm:px-8"><div className="absolute inset-0 bg-black/45" /><div className="relative z-10 mx-auto flex min-h-[calc(100vh-3rem)] max-w-6xl flex-col"><header className="flex items-center justify-between text-white"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-sm font-black">XC</div><div><p className="text-sm font-black leading-none">XE MÁY XUÂN CẦU</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.18em] text-white/60">Year End Party 2026</p></div></div><span className="rounded-full border border-white/20 bg-black/25 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white/75 backdrop-blur-sm">Check-in</span></header><MarqueeTicker participants={checkedIn} /><section className="relative z-30 grid flex-1 items-center gap-10 py-12 lg:grid-cols-[.7fr_1.3fr] lg:gap-16"><div className="text-white"><p className="eyebrow">Kết nối · Bứt phá · Vươn xa</p><h1 className="mt-4 max-w-lg text-5xl font-black leading-[.96] tracking-[-.06em] drop-shadow-2xl sm:text-7xl">YEAR END PARTY <span className="text-electric">2026</span></h1><p className="mt-6 max-w-md text-sm leading-6 text-white/75">Xác nhận thông tin để nhận vé điện tử và số may mắn của bạn.</p></div><div className="relative z-30 rounded-[2rem] border border-white/30 bg-white/95 p-5 shadow-2xl backdrop-blur-md sm:p-8">{!participant ? (lockedId ? <LockedNotice /> : <SearchForm query={query} setQuery={setQuery} showResults={showResults} setShowResults={setShowResults} results={results} selectParticipant={selectParticipant} canSearch={canSearch} loading={loading} findParticipant={findParticipant} onGuestCard={(guest, index) => chooseCard(index, guest)} />) : participant.is_checked_in ? <TicketCard participant={participant} onBack={goHome} /> : <div><IdentityBox participant={participant} onReset={resetToSearch} /><CheckinPhoto participant={participant} onUpdated={(url) => updateParticipant({ checkin_photo_url: url })} />{!participant.is_guest && <GiftConfirmation participant={participant} onUpdated={(patch) => updateParticipant(patch)} />}<div className={`mt-6 transition ${needsGift ? 'pointer-events-none opacity-35 grayscale' : ''}`}><div className="mb-4 text-center"><p className="eyebrow">Lật Thẻ Bài May Mắn</p><p className="mt-2 text-sm text-black/55">Chọn 1 trong 5 lá bài lộc xuân để nhận số may mắn của riêng bạn</p></div><div className="lucky-five-grid lucky-desktop-cards">{cardArts.map((art, index) => <button key={art.title} disabled={saving || needsGift} onClick={() => chooseCard(index)} className={'fortune-card ' + (saving && selectedCard !== index ? 'fortune-card-muted' : '')}><span className={'fortune-card-face bg-gradient-to-br ' + art.accent}><span className="fortune-shimmer" /><span className="fortune-icon">{art.icon}</span><span className="fortune-title">{art.title}</span><span className="fortune-brand">XC · 2026</span></span></button>)}</div><LuckyCardCarousel disabled={needsGift} saving={saving} selectedCard={selectedCard} onChoose={chooseCard} /></div>{needsGift && <p className="mt-4 rounded-xl border border-electric/30 bg-orange-50 px-4 py-3 text-center text-xs font-black leading-5 text-electric">Vui lòng tích xác nhận đã nhận túi quà sự kiện để mở khóa lật thẻ chọn số may mắn!</p>}</div>}{error && <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs font-semibold leading-5 text-red-600"><X size={15} className="mt-0.5 shrink-0" />{error}</div>}</div></section><PhotoStack participants={checkedIn} /><CheckedInList participants={checkedIn} /><footer className="mt-10 flex items-center justify-between border-t border-white/20 py-5 text-[10px] font-bold uppercase tracking-widest text-white/55"><span>© 2026 Xuân Cầu</span><span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-electric" /> Made to celebrate</span></footer></div>{selectedCard !== null && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/88 p-6 backdrop-blur-sm"><div className={`reveal-card suspense-card ${isFlipped ? 'reveal-complete' : ''}`}><div className={`reveal-face reveal-front ${isFlipped ? 'flip-out' : ''}`}><img src="/favicon.png" alt="Xuân Cầu" className="w-16 h-16 sm:w-20 sm:h-20 object-contain mx-auto mb-6 sm:mb-8" /><span className="fortune-icon mt-5">{cardArts[selectedCard].icon}</span><span className="mt-5 text-center text-sm font-bold uppercase tracking-widest text-white/70">{isFlipped ? 'Lộc xuân đã mở!' : 'ĐANG CHỌN SỐ MAY MẮN...'}</span>{!isFlipped && <span className="mt-3 font-mono text-xl font-bold tabular-nums tracking-[.18em] text-electric">0{anticipation}</span>}</div><div className={`reveal-face reveal-back ${isFlipped ? 'flip-in' : ''}`}><span className="text-[10px] font-black uppercase tracking-[.25em] text-white/70">Số may mắn của bạn</span><div className="lucky-orb mt-4"><span>{formatLucky(revealedNumber)}</span></div><span className="mt-4 max-w-[220px] text-center text-sm font-bold leading-5">{wish}</span>{revealReady && <button onClick={closeReveal} className="mt-6 rounded-full bg-white px-5 py-3 text-xs font-black text-electric shadow-lg">{countdown > 0 ? `Xem Vé Check-in (${countdown}s)` : 'Xem Vé Check-in'}</button>}</div></div></div>}<AdminReset /></main>;
}

function AdminReset() {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [success, setSuccess] = useState(false);
  const close = () => { if (!working) { setOpen(false); setPin(''); setError(''); } };
  const clearBrowserState = () => {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      Object.keys(storage).forEach((key) => { if (/yep|lucky|checkin|race|draw/i.test(key)) storage.removeItem(key); });
    }
    window.sessionStorage.clear();
  };
  const resetEvent = async () => {
    if (pin !== RESET_PIN) { setError('Mã khóa Reset không đúng.'); return; }
    if (!isSupabaseConfigured) { setError('Chưa cấu hình Supabase.'); return; }
    setWorking(true); setError('');
    try {
      const { error: guestError } = await supabase.from('yep_participants').delete().eq('is_guest', true);
      if (guestError) throw guestError;
      const { error: staffError } = await supabase.from('yep_participants').update({ is_checked_in: false, lucky_number: null, checkin_photo_url: null, gift_received: false, gift_received_at: null, has_won: false, won_prize: null }).or('is_guest.eq.false,is_guest.is.null');
      if (staffError) throw staffError;
      for (const patch of [{ won_count: 0 }, { winner_id: null }, { used_count: 0 }]) {
        const { error: prizeError } = await supabase.from('yep_prizes').update(patch);
        if (prizeError) console.warn('Bỏ qua cột giải thưởng không tồn tại:', prizeError.message);
      }
      if (GOOGLE_SCRIPT_URL) {
        try {
          await fetch(GOOGLE_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'reset' }),
          });
        } catch (err) {
          console.warn('Không thể gọi reset Google Sheet:', err);
        }
      }
      clearBrowserState(); setSuccess(true);
      window.setTimeout(() => window.location.reload(), 1500);
    } catch (resetError) {
      const message = resetError instanceof Error ? resetError.message : 'Không thể reset dữ liệu.';
      console.error('Admin reset failed:', resetError); setError(message); setWorking(false);
    }
  };
  return <><button type="button" aria-label="Reset dữ liệu (Admin)" title="Reset dữ liệu (Admin)" onClick={() => { setOpen(true); setError(''); }} className="fixed bottom-3.5 right-3.5 z-40 rounded-full p-1 text-white opacity-25 transition hover:opacity-90"><RotateCcw size={15} /></button>{open && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4 backdrop-blur-md"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl border border-red-400/30 bg-slate-950 p-6 text-white shadow-2xl"><div className="mb-4 flex items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.2em] text-red-400">Khu vực quản trị</p><h2 className="mt-2 text-xl font-black">RESET DỮ LIỆU SỰ KIỆN</h2></div><button type="button" onClick={close} disabled={working} className="text-white/50 hover:text-white"><X size={18} /></button></div><p className="text-sm leading-6 text-white/70">Thao tác này sẽ đưa toàn bộ trạng thái check-in, số may mắn, ảnh check-in, khách mời test và kết quả quay thưởng về ban đầu. Danh sách CBNV gốc và cơ cấu giải thưởng vẫn được giữ nguyên.</p>{success ? <p className="mt-5 rounded-xl bg-emerald-500/15 px-4 py-3 text-sm font-black text-emerald-300">Đã reset dữ liệu thành công! Hệ thống sẵn sàng cho sự kiện.</p> : <><input type="password" autoFocus value={pin} onChange={(event) => { setPin(event.target.value); setError(''); }} onKeyDown={(event) => event.key === 'Enter' && resetEvent()} placeholder="Nhập mã khóa Reset" className="mt-5 w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-center text-base font-bold tracking-[.2em] text-white outline-none focus:border-red-400" />{error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300">{error}</p>}<div className="mt-5 flex gap-3"><button type="button" onClick={close} disabled={working} className="flex-1 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white/70 hover:bg-white/10 disabled:opacity-40">Hủy</button><button type="button" onClick={resetEvent} disabled={working} className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-black text-white hover:bg-red-500 disabled:opacity-50">{working ? 'Đang reset...' : 'Xác nhận Reset'}</button></div></>}</div></div>}</>;
}

function LockedNotice() { return <div className="rounded-2xl border border-electric/30 bg-orange-50 p-6 text-center"><p className="text-lg font-black text-ink">Thiết bị đã được khóa</p><p className="mt-2 text-sm leading-6 text-black/60">Vé check-in của nhân sự này đã được lưu trên thiết bị. Không thể check-in hộ người khác.</p></div>; }
function IdentityBox({ participant, onReset }: { participant: Participant; onReset: () => void }) { return <div className="overflow-hidden rounded-2xl border border-black/10 bg-black/[0.03] p-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-black uppercase tracking-[.18em] text-electric">Xác nhận thông tin</p><button onClick={onReset} className="shrink-0 text-xs font-black text-electric hover:underline">Chọn lại</button></div><div className="grid min-w-0 grid-cols-1 items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]"><Avatar participant={participant} className="mx-auto h-20 w-20 rounded-full border-2 border-[#FF671D] shadow-md sm:mx-0" /><div className="min-w-0 flex-1 overflow-hidden"><div className="grid min-w-0 grid-cols-1 gap-2 text-sm"><InfoRow label="Họ tên" value={participant.full_name} /><InfoRow label="Số điện thoại" value={participant.phone} /><InfoRow label="Bộ phận" value={participant.department || 'Xuân Cầu'} /></div></div></div></div>; }
function InfoRow({ label, value }: { label: string; value: string }) { return <div className="flex items-start gap-2 min-w-0"><span className="shrink-0 text-xs font-normal text-slate-500">{label}</span><strong className="min-w-0 flex-1 break-words whitespace-normal leading-snug text-left text-[13px] font-normal text-ink">{value}</strong></div>; }
function SearchForm({ query, setQuery, showResults, setShowResults, results, selectParticipant, canSearch, loading, findParticipant, onGuestCard }: { query: string; setQuery: (value: string) => void; showResults: boolean; setShowResults: (value: boolean) => void; results: Participant[]; selectParticipant: (item: Participant) => void; canSearch: boolean; loading: boolean; findParticipant: () => void; onGuestCard: (participant: Participant, index: number) => void | Promise<void> }) {
  const [guestMode, setGuestMode] = useState(false);
  const [guestPrefill, setGuestPrefill] = useState({ fullName: '', phone: '' });
  const [localError, setLocalError] = useState('');

  const handleEnjoy = async () => {
    const term = query.trim();
    if (!term) { setLocalError('Vui lòng nhập số điện thoại hoặc họ và tên của bạn'); return; }
    setLocalError('');
    const exactLocal = results.find((item) => item.phone === term || item.full_name.trim().toLowerCase() === term.toLowerCase());
    if (exactLocal) { selectParticipant(exactLocal); return; }
    if (!isSupabaseConfigured) { setGuestPrefill(/^\d+$/.test(term) ? { fullName: '', phone: term } : { fullName: term, phone: '' }); setGuestMode(true); return; }
    try {
      const { data } = await supabase.from('yep_participants').select('*').or(`phone.eq.${term},full_name.ilike.%${term}%`).limit(10);
      const exact = (data as Participant[] | null)?.find((item) => item.phone === term || item.full_name.trim().toLowerCase() === term.toLowerCase());
      if (exact) selectParticipant(exact);
      else { setGuestPrefill(/^\d+$/.test(term) ? { fullName: '', phone: term } : { fullName: term, phone: '' }); setGuestMode(true); }
    } catch {
      setGuestPrefill(/^\d+$/.test(term) ? { fullName: '', phone: term } : { fullName: term, phone: '' });
      setGuestMode(true);
    }
  };

  if (guestMode) return <GuestForm initialFullName={guestPrefill.fullName} initialPhone={guestPrefill.phone} onBack={() => setGuestMode(false)} onCreated={selectParticipant} onGuestCard={onGuestCard} />;
  return <><div className="mb-7"><p className="text-xl font-black">Xác nhận tham dự</p><p className="mt-1 text-sm text-black/45">Nhập số điện thoại hoặc chọn tên của bạn</p></div><div><label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-black/45">Số điện thoại / Họ và tên</label><div className={`flex items-center gap-3 rounded-2xl border bg-[#fafafa] px-4 py-4 transition ${showResults ? 'border-electric ring-4 ring-electric/10' : 'border-black/10'}`}><Search size={18} className="text-black/35" /><input autoComplete="off" value={query} onFocus={() => setShowResults(true)} onChange={(event) => { setQuery(event.target.value); setShowResults(true); setLocalError(''); }} onKeyDown={(event) => event.key === 'Enter' && handleEnjoy()} placeholder="VD: 0901 234 567" className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-black/25" /><ChevronDown size={17} className="text-black/30" /></div>{showResults && query && results.length > 0 && <div className="relative z-50 mt-2 w-full overflow-hidden rounded-2xl border border-black/10 bg-white p-1 shadow-2xl">{results.map((item) => <button key={item.id} onMouseDown={() => selectParticipant(item)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-electric/5"><Avatar participant={item} className="h-9 w-9 rounded-full" /><span className="min-w-0"><span className="block truncate text-sm font-bold">{item.full_name}</span><span className="text-xs text-black/40">{item.phone} · {item.department || 'Xuân Cầu'}{item.is_guest ? ' · Khách mời' : ''}</span></span></button>)}</div>}{showResults && query && results.length === 0 && <p className="mt-2 text-xs leading-relaxed text-slate-500">Không tìm thấy thông tin CBNV phù hợp. Vui lòng thử tìm lại theo Họ tên, hoặc bấm 'Enjoy The Show' để tham gia với tư cách Khách mời.</p>}</div><button type="button" disabled={loading} onClick={handleEnjoy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-electric px-5 py-4 text-sm font-black text-white transition hover:bg-[#e95813] disabled:cursor-not-allowed disabled:opacity-40">Enjoy The Show</button>{localError && <p className="mt-3 rounded-xl bg-orange-50 px-3 py-3 text-center text-xs font-bold text-electric">{localError}</p>}</>;
}

function GuestForm({ initialFullName = '', initialPhone = '', onBack, onCreated, onGuestCard }: { initialFullName?: string; initialPhone?: string; onBack: () => void; onCreated: (participant: Participant) => void; onGuestCard: (participant: Participant, index: number) => void | Promise<void> }) {
  const [fullName, setFullName] = useState(initialFullName);
  const [department, setDepartment] = useState('Khách mời');
  const [phone, setPhone] = useState(initialPhone);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [savingGuest, setSavingGuest] = useState(false);
  const [selectedGuestCard, setSelectedGuestCard] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const choosePhoto = async (file?: File) => {
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setPhotoBlob(compressed);
      setPhotoUrl((current) => { if (current.startsWith('blob:')) URL.revokeObjectURL(current); return URL.createObjectURL(compressed); });
      setMessage('');
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Không thể nén ảnh.';
      console.error(text, error);
      setMessage(text);
    }
  };

  const saveGuestDraft = async (index: number) => {
    if (!fullName.trim() || savingGuest || selectedGuestCard !== null) { if (!fullName.trim()) setMessage('Vui lòng nhập họ và tên khách mời trước khi lật thẻ.'); return; }
    if (!isSupabaseConfigured) { setMessage('Chưa cấu hình Supabase.'); return; }
    setSelectedGuestCard(index); setSavingGuest(true); setMessage('');
    let draftPayload: Record<string, unknown> | null = null;
    try {
      const guestName = fullName.trim();
      if (!guestName) throw new Error('Vui lòng nhập họ và tên khách mời.');
      const normalizedPhone = phone.trim();
      draftPayload = { id: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, full_name: guestName, display_name: guestName, department: department.trim() || 'Khách mời', phone: normalizedPhone || null, is_checked_in: false, is_guest: true, eligible_for_prize: false, lucky_number: null, gift_received: false };
      const inserted = await supabase.from('yep_participants').insert(draftPayload).select('*').single();
      if (inserted.error || !inserted.data) throw inserted.error || new Error('Không thể tạo khách mời.');
      let guest = inserted.data as Participant;
      if (photoBlob) {
        try {
          const filePath = guest.id + '_' + Date.now() + '.jpg';
          const { error: uploadError } = await supabase.storage.from('checkin-photos').upload(filePath, photoBlob, { upsert: true, contentType: 'image/jpeg' });
          if (uploadError) throw uploadError;
          const { data: publicData } = supabase.storage.from('checkin-photos').getPublicUrl(filePath);
          const publicUrl = publicData.publicUrl;
          const { error: photoError } = await supabase.from('yep_participants').update({ checkin_photo_url: publicUrl, avatar_url: publicUrl }).eq('id', guest.id);
          if (photoError) throw photoError;
          guest = { ...guest, checkin_photo_url: publicUrl, avatar_url: publicUrl };
        } catch (photoError) {
          console.warn('Guest photo upload failed; continuing without photo:', photoError);
          setMessage('Ảnh chưa tải được, nhưng bạn vẫn có thể tiếp tục check-in.');
        }
      }
      const draft = { ...guest, is_guest: true, eligible_for_prize: false, is_checked_in: false, gift_received: false };
      await onGuestCard(draft, index);
    } catch (error) {
      const supabaseError = error as { message?: string; details?: string };
      const detail = supabaseError?.message || supabaseError?.details || (error instanceof Error ? error.message : '');
      const text = `Lỗi: Không thể lưu khách mời. (${detail})`;
      console.error('Insert guest error:', error, draftPayload);
      setSelectedGuestCard(null);
      setMessage(text);
    } finally { setSavingGuest(false); }
  };

  return <div className="rounded-2xl border border-electric/25 bg-orange-50/50 p-4"><div className="mb-5 flex items-center justify-between"><div><p className="text-xl font-black text-ink">Khách mời check-in</p><p className="mt-1 text-sm text-black/50">Nhập thông tin và chạm vào một lá bài để nhận số may mắn</p></div><button type="button" onClick={onBack} className="text-xs font-black text-electric hover:underline">← Quay lại</button></div><div className="grid gap-3"><label className="text-xs font-bold text-black/60">Họ và tên *<input value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm font-semibold outline-none focus:border-electric" placeholder="Nhập họ tên khách mời" /></label><label className="text-xs font-bold text-black/60">Đơn vị / Ghi chú<input value={department} onChange={(event) => setDepartment(event.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm font-semibold outline-none focus:border-electric" placeholder="Khách mời" /></label><label className="text-xs font-bold text-black/60">Số điện thoại (tùy chọn)<input value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm font-semibold outline-none focus:border-electric" placeholder="Nhập số điện thoại" /></label><label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-electric/50 bg-white px-4 py-3 text-xs font-black text-electric">{photoUrl ? 'Đổi ảnh' : '📸 Chụp / Tải ảnh check-in'}<input type="file" accept="image/*" capture="user" className="hidden" onChange={(event) => choosePhoto(event.target.files?.[0])} /></label>{photoUrl && <div className="flex items-center justify-center rounded-xl bg-black/5 p-2"><img src={photoUrl} alt="Ảnh check-in khách mời" className="w-auto max-w-full max-h-[420px] h-auto object-contain rounded-xl" /></div>}<div className="mt-4"><div className="mb-3 text-center"><p className="eyebrow">Lật Thẻ Bài May Mắn</p><p className="mt-1 text-xs text-black/55">Chạm vào một lá bài để nhận số may mắn</p></div><div className="lucky-five-grid lucky-desktop-cards">{cardArts.map((art, index) => <button key={art.title} type="button" disabled={savingGuest || selectedGuestCard !== null} onClick={() => void saveGuestDraft(index)} className={'fortune-card ' + (savingGuest && selectedGuestCard !== index ? 'fortune-card-muted' : '')}><span className={'fortune-card-face bg-gradient-to-br ' + art.accent}><span className="fortune-shimmer" /><span className="fortune-icon">{art.icon}</span><span className="fortune-title">{art.title}</span><span className="fortune-brand">XC · 2026</span></span></button>)}</div><LuckyCardCarousel disabled={false} saving={savingGuest} selectedCard={selectedGuestCard} onChoose={(index) => void saveGuestDraft(index)} /><PrizeBanner /></div>{message && <p className="mt-3 break-words rounded-xl bg-red-50 px-3 py-3 text-xs font-semibold text-red-600">Lỗi: {message}</p>}</div></div>;
}
function Avatar({ participant, className }: { participant: Participant; className?: string }) { const [failed, setFailed] = useState(false); const initials = participant.full_name.split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase(); if (!participant.avatar_url || failed) return <span className={`${className || ''} inline-grid place-items-center bg-ink font-black text-electric`}>{initials}</span>; return <img src={participant.avatar_url} onError={() => setFailed(true)} className={`${className || ''} bg-orange-50 object-cover`} alt={participant.full_name} />; }
function CheckinPhoto({ participant, onUpdated }: { participant: Participant; onUpdated: (url: string) => void }) { const [photoUrl, setPhotoUrl] = useState(participant.checkin_photo_url || ''); const [uploading, setUploading] = useState(false); const [message, setMessage] = useState(''); const upload = async (file?: File) => { if (!file) return; setUploading(true); setMessage(''); let previewUrl = ''; try { const compressedBlob = await compressImage(file); previewUrl = URL.createObjectURL(compressedBlob); setPhotoUrl(previewUrl); const filePath = participant.id + '_' + Date.now() + '.jpg'; const { error: uploadError } = await supabase.storage.from('checkin-photos').upload(filePath, compressedBlob, { upsert: true, contentType: 'image/jpeg' }); if (uploadError) throw uploadError; const { data: publicData } = supabase.storage.from('checkin-photos').getPublicUrl(filePath); const publicUrl = publicData.publicUrl; const { error: updateError } = await supabase.from('yep_participants').update({ checkin_photo_url: publicUrl }).eq('id', participant.id); if (updateError) throw updateError; setPhotoUrl(publicUrl); onUpdated(publicUrl); if (previewUrl) URL.revokeObjectURL(previewUrl); } catch (uploadError) { const messageText = uploadError instanceof Error ? uploadError.message : 'Không thể xử lý ảnh.'; console.error(messageText, uploadError); setMessage(messageText); } finally { setUploading(false); } }; return <div className="mt-4 rounded-2xl border border-black/10 bg-[#fafafa] p-4"><p className="text-xs font-black uppercase tracking-wider text-black/55">Ảnh check-in sự kiện</p>{photoUrl && <div className="mt-3 flex items-center justify-center rounded-xl bg-black/5 p-2"><img src={photoUrl} alt="Ảnh check-in" className="w-auto max-w-full max-h-[420px] h-auto object-contain mx-auto rounded-xl" /></div>}<label className="mt-3 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-electric/50 bg-orange-50 px-4 py-3 text-xs font-black text-electric">{uploading ? 'Đang nén và tải ảnh...' : photoUrl ? 'Đổi ảnh' : '📸 Chụp / Tải ảnh check-in'}<input type="file" accept="image/*" capture="user" className="hidden" disabled={uploading} onChange={(event) => upload(event.target.files?.[0])} /></label>{message && <p className="mt-2 break-words text-[11px] font-semibold text-red-500">Lỗi Supabase: {message}</p>}</div>; }
function LuckyCardCarousel({ disabled, saving, selectedCard, onChoose }: { disabled: boolean; saving: boolean; selectedCard: number | null; onChoose: (index: number) => void }) { const [activeIndex, setActiveIndex] = useState(0); const touchStart = useRef<number | null>(null); const move = (direction: number) => setActiveIndex((current) => (current + direction + cardArts.length) % cardArts.length); const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => { touchStart.current = event.touches[0]?.clientX ?? null; }; const onTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => { if (touchStart.current === null) return; const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current; if (Math.abs(delta) > 35) move(delta < 0 ? 1 : -1); touchStart.current = null; }; return <div className="lucky-mobile-carousel" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}><button type="button" className="carousel-arrow carousel-arrow-prev" aria-label="Lá bài trước" onClick={() => move(-1)}>‹</button><div className="lucky-carousel-track">{cardArts.map((art, index) => { const rawPosition = (index - activeIndex + cardArts.length) % cardArts.length; const position = rawPosition > 2 ? rawPosition - cardArts.length : rawPosition; const visible = Math.abs(position) <= 2; return <button key={art.title} type="button" disabled={disabled || saving || selectedCard !== null || !visible || position !== 0} onClick={() => onChoose(index)} data-position={position} className={'fortune-card ' + (saving && selectedCard !== index ? 'fortune-card-muted' : '')} aria-label={'Chọn lá bài ' + art.title}><span className={'fortune-card-face bg-gradient-to-br ' + art.accent}><span className="fortune-shimmer" /><span className="fortune-icon">{art.icon}</span><span className="fortune-title">{art.title}</span><span className="fortune-brand">XC · 2026</span></span></button>; })}</div><button type="button" className="carousel-arrow carousel-arrow-next" aria-label="Lá bài sau" onClick={() => move(1)}>›</button><p className="mt-2 text-center text-[10px] font-bold uppercase tracking-wider text-black/45">Vuốt trái/phải để chọn lá bài</p></div>; }
function GiftConfirmation({ participant, onUpdated }: { participant: Participant; onUpdated: (patch: Partial<Participant>) => void }) { const [received, setReceived] = useState(Boolean(participant.gift_received)); const [receivedAt, setReceivedAt] = useState(participant.gift_received_at || ''); const [saving, setSaving] = useState(false); const confirm = async () => { if (received || saving) return; setSaving(true); const timestamp = new Date().toISOString(); const { error } = await supabase.from('yep_participants').update({ gift_received: true, gift_received_at: timestamp }).eq('id', participant.id); if (error) console.error(error.message); else { setReceived(true); setReceivedAt(timestamp); onUpdated({ gift_received: true, gift_received_at: timestamp }); } setSaving(false); }; return <div className="mt-4 rounded-2xl border border-black/10 bg-[#fafafa] p-4">{received ? <div className="rounded-xl bg-emerald-50 px-3 py-3 text-center text-xs font-black text-emerald-700">✅ Đã nhận quà sự kiện lúc {new Date(receivedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div> : <button onClick={confirm} disabled={saving} className="w-full rounded-xl border-2 border-electric bg-white px-4 py-4 text-left text-sm font-black text-ink transition hover:bg-orange-50 disabled:opacity-60">{saving ? 'Đang lưu xác nhận...' : '☐ Tôi xác nhận đã nhận túi quà tham gia YEP 2026'}</button>}</div>; }
function TicketCard({ participant, onBack }: { participant: Participant; onBack: () => void }) { return <div><button onClick={onBack} className="mb-4 text-xs font-black text-electric hover:underline">← Quay lại màn hình chính</button><div className="ticket-cut overflow-hidden rounded-[1.5rem] bg-ink text-white"><div className="noise border-b border-dashed border-white/20 px-6 pb-6 pt-7 text-center"><div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl bg-electric"><Ticket size={19} /></div><p className="text-[10px] font-black uppercase tracking-[.24em] text-electric">Vé Check-in Điện tử</p><p className="mt-2 text-2xl font-black">Bạn đã check-in thành công!</p></div><div className="bg-white px-6 py-6 text-ink"><div className="flex items-center gap-4"><Avatar participant={participant} className="h-16 w-16 rounded-2xl" /><div><p className="text-lg font-black">{participant.full_name}</p><p className="mt-1 text-xs font-semibold text-black/45">{participant.phone}</p><p className="mt-1 text-xs font-semibold text-black/45">{participant.department || 'Xe Máy Xuân Cầu'}</p></div></div><div className="mt-6 text-center"><p className="text-[10px] font-black uppercase tracking-[.2em] text-black/45">Số may mắn của bạn</p><div className="lucky-orb mt-3"><span>{formatLucky(participant.lucky_number)}</span></div></div></div><div className="bg-white px-6 pb-6"><div className="flex items-center gap-2 text-xs font-bold text-black/45"><Check size={15} className="text-electric" /> Check-in lúc {participant.checked_in_at ? new Date(participant.checked_in_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'vừa xong'}</div>{participant.checkin_photo_url && <div className="mt-4 flex items-center justify-center rounded-xl bg-black/5 p-2"><img src={participant.checkin_photo_url} alt="Ảnh check-in" className="w-auto max-w-full max-h-[420px] h-auto object-contain mx-auto rounded-xl" /></div>}<p className="mt-4 rounded-xl bg-orange-50 px-3 py-3 text-center text-xs font-bold leading-5 text-electric">Chúc bạn một năm mới rực rỡ và nhiều may mắn!</p>{!participant.is_guest && <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-3 text-center text-xs font-black text-emerald-700">✅ Đã nhận túi quà sự kiện</div>}</div></div><PrizeBanner /></div>; }
function PrizeBanner() { const [failed, setFailed] = useState(false); return <div className="mt-4 overflow-hidden rounded-2xl border border-white/20 bg-black/20 shadow-lg backdrop-blur-sm">{failed ? <div className="flex min-h-28 items-center justify-center px-6 text-center text-xs font-semibold text-white/60">Banner may mắn đang được chuẩn bị cho YEP 2026</div> : <img src="/banner-lucky-draw.png" onError={() => setFailed(true)} className="h-auto w-full object-cover" alt="Quà tặng may mắn YEP 2026" />}</div>; }
function MarqueeTicker({ participants }: { participants: Participant[] }) { const items = participants.length ? participants : [{ id: 'empty', full_name: 'Chưa có nhân sự mới', lucky_number: null } as Participant]; return <div className="marquee-wrap relative z-20 my-5 rounded-full border border-white/15 bg-black/50 py-2 backdrop-blur-md"><div className="marquee-track">{[...items, ...items].map((item, index) => <span key={`${item.id}-${index}`} className="mx-6 whitespace-nowrap text-xs text-white/85">🎉 <strong>{item.full_name}</strong>{item.lucky_number ? <> đã check-in & nhận số may mắn <b className="text-electric">{formatLucky(item.lucky_number)}</b></> : <> đang chờ những lượt check-in đầu tiên</>} <i className="mx-2 text-electric">•</i></span>)}</div></div>; }
function CheckedInList({ participants }: { participants: Participant[] }) { return <section className="relative z-10 rounded-3xl border border-white/20 bg-black/35 p-4 text-white shadow-2xl backdrop-blur-md sm:p-6"><div className="mb-4 flex items-center justify-between"><div><h2 className="mt-1 text-xl font-black">Sẵn Sàng Tham Gia Tiệc</h2></div><span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold text-white/60">{participants.length} người</span></div>{participants.length ? <div className="max-h-[560px] overflow-y-auto overflow-x-hidden pr-0 md:overflow-x-auto md:pr-2"><div className="md:hidden"><div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-wider text-white/45"><span>NHÂN VIÊN</span><span>SỐ MAY MẮN</span></div>{participants.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-3 last:border-0"><div className="min-w-0 flex-1"><p className="truncate font-bold text-white">{item.full_name}{item.is_guest && <span className="ml-2 rounded-full bg-amber-200/20 px-2 py-0.5 text-[9px] font-black text-amber-200">Khách mời</span>}</p><p className="mt-0.5 truncate text-xs text-slate-400">{item.department || 'Xuân Cầu'}</p></div><span className="lucky-ball shrink-0">{formatLucky(item.lucky_number)}</span></div>)}</div><div className="hidden md:block"><table className="checkin-list-table w-full text-left text-sm"><thead className="sticky top-0 z-10 border-b border-white/10 bg-slate-900/95 text-[10px] uppercase tracking-wider text-white/45"><tr><th className="px-3 py-3">HỌ TÊN</th><th className="px-3 py-3">BỘ PHẬN</th><th className="px-3 py-3 text-right">SỐ MAY MẮN</th></tr></thead><tbody>{participants.map((item) => <tr key={item.id} className="border-b border-white/5 last:border-0"><td className="px-3 py-3 font-bold">{item.full_name}{item.is_guest && <span className="ml-2 rounded-full bg-amber-200/20 px-2 py-0.5 text-[9px] font-black text-amber-200">Khách mời</span>}</td><td className="px-3 py-3 text-white/60">{item.department || 'Xuân Cầu'}</td><td className="px-3 py-3 text-right"><span className="lucky-ball">{formatLucky(item.lucky_number)}</span></td></tr>)}</tbody></table></div></div> : <p className="py-8 text-center text-sm text-white/50">Chưa có nhân sự nào check-in.</p>}</section>; }
function PhotoStack({ participants }: { participants: Participant[] }) { const photos = participants.filter((item) => item.checkin_photo_url); const [top, setTop] = useState(0); useEffect(() => { if (photos.length < 2) return; const timer = window.setInterval(() => setTop((current) => (current + 1) % photos.length), 5000); return () => window.clearInterval(timer); }, [photos.length]); if (!photos.length) return null; const ordered = photos.map((_, offset) => photos[(top + offset) % photos.length]); return <section className="relative z-10 mt-6 rounded-3xl border border-white/20 bg-black/35 p-5 text-white shadow-2xl backdrop-blur-md"><p className="text-xs font-black uppercase tracking-[.2em] text-electric">Khoảnh khắc YEP</p><h2 className="mt-1 text-xl font-black">Ảnh check-in sự kiện</h2><div className="polaroid-stage grid grid-cols-2 gap-4 overflow-hidden sm:grid-cols-3 lg:grid-cols-6">{ordered.slice(0, 12).map((item, index) => <div key={`${item.id}-${top}`} className={`polaroid polaroid-${index % 4}`}><img src={item.checkin_photo_url || ''} alt={item.full_name} /></div>)}</div></section>; }
