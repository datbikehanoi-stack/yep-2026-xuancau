import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const CACHE_KEY = 'yep_minigame_prizes_v3';
const OPENING_MS = 2000;
const REVEAL_GAP_MS = 950;
const HINT_BEFORE_REVEAL_MS = 350;
const CARD_COUNT = 8;
const luckyCardLabels = ['TÀI LỘC', 'PHÚ QUÝ', 'THỊNH VƯỢNG', 'BỨT PHÁ', 'MAY MẮN', 'VIÊN MÃN', 'AN KHANG', 'VẠN SỰ'];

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
  { id: 'fallback-1', name: 'Thông điệp', displayName: 'Thông điệp', description: '', imageUrl: '', winRate: 16.67, messages: fallbackMessages },
  { id: 'fallback-2', name: 'Khăn giấy C&S', displayName: 'Khăn giấy C&S', description: '', imageUrl: '', winRate: 16.67, messages: [] },
  { id: 'fallback-3', name: 'Thông điệp', displayName: 'Thông điệp', description: '', imageUrl: '', winRate: 16.67, messages: fallbackMessages },
  { id: 'fallback-4', name: 'Quantum S1', displayName: 'Quantum S1', description: '', imageUrl: '', winRate: 16.67, messages: [] },
  { id: 'fallback-5', name: 'iPhone 18 Pro', displayName: 'iPhone 18 Pro', description: '', imageUrl: '', winRate: 16.66, messages: [] },
  { id: 'fallback-6', name: 'iPhone Duo', displayName: 'iPhone Duo', description: '', imageUrl: '', winRate: 16.66, messages: [] },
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
    description: row.description ?? '',
    image_url: row.image_url ?? row.imageUrl ?? '',
    imageUrl: row.image_url ?? row.imageUrl ?? '',
    isEnabled: row.is_enabled === true,
    winRate: Math.max(0, Number(row.win_rate ?? row.winRate ?? 0) || 0),
    ctaLabel: row.cta_label ?? row.ctaLabel ?? '',
    ctaUrl: row.cta_url ?? row.ctaUrl ?? '',
    messages: parseMessages(row.messages ?? row.message ?? row.column_g ?? row.g ?? ''),
  };
}

function isMessagePrize(prize) {
  const raw = String(prize?.name || prize?.displayName || '').trim().toLowerCase();
  const normalized = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return raw.includes('thông điệp') || normalized.includes('thong diep');
}

function isMajorPrize(prize) {
  const name = String(prize?.name || prize?.displayName || '').toLowerCase();
  return name.includes('iphone') || name.includes('500.000') || name.includes('500000');
}

