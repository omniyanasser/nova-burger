"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BRAND, BUN, BUN_CM, LAYERS, MAX_LAYERS, SIDES, START, type Layer } from "../../config";
import { useCart } from "../cart";

const BASE = "https://smartduke.studio/demo/tall-order";
const img = (file: string) => `${BASE}/img/${file}`;
const money = (n: number) => `${Math.round(n)} ${BRAND.currency}`;
const BY_ID: Record<string, Layer> = Object.fromEntries(LAYERS.map((l) => [l.id, l]));

type Piece = { key: number; id: string; delay: number; leaving?: boolean };

const LID_GAP = 0.2; // how far the top bun hovers above the stack, in bun-widths
const TOP_H = BUN.top.w * BUN.top.ratio;

/* Where every piece sits. All numbers are in bun-widths, measured up from
   the bottom of the bottom bun, so the whole stack scales with one length. */
function arrange(pieces: Piece[]) {
  let top = BUN.bottom.ratio * BUN.bottom.rise;
  const at = pieces.map((p) => {
    const d = BY_ID[p.id];
    const h = d.w * d.ratio;
    const bottom = top - d.sink * h;
    if (!p.leaving) top += d.rise * h;
    return bottom;
  });
  return { at, top };
}

/* A number that counts to its new value instead of jumping. */
function useCount(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 420);
      const v = start + (target - start) * (1 - Math.pow(1 - k, 3));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export function Tall() {
  const cart = useCart();
  const nextKey = useRef(START.length + 1);
  const [pieces, setPieces] = useState<Piece[]>(() => START.map((id, i) => ({ key: i + 1, id, delay: 250 + i * 170 })));
  const [sides, setSides] = useState<Record<string, boolean>>({});
  const [crowned, setCrowned] = useState(false);
  const [card, setCard] = useState(false);
  const [orderNo, setOrderNo] = useState(1);
  const [last, setLast] = useState<string | null>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const live = useMemo(() => pieces.filter((p) => !p.leaving), [pieces]);
  const { at, top } = useMemo(() => arrange(pieces), [pieces]);
  const full = live.length >= MAX_LAYERS;

  /* The stack squashes a little when something lands on it. */
  const thud = useCallback((strength = 1) => {
    stackRef.current?.animate(
      [
        { transform: "scale(1, 1)" },
        { transform: `scale(${1 + 0.025 * strength}, ${1 - 0.05 * strength})`, offset: 0.35 },
        { transform: `scale(${1 - 0.008 * strength}, ${1 + 0.015 * strength})`, offset: 0.7 },
        { transform: "scale(1, 1)" },
      ],
      { duration: 360, easing: "ease-out" },
    );
  }, []);

  const add = useCallback(
    (id: string) => {
      if (crowned || full) return;
      setPieces((list) => [...list, { key: nextKey.current++, id, delay: 0 }]);
      setLast(id);
      later(() => thud(), 330);
    },
    [crowned, full, later, thud],
  );

  const remove = useCallback(
    (key: number) => {
      if (crowned) return;
      setPieces((list) => list.map((p) => (p.key === key ? { ...p, leaving: true } : p)));
      later(() => setPieces((list) => list.filter((p) => p.key !== key)), 340);
    },
    [crowned, later],
  );

  const removeOne = useCallback(
    (id: string) => {
      const hit = [...live].reverse().find((p) => p.id === id);
      if (hit) remove(hit.key);
    },
    [live, remove],
  );

  /* The receipt: one line for each kind of layer, in the order it went on. */
  const lines = useMemo(() => {
    const out: { id: string; name: string; qty: number; price: number }[] = [];
    for (const p of live) {
      const d = BY_ID[p.id];
      const line = out.find((l) => l.id === p.id);
      if (line) line.qty += 1;
      else out.push({ id: d.id, name: d.name, qty: 1, price: d.price });
    }
    return out;
  }, [live]);
  const picked = SIDES.filter((s) => sides[s.id]);
  const total = BUN.price + lines.reduce((sum, l) => sum + l.qty * l.price, 0) + picked.reduce((sum, s) => sum + s.price, 0);
  const shownTotal = useCount(total);

  const crown = useCallback(() => {
    if (crowned || live.length === 0) return;
    setCrowned(true);
    const details = [...lines.map((l) => (l.qty > 1 ? `${l.name} ×${l.qty}` : l.name)), ...picked.map((s) => `+ ${s.name}`)].join("، ");
    const layers = [BUN.bottom.img, ...live.map((p) => BY_ID[p.id].img), BUN.top.img].map(img);
    cart.addCustom({ name: `برجر على ذوقك #${String(orderNo).padStart(2, "0")}`, details, unitPrice: total, layers });
    const build = document.getElementById("build");
    if (build && Math.abs(build.getBoundingClientRect().top) > 80) build.scrollIntoView({ behavior: "smooth" });
    later(() => thud(1.6), 300);
    later(() => thud(0.7), 760);
    later(() => setCard(true), 1500);
  }, [crowned, live, lines, picked, cart, orderNo, total, later, thud]);

  const reset = useCallback(() => {
    setCard(false);
    setCrowned(false);
    setLast(null);
    setSides({});
    setPieces((list) => list.map((p) => ({ ...p, leaving: true })));
    later(() => setPieces([]), 340);
  }, [later]);

  const again = useCallback(() => {
    reset();
    setOrderNo((n) => n + 1);
  }, [reset]);

  const toMenu = useCallback(() => {
    setCard(false);
    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const openCart = useCallback(() => {
    setCard(false);
    cart.setOpen(true);
  }, [cart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCard(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lidAt = crowned ? top - BUN.top.sink * TOP_H : top + LID_GAP;
  const height = top + TOP_H * 0.93;
  const shownCm = useCount(height * BUN_CM);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of live) c[p.id] = (c[p.id] || 0) + 1;
    return c;
  }, [live]);
  const lastLayer = last ? BY_ID[last] : null;
  const no = String(orderNo).padStart(2, "0");

  const stageVars = {
    "--H": (top + LID_GAP + TOP_H + 0.34).toFixed(3),
    "--top": height.toFixed(3),
  } as CSSProperties;

  return (
    <section id="build" className={`tall${crowned ? " is-crowned" : ""}${card ? " has-card" : ""}`} aria-label="اعمل البرجر بإيدك">
      <div className="to-grain" aria-hidden="true" />

      <div className="to-copy">
        <p className="to-eyebrow"><span />{BRAND.tagline} · خطوة 1</p>
        <h1 className="to-title">
          ابني البرجر <em>على ذوقك.</em>
        </h1>
        <p className="to-sub">اختار الطبقات من تحت، وإحنا نشويه ونرصّه ويبقى جاهز في {BRAND.ready}. أو انزل للمنيو واطلب على طول.</p>
        <div className="to-last" aria-live="polite">
          {lastLayer ? (
            <p key={pieces.length + lastLayer.id}>
              <b>اتضاف · {lastLayer.name}</b>
              {lastLayer.note}
            </p>
          ) : (
            <p>
              <b>إزاي تعمله</b>
              دوس على أي طبقة تحت عشان تنزل على البرجر، ودوس على أي حاجة في البرجر عشان تشيلها.
            </p>
          )}
        </div>
      </div>

      {/* ── the burger ── */}
      <div className="to-stage" style={stageVars}>
        <div className="to-disc" aria-hidden="true" />
        <div className="to-floor" aria-hidden="true" />

        <div className="to-ruler" aria-hidden="true">
          <span>{shownCm.toFixed(1)} سم</span>
        </div>

        {SIDES.map((s) => (
          <img key={s.id} className={`to-side to-side-${s.id}${sides[s.id] ? " is-on" : ""}`} src={img(s.img)} alt="" draggable={false} />
        ))}

        <div className="to-stack" ref={stackRef}>
          <div className="to-piece to-bun" style={{ "--w": BUN.bottom.w, "--b": 0, "--z": 0 } as CSSProperties}>
            <img src={img(BUN.bottom.img)} alt="" draggable={false} />
          </div>

          {pieces.map((p, i) => {
            const d = BY_ID[p.id];
            const vars = {
              "--w": d.w,
              "--b": at[i].toFixed(4),
              "--z": i + 1,
              "--tilt": `${((p.key * 37) % 9) - 4}deg`,
              "--x": ((((p.key * 53) % 5) - 2) * 0.008).toFixed(3),
              "--d": `${p.delay}ms`,
            } as CSSProperties;
            return (
              <button
                key={p.key}
                type="button"
                className={`to-piece${p.leaving ? " is-leaving" : ""}`}
                style={vars}
                onClick={() => remove(p.key)}
                disabled={crowned || p.leaving}
                aria-label={`شيل ${d.name}`}
              >
                <img src={img(d.img)} alt="" draggable={false} />
              </button>
            );
          })}

          <div className="to-piece to-lid" style={{ "--w": BUN.top.w, "--b": lidAt.toFixed(4), "--z": 60 } as CSSProperties}>
            <img src={img(BUN.top.img)} alt="" draggable={false} />
            <span className="to-pick" aria-hidden="true"><i /></span>
          </div>
        </div>
      </div>

      {/* ── the receipt ── */}
      <aside className="to-bill" aria-label="البرجر بتاعك">
        <div className="to-bill-in">
          <p className="to-bill-brand">
            NOVA <i>BURGER</i>
          </p>
          <p className="to-bill-meta">برجر على ذوقك · #{no}</p>
          <ul className="to-lines">
            <li>
              <span>{BUN.name}</span>
              <b>{money(BUN.price)}</b>
            </li>
            {lines.map((l) => (
              <li key={l.id}>
                <span>
                  {l.name}
                  {l.qty > 1 ? <em> ×{l.qty}</em> : null}
                </span>
                <button type="button" onClick={() => removeOne(l.id)} disabled={crowned} aria-label={`شيل واحد ${l.name}`}>−</button>
                <b>{money(l.qty * l.price)}</b>
              </li>
            ))}
            {picked.map((s) => (
              <li key={s.id}>
                <span>{s.name}</span>
                <button type="button" onClick={() => setSides((v) => ({ ...v, [s.id]: false }))} disabled={crowned} aria-label={`شيل ${s.name}`}>−</button>
                <b>{money(s.price)}</b>
              </li>
            ))}
          </ul>
          {lines.length === 0 ? <p className="to-empty">لسه عيش بس. اختار طبقة من تحت.</p> : null}
          <p className="to-stat">
            <span>طول البرجر</span>
            <b>{shownCm.toFixed(1)} سم</b>
          </p>
          <p className="to-total">
            <span>الإجمالي</span>
            <b>{money(shownTotal)}</b>
          </p>
        </div>
        <div className="to-actions">
          {crowned ? (
            <button type="button" className="to-go" onClick={again}>اعمل واحد تاني</button>
          ) : (
            <button type="button" className="to-go" onClick={crown} disabled={live.length === 0}>
              <svg className="to-go-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21h.01M17 21h.01" />
              </svg>
              ضيفه للسلة
            </button>
          )}
          <button type="button" className="to-over" onClick={reset}>ابدأ من الأول</button>
        </div>
      </aside>

      {/* ── the tray ── */}
      <div className="to-tray" role="group" aria-label="الطبقات والإضافات">
        <div className="to-tray-in">
          {LAYERS.map((l) => (
            <button key={l.id} type="button" className="to-tile" onClick={() => add(l.id)} disabled={crowned || full}>
              <span className="to-thumb">
                <img src={img(l.img)} alt="" draggable={false} />
              </span>
              <span className="to-name">{l.name}</span>
              <span className="to-price">{money(l.price)}</span>
              {counts[l.id] ? <span className="to-count">{counts[l.id]}</span> : null}
            </button>
          ))}
          <span className="to-split" aria-hidden="true" />
          {SIDES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`to-tile to-tile-side${sides[s.id] ? " is-on" : ""}`}
              onClick={() => setSides((v) => ({ ...v, [s.id]: !v[s.id] }))}
              disabled={crowned}
              aria-pressed={!!sides[s.id]}
            >
              <span className="to-thumb">
                <img src={img(s.img)} alt="" draggable={false} />
              </span>
              <span className="to-name">{s.name}</span>
              <span className="to-price">{money(s.price)}</span>
              {sides[s.id] ? <span className="to-count">✓</span> : null}
            </button>
          ))}
        </div>
        <p className="to-note">{full ? "كده أطول برجر نقدر نعمله." : "دوس عشان تضيف · دوس على البرجر عشان تشيل"}</p>
      </div>

      {/* ── added to cart ── */}
      <div className="to-veil" onClick={() => setCard(false)} aria-hidden={!card}>
        <div className="to-card" role="dialog" aria-modal="true" aria-label="اتضاف للسلة" onClick={(e) => e.stopPropagation()}>
          <p className="to-card-eye">برجر على ذوقك · #{no}</p>
          <h2>
            اتضاف <em>للسلة!</em>
          </h2>
          <p>
            {live.length} {live.length === 1 ? "طبقة" : live.length <= 10 ? "طبقات" : "طبقة"}، طوله {(height * BUN_CM).toFixed(1)} سم، بـ {money(total)}. كمّل طلبك من المنيو أو ابعته على واتساب دلوقتي.
          </p>
          <div className="to-card-row">
            <button type="button" className="to-go" onClick={openCart} tabIndex={card ? 0 : -1}>اطلب دلوقتي</button>
            <button type="button" className="to-over" onClick={toMenu} tabIndex={card ? 0 : -1}>كمّل للمنيو</button>
          </div>
          <button type="button" className="to-card-again" onClick={again} tabIndex={card ? 0 : -1}>+ اعمل برجر تاني</button>
        </div>
      </div>
    </section>
  );
}
