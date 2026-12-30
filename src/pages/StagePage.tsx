import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Download, Flag, History, Play, RotateCcw, Trophy, Upload, X } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Participant } from '../types';

type Prize = { id: string; name: string; display_order?: number | null; race_duration_sec?: number | null };
type RaceValue = { progress: number; x: number; y: number; angle: number };
const TRACK = 'M 90 520 C 210 470 300 555 430 470 S 680 380 760 300 C 850 215 760 135 610 185 S 350 295 405 135 C 440 55 650 70 900 45';
const fallbackPrizes: Prize[] = [
  { id: 'special', name: 'Giải Đặc Biệt 60s', display_order: 1, race_duration_sec: 60 },
  { id: 'second', name: 'Giải Nhì 60s', display_order: 2, race_duration_sec: 60 },
  { id: 'third', name: 'Giải Ba 30s', display_order: 3, race_duration_sec: 30 },
  { id: 'encourage', name: 'Giải Khuyến Khích 25s', display_order: 4, race_duration_sec: 25 },
];
const lucky = (value: number | null) => value == null ? '--' : value.toString().padStart(2, '0');
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase();
const pickRandom = <T,>(values: T[]) => { const bytes = new Uint32Array(1); crypto.getRandomValues(bytes); return values[bytes[0] % values.length]; };