function readCachedPrizes() {
  try {
    window.localStorage.removeItem('yep_2026_minigame_prizes_v1');
    window.localStorage.removeItem('yep_minigame_prizes_cache_v2');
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

function shuffle(values) {
  const result = [...values];
  const random = new Uint32Array(1);
  for (let index = result.length - 1; index > 0; index -= 1) {
    crypto.getRandomValues(random);
    const swapIndex = random[0] % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function withBoxMessage(prize) {
  const isMessage = isMessagePrize(prize);
  const messages = isMessage ? ((Array.isArray(prize?.messages) && prize.messages.length) ? prize.messages : fallbackMessages) : [];
  const displayMessage = messages.length ? messages[Math.floor(Math.random() * messages.length)] : '';
  return { ...prize, displayMessage, message: displayMessage };
}

function completeEightPrizes(values) {
  const result = [...values].slice(0, CARD_COUNT);
  const counts = result.reduce((map, prize) => map.set(prize.displayName, (map.get(prize.displayName) || 0) + 1), new Map());
  for (const fallback of fallbackPrizes) {
    if (result.length >= CARD_COUNT) break;
    const currentCount = counts.get(fallback.displayName) || 0;
    const fallbackCount = fallbackPrizes.filter((prize) => prize.displayName === fallback.displayName).length;
    if (currentCount < fallbackCount) {
      result.push(fallback);
      counts.set(fallback.displayName, currentCount + 1);
    }
  }
  const messagePrize = fallbackPrizes.find((prize) => isMessagePrize(prize));
  while (result.length < CARD_COUNT) {
    result.push({ ...messagePrize, id: `decorative-message-${result.length}`, isEnabled: false, winRate: 0 });
  }
  return result.slice(0, CARD_COUNT);
}


function PrizeRevealVisual({ prize, large = false, message = '' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = prize?.image_url || prize?.imageUrl || '';
  const isMessage = isMessagePrize(prize || {});
  if (isMessage) {
    return <span className={`mystery-prize-frame mystery-message-visual ${large ? 'is-large' : ''}`}>
      <span className="mystery-message-card-icon" aria-hidden="true">
        <svg viewBox="0 0 64 64" role="presentation">
          <rect x="10" y="15" width="44" height="34" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M12 20 32 36 52 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m46 9 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="currentColor" />
        </svg>
      </span>
      {(message || prize?.displayMessage || prize?.message) && <small className="mystery-message-in-frame">{message || prize.displayMessage || prize.message}</small>}
    </span>;
  }
  if (imageUrl && !imageFailed) {
    return <span className={`mystery-prize-frame ${large ? 'is-large' : ''}`}>
      <img src={imageUrl} alt={prize.name} className="mystery-prize-image" loading="lazy" onError={() => setImageFailed(true)} />
    </span>;
  }
  return <span className={`mystery-prize-frame ${large ? 'is-large' : ''}`}><span className={`mystery-reveal-fallback-icon ${large ? 'is-large' : ''}`} aria-hidden="true">🎁</span></span>;
}

function GalaScene() {
  return <div className="mystery-gala-scene" aria-hidden="true">
    {Array.from({ length: 12 }, (_, index) => <span className="mystery-bokeh" key={`bokeh-${index}`} style={{ '--bokeh-x': `${(index * 29 + 7) % 100}%`, '--bokeh-y': `${(index * 17 + 4) % 72}%`, '--bokeh-size': `${34 + (index % 4) * 18}px`, '--bokeh-delay': `${(index % 6) * -0.8}s` }} />)}
    {Array.from({ length: 18 }, (_, index) => <span className="mystery-gala-spark" key={`spark-${index}`} style={{ '--spark-x': `${(index * 23 + 11) % 100}%`, '--spark-y': `${(index * 31 + 5) % 90}%`, '--spark-delay': `${(index % 7) * -0.55}s`, '--spark-size': `${3 + (index % 3)}px` }} />)}
  </div>;
}

function ConfettiBurst() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const colors = ['#F3DFB6', '#CFA662', '#FF671D', '#9E1F36', '#FFFDF7'];
    const pieces = Array.from({ length: 130 }, (_, index) => ({ x: index % 2 ? window.innerWidth - 30 : 30, y: window.innerHeight * 0.28 + Math.random() * 80, vx: (index % 2 ? -1 : 1) * (2 + Math.random() * 5), vy: -8 - Math.random() * 7, gravity: 0.16 + Math.random() * 0.08, size: 5 + Math.random() * 7, rotation: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.25, color: colors[index % colors.length] }));
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);
    let frameId;
    const render = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((piece) => { piece.x += piece.vx; piece.y += piece.vy; piece.vy += piece.gravity; piece.rotation += piece.spin; context.save(); context.translate(piece.x, piece.y); context.rotate(piece.rotation); context.fillStyle = piece.color; context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.58); context.restore(); });
      frameId = window.requestAnimationFrame(render);
    };
    frameId = window.requestAnimationFrame(render);
    return () => { window.cancelAnimationFrame(frameId); window.removeEventListener('resize', resize); context.clearRect(0, 0, canvas.width, canvas.height); };
  }, []);
  return <canvas ref={canvasRef} className="mystery-confetti" aria-hidden="true" />;
}


