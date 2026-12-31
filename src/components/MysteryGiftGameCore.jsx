import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const CACHE_KEY = 'yep_2026_minigame_prizes_v1';
const OPENING_MS = 2000;
const REVEAL_GAP_MS = 950;
const HINT_BEFORE_REVEAL_MS = 350;

const fallbackMessages = [
  'Chúc bạn một năm mới rực rỡ, nhiều niềm vui!',
  'Mở lộc đầu năm, mở ra thật nhiều cơ hội!',
  'Bứt phá mọi giới hạn, chạm tới thành công!',
  'May mắn đồng hành, hạnh phúc ngập tràn!',
  'Năm mới tăng tốc, vạn sự hanh thông!',
  'Mỗi ngày một niềm vui, mỗi bước một thành công!',
  'Chúc bạn luôn tỏa sáng theo cách riêng của mình!',
  'Lộc xuân gõ cửa, tài lộc vào nhà!',
  'Một năm mới thật chill, thật vui và thật thắng!',
  'Chúc bạn nhiều năng lượng để chinh phục mọi mục tiêu!',
  'Niềm vui nhân đôi, may mắn nhân ba!',
  'Chọn đúng vận may, chạm ngay thành công!',
  'Mở hộp bất ngờ, mở lối tương lai!',
  'Chúc bạn vạn sự như ý, triệu điều bất ngờ!',
  'Năm 2027: cùng nhau bứt phá, cùng nhau rực rỡ!',
  'Tài lộc đầy tay, nụ cười đầy môi!',
  'Hành trình mới, khởi đầu mới, thành công mới!',
  'Bạn xứng đáng với những điều tuyệt vời nhất!',
  'Phú quý gõ cửa, hạnh phúc ở bên!',
  'Thịnh vượng dài lâu, may mắn bền lâu!',
  'Món quà nhỏ, niềm vui thật to!',
];

const fallbackPrizes = [
  { id: 'fallback-1', name: 'Thông điệp may mắn', displayName: 'Thông điệp may mắn', winRate: 32, messages: fallbackMessages },
  { id: 'fallback-2', name: 'Voucher dịch vụ', displayName: 'Voucher dịch vụ Xuân Cầu', winRate: 22, messages: [] },
  { id: 'fallback-3', name: 'Quà tặng gia dụng', displayName: 'Quà tặng gia dụng', winRate: 16, messages: [] },
  { id: 'fallback-4', name: 'Thông điệp bứt phá', displayName: 'Thông điệp bứt phá', winRate: 14, messages: fallbackMessages },
  { id: 'fallback-5', name: 'Lộc xuân', displayName: 'Lộc xuân đặc biệt', winRate: 10, messages: [] },
  { id: 'fallback-6', name: 'Thông điệp hạnh phúc', displayName: 'Thông điệp hạnh phúc', winRate: 6, messages: fallbackMessages },
];

function parseMessages(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
  } catch { /* Plain text is the normal Sheet format. */ }
  return String(value).split(/\r?\n|\s*\|\s*/).map((item) => item.trim()).filter(Boolean);
}

function mapPrize(row, index) {
  return {
    id: row.id ?? `prize-${index}`,
    name: row.name ?? row.prize_name ?? row.title ?? `Phần quà ${index + 1}`,
    displayName: row.display_name ?? row.displayName ?? row.name ?? row.prize_name ?? 'Phần quà bí ẩn',
    winRate: Math.max(0, Number(row.win_rate ?? row.winRate ?? 0) || 0),
    ctaLabel: row.cta_label ?? row.ctaLabel ?? '',
    ctaUrl: row.cta_url ?? row.ctaUrl ?? '',
    messages: parseMessages(row.messages ?? row.message ?? row.column_g ?? row.g ?? ''),
  };
}

function readCachedPrizes() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY) || 'null');
    return Array.isArray(cached) && cached.length ? cached : null;
  } catch {
    return null;
  }
}

function pickWeighted(prizes) {
  const total = prizes.reduce((sum, prize) => sum + Math.max(0, prize.winRate), 0);
  if (!total) return prizes[Math.floor(Math.random() * prizes.length)];
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  let cursor = (random[0] / 0xffffffff) * total;
  for (const prize of prizes) {
    cursor -= Math.max(0, prize.winRate);
    if (cursor <= 0) return prize;
  }
  return prizes[prizes.length - 1];
}