export function StagePage() {
  useEffect(() => {
    const header = document.querySelector('.stage-page header');
    if (!header || header.querySelector('[data-stage-home-logo]')) return;
    const logoLink = document.createElement('a');
    logoLink.href = '/';
    logoLink.dataset.stageHomeLogo = 'true';
    logoLink.setAttribute('aria-label', 'Trang chủ Xuân Cầu YEP');
    logoLink.className = 'mr-auto flex cursor-pointer items-center';
    logoLink.innerHTML = '<img src="/logo.png" alt="Xuân Cầu" class="h-10 w-auto object-contain md:h-11">';
    header.prepend(logoLink);
  }, []);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>(fallbackPrizes);
  const [selectedPrizeId, setSelectedPrizeId] = useState(fallbackPrizes[0].id);
  const [raceValues, setRaceValues] = useState<Record<string, RaceValue>>({});
  const [ranking, setRanking] = useState<Participant[]>([]);
  const [lockedRanking, setLockedRanking] = useState<Participant[] | null>(null);
  const [countdown, setCountdown] = useState<number | 'start' | null>(null);
  const [running, setRunning] = useState(false);
  const [showWinnerPopup, setShowWinnerPopup] = useState(false);
  const [revealRank, setRevealRank] = useState<number | null>(null);
  const [winner, setWinner] = useState<Participant | null>(null);
  const [wonPrize, setWonPrize] = useState<Prize | null>(null);
  const [history, setHistory] = useState<Participant[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const pathRef = useRef<SVGPathElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const winnerCandidate = useRef<Participant | null>(null);
  const finishOrderRef = useRef<Participant[]>([]);
  const phaseMapRef = useRef<Record<string, number>>({});
  const animationRef = useRef<number | null>(null);
  const progressMapRef = useRef<Record<string, number>>({});
  const rankIntervalRef = useRef<number | null>(null);
  const revealTimers = useRef<number[]>([]);

  const loadData = async () => {
    if (!isSupabaseConfigured || offline) return;
    const [{ data: people }, { data: prizeRows }] = await Promise.all([
      supabase.from('yep_participants').select('*').eq('is_checked_in', true).order('checked_in_at', { ascending: true }),
      supabase.from('yep_prizes').select('*').order('display_order', { ascending: true }),
    ]);
    const allPeople = ((people as Participant[] | null) ?? []).filter((person) => person.has_won !== true);
    setParticipants(allPeople);
    setRanking(allPeople);
    if (prizeRows?.length) setPrizes(prizeRows.map((row) => ({ id: String(row.id), name: row.name || row.prize_name || row.title || 'Giải YEP 2026', display_order: row.display_order, race_duration_sec: row.race_duration_sec || row.duration_seconds })) as Prize[]);
    const { data: winners } = await supabase.from('yep_participants').select('*').eq('has_won', true).order('checked_in_at', { ascending: false });
    setHistory((winners as Participant[] | null) ?? []);
  };

  useEffect(() => {
    void loadData();
    if (!isSupabaseConfigured) return;
    const channel = supabase.channel('yep-stage-race-live').on('postgres_changes', { event: '*', schema: 'public', table: 'yep_participants' }, () => { if (!running) void loadData(); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [offline, running]);

  const selectedPrize = useMemo(() => prizes.find((prize) => prize.id === selectedPrizeId) ?? prizes[0], [prizes, selectedPrizeId]);
  useEffect(() => { const path = document.querySelector('path[stroke="url(#track-road)"]') as SVGPathElement | null; if (path) path.id = 'yep-race-track-path'; }, []);
  const pointAt = (progress: number) => { const path = document.getElementById('yep-race-track-path') as SVGPathElement | null; if (!path) return { x: 90, y: 520, angle: 0 }; const totalLen = path.getTotalLength(); const distance = Math.max(0, Math.min(totalLen, progress * totalLen)); const point = path.getPointAtLength(distance); const next = path.getPointAtLength(Math.min(totalLen, distance + 2)); return { x: point.x, y: point.y, angle: Math.atan2(next.y - point.y, next.x - point.x) * 180 / Math.PI }; };
  const seedPositions = (people = participants) => { const values: Record<string, RaceValue> = {}; people.forEach((person, index) => { const point = pointAt(0); const laneOffset = ((index % 9) - 4) * 3; const normalX = -Math.sin(point.angle * Math.PI / 180) * laneOffset; const normalY = Math.cos(point.angle * Math.PI / 180) * laneOffset; values[person.id] = { progress: 0, x: point.x + normalX, y: point.y + normalY + Math.floor(index / 9) * 7, angle: point.angle }; progressMapRef.current[person.id] = 0; }); setRaceValues(values); setRanking(people); };
  useEffect(() => { if (!running && !showWinnerPopup && !lockedRanking) seedPositions(); }, [participants]);

  const beginReveal = (finalOrder: Participant[], prize: Prize, candidate: Participant) => {
    setLockedRanking(finalOrder); setRevealRank(3); setWonPrize(prize); setRunning(false); confetti({ particleCount: 220, spread: 115, origin: { y: .45 }, colors: ['#FF671D', '#F7C948', '#FFFFFF'] });
    revealTimers.current.forEach((timer) => window.clearTimeout(timer));
    revealTimers.current = [window.setTimeout(() => setRevealRank(2), 1000), window.setTimeout(() => setRevealRank(1), 2000), window.setTimeout(() => { confetti({ particleCount: 320, spread: 140, origin: { y: .38 } }); }, 2100), window.setTimeout(() => { setWinner(candidate); setShowWinnerPopup(true); setRevealRank(null); }, 3000)];
  };

  const startRace = async () => {
    if (running || showWinnerPopup || lockedRanking || !participants.length || !selectedPrize) return;
    if (animationRef.current) window.cancelAnimationFrame(animationRef.current);
    if (rankIntervalRef.current) window.clearInterval(rankIntervalRef.current);
    const pathEl = document.getElementById('yep-race-track-path') as SVGPathElement | null;
    const totalLen = pathEl ? pathEl.getTotalLength() : 0;
    console.log('Race started, totalLen =', totalLen);
    if (!pathEl || totalLen <= 0) { setError('Không tìm thấy đường đua SVG. Vui lòng tải lại trang.'); return; }
    setError(''); setShowWinnerPopup(false); setRevealRank(null); setWinner(null); setWonPrize(null); setLockedRanking(null); setRunning(true); setCountdown(3); seedPositions();
    await new Promise<void>((resolve) => { let value = 3; const timer = window.setInterval(() => { value -= 1; if (value > 0) setCountdown(value); else { window.clearInterval(timer); setCountdown('start'); window.setTimeout(() => { setCountdown(null); resolve(); }, 650); } }, 800); });
    const candidate = pickRandom(participants); winnerCandidate.current = candidate; finishOrderRef.current = [candidate, ...participants.filter((person) => person.id !== candidate.id).sort(() => Math.random() - 0.5)]; const phaseBytes = new Uint32Array(participants.length); crypto.getRandomValues(phaseBytes); phaseMapRef.current = Object.fromEntries(participants.map((person, index) => [person.id, (phaseBytes[index] / 0xffffffff) * Math.PI * 2]));
    const totalDurationMs = Math.max(8, Number(selectedPrize.race_duration_sec) || 60) * 1000; const startTime = performance.now(); let lastRankUpdate = 0;
    rankIntervalRef.current = window.setInterval(() => { if (lockedRanking) return; setRanking([...participants].sort((a, b) => (progressMapRef.current[b.id] ?? 0) - (progressMapRef.current[a.id] ?? 0))); }, 170);
    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / totalDurationMs, 1); const values: Record<string, RaceValue> = {};
      participants.forEach((person, index) => {
        const phase = phaseMapRef.current[person.id] ?? index * 1.37; const wave = Math.sin(now / 430 + phase) * .042 + Math.cos(now / 710 + phase) * .014; const tightOffset = Math.max(-.06, Math.min(.06, wave));
        let personal: number;
        if (progress < .9) {
          // Tight pack: everyone follows the same base=t axis; no winner bonus is allowed here.
          personal = Math.max(0, Math.min(.9, progress + tightOffset));
        } else if (progress < .93) {
          // The whole pack enters the final straight together.
          personal = .9 + ((progress - .9) / .03) * .03 + tightOffset * .18;
        } else {
          // Photo finish: only the final 7% reveals the fixed result order.
          const finishRank = Math.max(0, finishOrderRef.current.findIndex((racer) => racer.id === person.id));
          const target = finishRank === 0 ? 1 : finishRank === 1 ? .986 : finishRank === 2 ? .975 : Math.max(.9, .962 - (finishRank - 3) * .006);
          const finishProgress = (progress - .93) / .07;
          personal = .93 + (target - .93) * finishProgress;
        }
        personal = Math.max(0, Math.min(1, personal)); progressMapRef.current[person.id] = personal; const dist = Math.max(0, Math.min(totalLen, personal * totalLen)); const pt = pathEl.getPointAtLength(dist); const nextPt = pathEl.getPointAtLength(Math.min(totalLen, dist + 2)); const angle = Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x) * 180 / Math.PI; values[person.id] = { progress: personal, x: pt.x + Math.sin(now / 320 + phase) * 3, y: pt.y + Math.cos(now / 280 + phase) * 2, angle };
      });
      setRaceValues(values);
      if (progress < 1) animationRef.current = window.requestAnimationFrame(animate);
      else { if (rankIntervalRef.current) window.clearInterval(rankIntervalRef.current); const finalOrder = [...participants].sort((a, b) => (progressMapRef.current[b.id] ?? 0) - (progressMapRef.current[a.id] ?? 0)); const candidateIndex = finalOrder.findIndex((person) => person.id === candidate.id); if (candidateIndex > 0) { finalOrder.splice(candidateIndex, 1); finalOrder.unshift(candidate); } const finish = pointAt(1); setRaceValues((current) => ({ ...current, [candidate.id]: { progress: 1, x: finish.x, y: finish.y, angle: finish.angle } })); progressMapRef.current[candidate.id] = 1; beginReveal(finalOrder, selectedPrize, candidate); }
    };
    animationRef.current = window.requestAnimationFrame(animate);
  };

  const confirmWinner = async () => {
    if (!winner || !wonPrize) return;
    if (!offline && isSupabaseConfigured) { const { error: dbError } = await supabase.from('yep_participants').update({ has_won: true, won_prize: wonPrize.name }).eq('id', winner.id); if (dbError) { setError(dbError.message); return; } }
    setHistory((current) => [winner, ...current]); const next = participants.filter((person) => person.id !== winner.id); setParticipants(next); setRanking(next); setWinner(null); setWonPrize(null); setShowWinnerPopup(false); setLockedRanking(null); winnerCandidate.current = null; seedPositions(next);
  };
  const reroll = () => { revealTimers.current.forEach((timer) => window.clearTimeout(timer)); setRevealRank(null); setWinner(null); setWonPrize(null); setShowWinnerPopup(false); setLockedRanking(null); winnerCandidate.current = null; seedPositions(); };
  const exportJson = () => { const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), participants, prizes }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'yep-2026-stage-offline.json'; link.click(); URL.revokeObjectURL(url); };
  const importJson = (file?: File) => { if (!file) return; const reader = new FileReader(); reader.onload = () => { try { const data = JSON.parse(String(reader.result)) as { participants?: Participant[]; prizes?: Prize[] }; if (!Array.isArray(data.participants)) throw new Error('JSON không có danh sách nhân sự hợp lệ'); setOffline(true); const people = data.participants.filter((person) => person.is_checked_in && person.has_won !== true); setParticipants(people); setRanking(people); if (data.prizes?.length) setPrizes(data.prizes); setError('Đã chuyển sang chế độ Offline JSON.'); } catch (parseError) { setError(parseError instanceof Error ? parseError.message : 'Không thể đọc file JSON.'); } }; reader.readAsText(file); };
  useEffect(() => () => { if (animationRef.current) window.cancelAnimationFrame(animationRef.current); if (rankIntervalRef.current) window.clearInterval(rankIntervalRef.current); revealTimers.current.forEach((timer) => window.clearTimeout(timer)); }, []);
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.code === 'Space') { event.preventDefault(); if (!running && !showWinnerPopup && !lockedRanking) void startRace(); } if (event.key === 'Enter' && showWinnerPopup) void confirmWinner(); if (event.key.toLowerCase() === 'r' && (showWinnerPopup || lockedRanking)) reroll(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); });

  const displayedRanking = lockedRanking ?? ranking;
  return <main className="stage-page min-h-screen overflow-hidden bg-cover bg-center text-white" style={{ backgroundImage: "url('/bg-yep.png')" }}><div className="stage-overlay" /><div className="relative z-10 mx-auto flex min-h-screen max-w-[1900px] flex-col p-4 md:p-6"><header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.3em] text-electric">Xe Máy Xuân Cầu · Year End Party 2026</p><h1 className="mt-1 text-2xl font-black uppercase tracking-tight md:text-4xl">GIẢI ĐUA XE TỐC ĐỘ <span className="text-electric">YEP 2026</span></h1></div><div className="flex flex-wrap items-center justify-end gap-2"><span className="rounded-full border border-white/20 bg-black/50 px-3 py-2 text-[10px] font-bold uppercase">{offline ? 'Offline JSON' : 'Realtime'} · {participants.length} xe</span><button onClick={exportJson} className="stage-tool"><Download size={13} /> Tải JSON Offline</button><button onClick={() => fileRef.current?.click()} className="stage-tool"><Upload size={13} /> Nạp JSON Offline</button><input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => importJson(event.target.files?.[0])} /></div></header><section className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/50 p-3 backdrop-blur-md"><div className="flex items-center gap-3"><label className="text-xs font-bold text-white/60">GIẢI ĐUA</label><select value={selectedPrizeId} onChange={(event) => setSelectedPrizeId(event.target.value)} disabled={running || Boolean(lockedRanking)} className="rounded-xl border border-electric/50 bg-black/70 px-4 py-2 text-sm font-black text-white outline-none">{prizes.map((prize) => <option key={prize.id} value={prize.id}>{prize.name}</option>)}</select><span className="hidden text-xs text-white/50 md:inline">Space bắt đầu · Enter trao giải · R quay lại</span></div><button onClick={() => void startRace()} disabled={running || Boolean(lockedRanking) || !participants.length} className="flex items-center gap-2 rounded-xl bg-electric px-6 py-3 text-sm font-black uppercase shadow-lg shadow-orange-500/30 transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-40"><Play size={16} fill="currentColor" /> BẮT ĐẦU ĐUA</button></section><div className="stage-columns mt-3 min-h-0 flex-1"><section className="stage-race-panel relative overflow-hidden rounded-[1.7rem] border border-white/15 bg-black/35 shadow-2xl backdrop-blur-sm"><svg className="racing-track-svg" viewBox="0 0 1000 600" aria-label="Đường đua xe YEP 2026"><defs><linearGradient id="race-sky" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#152437" /><stop offset="1" stopColor="#160e0c" /></linearGradient><linearGradient id="track-road" x1="0" x2="1"><stop stopColor="#343840" /><stop offset=".5" stopColor="#14171d" /><stop offset="1" stopColor="#3b3e45" /></linearGradient><filter id="neon"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs><rect width="1000" height="600" fill="url(#race-sky)" /><path d="M0 370 L150 185 280 360 430 140 600 350 770 170 1000 350V600H0Z" fill="#182329" /><path d="M0 470 L210 275 400 450 620 210 820 430 1000 270V600H0Z" fill="#27231f" /><path d={TRACK} fill="none" stroke="#050609" strokeWidth="62" strokeLinecap="round" /><path d={TRACK} fill="none" stroke="url(#track-road)" strokeWidth="54" strokeLinecap="round" /><path d={TRACK} fill="none" stroke="#e7e8ea" strokeWidth="3" strokeDasharray="18 15" strokeLinecap="round" opacity=".9" /><path d="M92 487 l0 66 M102 490 l0 66 M112 493 l0 66 M122 496 l0 66" stroke="#ff671d" strokeWidth="7" /><path d="M858 18 l82 0 M858 28 l82 0 M858 38 l82 0 M858 48 l82 0" stroke="#ff671d" strokeWidth="4" filter="url(#neon)" /><path d="M445 482 l25 -12 -7 19 24 -8 -35 32 7 -19 -24 8Z M700 284 l25 -12 -7 19 24 -8 -35 32 7 -19 -24 8Z" fill="#ff671d" filter="url(#neon)" /><g className="track-side-decor"><path d="M610 473 Q650 438 690 473" fill="none" stroke="#f7c948" strokeWidth="3" /><path d="M610 473 L690 473" stroke="#9d5628" strokeWidth="14" /><path d="M620 455 L626 473 M638 448 L644 473 M656 448 L662 473 M674 455 L680 473" stroke="#f1a04d" strokeWidth="5" /><circle cx="750" cy="295" r="20" fill="#5c4b45" /><circle cx="780" cy="300" r="13" fill="#3d302d" /><path d="M245 222 Q260 195 275 222 M253 205 L253 180 M275 205 L275 176" fill="none" stroke="#5bb6cb" strokeWidth="7" /><path d="M245 180 Q260 170 275 180" fill="none" stroke="#dff8ff" strokeWidth="6" /><path d="M870 42V8 M870 9 l35 9 -35 9Z" stroke="#f7c948" strokeWidth="3" fill="#ff671d" filter="url(#neon)" /></g><text x="74" y="575" fill="#f7c948" fontSize="14" fontWeight="900">XUẤT PHÁT</text><text x="875" y="31" fill="#f7c948" fontSize="13" fontWeight="900">ĐÍCH</text></svg>{participants.map((person) => <Racer key={person.id} participant={person} value={raceValues[person.id]} running={running} highlight={showWinnerPopup && winner?.id === person.id} />)}{countdown !== null && <div className="stage-countdown">{countdown === 'start' ? 'BẮT ĐẦU!' : countdown}</div>}{!participants.length && <EmptyRace />}{revealRank && <SpotlightReveal rank={revealRank} person={displayedRanking[revealRank - 1]} />}</section><aside className="stage-ranking-panel rounded-[1.7rem] border border-white/15 bg-black/55 p-4 shadow-2xl backdrop-blur-md"><div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[.22em] text-electric">LIVE RANKING</p><h2 className="mt-1 text-xl font-black">🏆 TOP 10 DẪN ĐẦU</h2></div><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-white/60">{lockedRanking ? 'CHUNG CUỘC' : 'LIVE'}</span></div><div className="mt-4 space-y-2">{displayedRanking.slice(0, 10).map((person, index) => <RankRow key={person.id} person={person} rank={index + 1} />)}</div>{!displayedRanking.length && <p className="py-10 text-center text-sm text-white/45">Chưa có xe tham gia.</p>}</aside></div><div className="mt-3 flex items-end justify-between gap-4"><div>{error && <p className="rounded-xl bg-red-950/80 px-4 py-2 text-xs font-bold text-red-200">{error}</p>}</div><button onClick={() => setShowHistory((value) => !value)} className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-4 py-2 text-xs font-bold"><History size={15} /> Lịch sử trúng giải</button></div>{showHistory && <HistoryPanel history={history} />}{showWinnerPopup && winner && wonPrize && <WinnerModal winner={winner} prize={wonPrize} onConfirm={() => void confirmWinner()} onReroll={reroll} />}</div></main>;
}