export default function MysteryGiftGameCore() {
  const cached = useMemo(() => readCachedPrizes(), []);
  const [prizes, setPrizes] = useState(cached || fallbackPrizes);
  const [loading, setLoading] = useState(!cached);
  const [loadError, setLoadError] = useState('');
  const [boxes, setBoxes] = useState(() => completeEightPrizes(cached || fallbackPrizes).map(withBoxMessage));
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [revealed, setRevealed] = useState(() => new Set());
  const [hinted, setHinted] = useState(() => new Set());
  const [result, setResult] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const timersRef = useRef(new Set());
  const popupIntervalRef = useRef(null);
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
    if (popupIntervalRef.current !== null) {
      window.clearInterval(popupIntervalRef.current);
      popupIntervalRef.current = null;
    }
  }, []);

  const fetchPrizes = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase.from('yep_minigame_prizes').select('id, name, description, image_url, is_enabled, win_rate, cta_label, cta_url, messages').order('id', { ascending: true });
      if (error) throw error;
      const fresh = completeEightPrizes((data || []).map(mapPrize));
      if (fresh.length) {
        setPrizes(fresh);
        setBoxes(fresh.map(withBoxMessage));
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
    if (popupIntervalRef.current !== null) {
      window.clearInterval(popupIntervalRef.current);
      popupIntervalRef.current = null;
    }
    setShowPopup(false);
    if (phase !== 'revealed') return;
    const remaining = boxes.map((_, index) => index).filter((index) => index !== selectedIndex && !revealed.has(index));
    remaining.forEach((index, order) => {
      const startAt = order * REVEAL_GAP_MS;
      later(() => setHinted((current) => new Set(current).add(index)), startAt);
      later(() => {
        setRevealed((current) => new Set(current).add(index));
        setHinted((current) => { const next = new Set(current); next.delete(index); return next; });
      }, startAt + HINT_BEFORE_REVEAL_MS);
    });
  }, [boxes, later, phase, revealed, selectedIndex]);

  useEffect(() => {
    if (!showPopup) return undefined;
    setCountdown(10);
    popupIntervalRef.current = window.setInterval(() => {
      setCountdown((current) => {
        if (current <= 1) {
          closePopup();
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    const onKeyDown = (event) => { if (event.key === 'Escape') closePopup(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (popupIntervalRef.current !== null) {
        window.clearInterval(popupIntervalRef.current);
        popupIntervalRef.current = null;
      }
    };
  }, [closePopup, showPopup]);

  const openBox = (index) => {
    if (phase !== 'idle' || revealed.has(index) || !prizes.length) return;
    clearTimers();
    setSelectedIndex(index);
    setPhase('opening');
    setResult(null);
    const eligiblePrizes = prizes.filter((candidate) => candidate.isEnabled === true && candidate.winRate > 0);
    if (!eligiblePrizes.length) {
      setPhase('idle');
      setLoadError('Chưa có phần quà nào được bật để bốc.');
      return;
    }
    later(() => {
      const prize = pickWeighted(eligiblePrizes);
      const selectedPrize = withBoxMessage(prize);
      const remainingPrizes = shuffle(prizes.filter((candidate) => candidate.id !== prize.id));
      const messageFallback = fallbackPrizes.find((candidate) => isMessagePrize(candidate));
      while (remainingPrizes.length < CARD_COUNT - 1) {
        remainingPrizes.push({ ...messageFallback, id: `decorative-message-${Date.now()}-${remainingPrizes.length}`, isEnabled: false, winRate: 0 });
      }
      const nextBoxes = [];
      for (let boxIndex = 0; boxIndex < CARD_COUNT; boxIndex += 1) {
        nextBoxes[boxIndex] = boxIndex === index ? selectedPrize : withBoxMessage(remainingPrizes.shift() || prize);
      }
      setBoxes(nextBoxes);
      setResult(selectedPrize);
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
    setCountdown(10);
    setBoxes(completeEightPrizes(prizes).map(withBoxMessage));
  };

  return <main className="mystery-page">
    <GalaScene />
    <div className="mystery-content">
      <header className="mystery-header">
        <a href="/" className="mystery-logo-link"><img src="/logo.png" alt="Xuân Cầu" /></a>
        <a href="/" className="mystery-home-link">← Trang chủ</a>
      </header>
      <section className="mystery-hero">
        <p className="mystery-kicker">XUÂN CẦU · YEP 2026</p>
        <h1><span>YEAR END PARTY <em>2026</em></span></h1>
        <span className="mystery-sparkle mystery-sparkle-one">✦</span><span className="mystery-sparkle mystery-sparkle-two">✧</span>
      </section>
      <section className="mystery-layout">
        <section className="mystery-game-card">
          <div className="mystery-game-heading"><div><p className="mystery-card-label">LẬT THẺ BÀI MAY MẮN</p><h2>Chọn một thẻ bài may mắn</h2></div><button type="button" onClick={replay} className="mystery-replay-button">↻ Chơi lại</button></div>
          {loadError && <p className="mystery-load-note">Đang dùng dữ liệu dự phòng: {loadError}</p>}
          <div className={`mystery-gift-grid ${phase !== 'idle' ? 'is-busy' : ''}`}>
            {boxes.map((prize, index) => {
              const isOpen = revealed.has(index);
              const isSelected = selectedIndex === index;
              const isMessage = isMessagePrize(prize);
              const boxMessage = prize.displayMessage || prize.message || '';
              return <button key={`${prize.id}-${index}`} type="button" disabled={phase !== 'idle' || isOpen} onClick={() => openBox(index)} className={`mystery-gift-card ${isOpen ? 'is-revealed' : ''} ${phase === 'revealed' && !isOpen ? 'is-dimmed' : ''} ${isSelected ? 'is-selected' : ''} ${isOpen && isMajorPrize(prize) ? 'is-major-prize' : ''} ${hinted.has(index) ? 'is-hinted' : ''}`} aria-label={`Lật thẻ bài ${luckyCardLabels[index]}`}>
                <span className="mystery-gift-inner">
                  {!isOpen ? <span className="mystery-gift-front mystery-lucky-card-front flex flex-col items-center justify-center text-center gap-3 sm:gap-4 w-full h-full p-4"><img src="/favicon.png" alt="Xuân Cầu" className="mystery-card-favicon w-14 h-14 sm:w-16 sm:h-16 object-contain mx-auto" /><span className="mystery-card-symbol mx-auto">✦</span><b className="text-center text-lg sm:text-xl md:text-2xl font-bold tracking-wider leading-tight">{luckyCardLabels[index]}</b></span> : <span className="mystery-gift-back mystery-gift-revealed">
                    <PrizeRevealVisual prize={prize} message={boxMessage} />
                    <span className="mystery-prize-name-box">
                      <b className="mystery-prize-name">{prize.name || prize.displayName}</b>
                    </span>
                    {isSelected && <em className="mystery-received-badge" aria-label="Bạn đã nhận" title="Bạn đã nhận">✓</em>}
                  </span>}
                </span>
              </button>;
            })}
          </div>
          <p className="mystery-status">{phase === 'opening' ? 'Đang mở thẻ quà may mắn...' : loading ? 'Đang chuẩn bị những món quà bất ngờ...' : 'Chạm vào một thẻ bài để bắt đầu'}</p>
        </section>
      </section>
    </div>
    {showPopup && result && <><ConfettiBurst /><div className="mystery-modal" role="dialog" aria-modal="true" onClick={closePopup}><div className="mystery-modal-card" onClick={(event) => event.stopPropagation()}><button type="button" className="mystery-modal-close" onClick={closePopup} aria-label="Đóng">×</button><p className="mystery-modal-kicker">✦ CHÚC MỪNG ✦</p><div className="mystery-modal-gift"><PrizeRevealVisual prize={result} large /></div><h2>{result.name || result.displayName}</h2>{result.message && <p className="mystery-full-message">{result.message}</p>}<p className="mystery-modal-subtitle">Bạn đã mở được một món quà thật đặc biệt!</p><button type="button" onClick={closePopup} className="mystery-show-all">Xem tất cả thẻ bài ({countdown}s)</button><button type="button" onClick={replay} className="mystery-replay-button mystery-modal-replay">Chơi lại</button></div></div></>}
  </main>;
}