function GiftBoxVisual() {
  const [imageFailed, setImageFailed] = useState(false);
  if (imageFailed) {
    return <span className="mystery-gift-fallback" aria-hidden="true"><span className="mystery-gift-lid" /><span className="mystery-gift-ribbon" /><span className="mystery-gift-body" /></span>;
  }
  return <img src="/gift-box-white.png" alt="Hộp quà bí ẩn" className="mystery-gift-image" onError={() => setImageFailed(true)} />;
}

function SnowScene() {
  return <div className="mystery-snow-scene" aria-hidden="true">
    <span className="mystery-hill mystery-hill-back" />
    <span className="mystery-hill mystery-hill-front" />
    <span className="mystery-tree mystery-tree-one" />
    <span className="mystery-tree mystery-tree-two" />
    <span className="mystery-snowman" />
    <span className="mystery-reindeer">🦌</span>
    <span className="mystery-santa">🎅</span>
    {Array.from({ length: 18 }, (_, index) => <span className="mystery-snowflake" key={index} style={{ '--snow-x': `${(index * 19) % 100}%`, '--snow-delay': `${(index % 7) * -0.7}s`, '--snow-size': `${3 + (index % 3)}px` }} />)}
  </div>;
}

export default function MysteryGiftGameCore() {
  const cached = useMemo(() => readCachedPrizes(), []);
  const [prizes, setPrizes] = useState(cached || fallbackPrizes);
  const [loading, setLoading] = useState(!cached);
  const [loadError, setLoadError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [revealed, setRevealed] = useState(() => new Set());
  const [hinted, setHinted] = useState(() => new Set());
  const [result, setResult] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const timersRef = useRef(new Set());
  const displayPrizes = useMemo(() => {
    const unique = [...prizes];
    for (const fallback of fallbackPrizes) {
      if (unique.length >= 6) break;
      if (!unique.some((prize) => prize.id === fallback.id)) unique.push(fallback);
    }
    return unique.slice(0, 6);
  }, [prizes]);

  const later = useCallback((callback, delay) => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      callback();
    }, delay);
    timersRef.current.add(timer);
    return timer;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  const fetchPrizes = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase.from('yep_minigame_prizes').select('*');
      if (error) throw error;
      const fresh = (data || []).filter((row) => row.is_enabled === true).map(mapPrize);
      if (fresh.length) {
        setPrizes(fresh);
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      }
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Không thể tải danh sách quà.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPrizes();
    return clearTimers;
  }, [clearTimers, fetchPrizes]);

  const closePopup = useCallback(() => {
    setShowPopup(false);
    if (phase !== 'revealed') return;
    const remaining = displayPrizes.map((_, index) => index).filter((index) => index !== selectedIndex && !revealed.has(index));
    remaining.forEach((index, order) => {
      const startAt = order * REVEAL_GAP_MS;
      later(() => setHinted((current) => new Set(current).add(index)), startAt);
      later(() => {
        setRevealed((current) => new Set(current).add(index));
        setHinted((current) => { const next = new Set(current); next.delete(index); return next; });
      }, startAt + HINT_BEFORE_REVEAL_MS);
    });
  }, [displayPrizes, later, phase, revealed, selectedIndex]);

  useEffect(() => {
    if (!showPopup) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') closePopup(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePopup, showPopup]);

  const openBox = (index) => {
    if (phase !== 'idle' || revealed.has(index) || !prizes.length) return;
    clearTimers();
    setSelectedIndex(index);
    setPhase('opening');
    setResult(null);
    later(() => {
      const prize = pickWeighted(prizes);
      const messages = prize.name.toLowerCase().includes('thông điệp') ? (prize.messages.length ? prize.messages : fallbackMessages) : prize.messages;
      const message = messages.length ? messages[Math.floor(Math.random() * messages.length)] : '';
      setResult({ ...prize, message });
      setRevealed((current) => new Set(current).add(index));
      setPhase('revealed');
      later(() => setShowPopup(true), 280);
    }, OPENING_MS);
  };

  const replay = () => {
    clearTimers();
    setSelectedIndex(null);
    setPhase('idle');
    setRevealed(new Set());
    setHinted(new Set());
    setResult(null);
    setShowPopup(false);
  };

  return <main className="mystery-page">
    <SnowScene />
    <div className="mystery-content">
      <header className="mystery-header">
        <a href="/" className="mystery-logo-link"><img src="/logo.png" alt="Xuân Cầu" /></a>
        <a href="/" className="mystery-home-link">← Trang chủ</a>
      </header>
      <section className="mystery-hero">
        <p className="mystery-kicker">YEAR END PARTY 2026</p>
        <h1><span>TÂN TRANG XẾ SANG</span><span>RỘN RÀNG ĐÓN LỘC</span></h1>
        <span className="mystery-sparkle mystery-sparkle-one">✦</span><span className="mystery-sparkle mystery-sparkle-two">✧</span>
      </section>
      <section className="mystery-layout">
        <aside className="mystery-offer-card">
          <p className="mystery-offer-label">ƯU ĐÃI ĐẶC BIỆT</p>
          <strong>VOUCHER<br /><em>LÊN ĐẾN 5TR</em></strong>
          <div className="mystery-voucher-art">🎁 <span>5TR</span></div>
          <div className="mystery-countdown"><span>Hạn sử dụng</span><b>31.01.2027</b></div>
          <p className="mystery-note">Áp dụng cho hóa đơn dịch vụ từ <b>200K</b></p>
        </aside>
        <section className="mystery-game-card">
          <div className="mystery-game-heading"><div><p className="mystery-card-label">MỞ HỘP QUÀ BÍ ẨN</p><h2>Chọn một hộp quà may mắn</h2></div><button type="button" onClick={replay} className="mystery-replay-button">↻ Chơi lại</button></div>
          {loadError && <p className="mystery-load-note">Đang dùng dữ liệu dự phòng: {loadError}</p>}
          <div className={`mystery-gift-grid ${phase !== 'idle' ? 'is-busy' : ''}`}>
            {displayPrizes.map((prize, index) => {
              const isOpen = revealed.has(index);
              const isSelected = selectedIndex === index;
              return <button key={prize.id} type="button" disabled={phase !== 'idle' || isOpen} onClick={() => openBox(index)} className={`mystery-gift-card ${isOpen ? 'is-revealed' : ''} ${isSelected ? 'is-selected' : ''} ${hinted.has(index) ? 'is-hinted' : ''}`} aria-label="Mở hộp quà bí ẩn">
                <span className="mystery-gift-inner">
                  <span className="mystery-gift-front"><GiftBoxVisual /></span>
                  <span className="mystery-gift-back"><b>{prize.displayName}</b>{prize.message && <small>{prize.message}</small>}</span>
                </span>
              </button>;
            })}
          </div>
          <p className="mystery-status">{phase === 'opening' ? 'Đang mở hộp quà may mắn...' : loading ? 'Đang chuẩn bị những món quà bất ngờ...' : 'Chạm vào một hộp quà để bắt đầu'}</p>
        </section>
      </section>
    </div>
    {showPopup && result && <div className="mystery-modal" role="dialog" aria-modal="true" onClick={closePopup}><div className="mystery-modal-card" onClick={(event) => event.stopPropagation()}><button type="button" className="mystery-modal-close" onClick={closePopup} aria-label="Đóng">×</button><p className="mystery-modal-kicker">✦ CHÚC MỪNG ✦</p><div className="mystery-modal-gift"><GiftBoxVisual /></div><h2>{result.displayName}</h2>{result.message && <p className="mystery-full-message">{result.message}</p>}<p className="mystery-modal-subtitle">Bạn đã mở được một món quà thật đặc biệt!</p>{result.ctaLabel && result.ctaUrl && <a className="mystery-cta" href={result.ctaUrl} target="_blank" rel="noreferrer">{result.ctaLabel}</a>}<button type="button" onClick={closePopup} className="mystery-show-all">Xem tất cả hộp quà</button></div></div>}
  </main>;
}