function Racer({ participant, value, running, highlight }: { participant: Participant; value?: RaceValue; running: boolean; highlight: boolean }) { const [failed, setFailed] = useState(false); const point = value ?? { x: 90, y: 520, angle: 0 }; const icon = running ? (participant.id.charCodeAt(0) % 13 === 0 ? '⚡' : participant.id.charCodeAt(0) % 17 === 0 ? '💧' : '') : ''; return <div className={`racer ${highlight ? 'racer-winner' : ''}`} style={{ left: `${point.x / 10}%`, top: `${point.y / 6}%`, transform: `translate(-50%, -50%) rotate(${point.angle}deg)` }}><div className="racer-wind" /><div className="racer-fun-icon">{icon}</div><div className="racer-avatar">{participant.avatar_url && !failed ? <img src={participant.avatar_url} onError={() => setFailed(true)} alt="" /> : <span>{initials(participant.full_name)}</span>}</div><span className="racer-ball">{lucky(participant.lucky_number)}</span></div>; }
function RankRow({ person, rank }: { person: Participant; rank: number }) { const [failed, setFailed] = useState(false); return <div className={`rank-row rank-${rank}`}><span className="rank-number">#{rank}</span><span className="rank-avatar">{person.avatar_url && !failed ? <img src={person.avatar_url} onError={() => setFailed(true)} alt="" /> : initials(person.full_name)}</span><span className="rank-ball">{lucky(person.lucky_number)}</span></div>; }
function SpotlightReveal({ rank, person }: { rank: number; person?: Participant }) { if (!person) return null; return <div className="spotlight-reveal"><p>HẠNG {rank}</p><div>{lucky(person.lucky_number)}</div></div>; }
function EmptyRace() { return <div className="absolute inset-0 z-20 grid place-items-center text-center"><div><Trophy className="mx-auto mb-3 text-electric" size={52} /><p className="text-xl font-black">Chưa có xe hợp lệ</p><p className="mt-2 text-sm text-white/55">Hãy hoàn tất check-in hoặc nạp JSON Offline.</p></div></div>; }
function WinnerModal({ winner, prize, onConfirm, onReroll }: { winner: Participant; prize: Prize; onConfirm: () => void; onReroll: () => void }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-md"><div className="winner-modal relative w-full max-w-xl rounded-[2rem] border-2 border-electric bg-[#17110e] p-6 text-center shadow-2xl md:p-10"><button onClick={onReroll} className="absolute right-4 top-4 text-white/50 hover:text-white"><X size={20} /></button><p className="text-xs font-black uppercase tracking-[.3em] text-electric">🏆 Vinh danh người chiến thắng</p><div className="mx-auto mt-5 grid h-36 w-36 place-items-center overflow-hidden rounded-full border-4 border-[#F7C948] bg-black text-4xl font-black text-electric shadow-xl md:h-44 md:w-44">{winner.avatar_url ? <img src={winner.avatar_url} alt={winner.full_name} className="h-full w-full object-cover" /> : initials(winner.full_name)}</div><p className="mt-5 text-sm font-black uppercase tracking-widest text-[#F7C948]">{prize.name}</p><h2 className="mt-2 text-3xl font-black md:text-5xl">{winner.full_name}</h2><p className="mt-2 text-white/60">{winner.department || 'Xe Máy Xuân Cầu'}</p><div className="lucky-orb mx-auto mt-5"><span>{lucky(winner.lucky_number)}</span></div><div className="mt-7 flex flex-wrap justify-center gap-3"><button onClick={onConfirm} className="rounded-xl bg-electric px-5 py-3 text-sm font-black text-white shadow-lg">Xác nhận trao giải <span className="text-white/60">(Enter)</span></button><button onClick={onReroll} className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-black"><RotateCcw size={15} /> Vắng mặt - Quay lại <span className="text-white/50">(R)</span></button></div></div></div>; }
function HistoryPanel({ history }: { history: Participant[] }) { return <aside className="mt-3 rounded-2xl border border-white/15 bg-black/55 p-4"><p className="mb-3 text-xs font-black uppercase tracking-[.2em] text-electric">Lịch sử trúng giải</p>{history.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{history.map((person) => <div key={person.id} className="flex items-center gap-2 rounded-xl bg-white/10 p-2 text-xs"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-electric font-black">{person.full_name.slice(0, 1)}</span><span><b className="block">{person.full_name}</b><small className="text-white/50">{person.won_prize || 'Đã trao giải'}</small></span></div>)}</div> : <p className="text-sm text-white/50">Chưa có lượt trao giải.</p>}</aside>; }
