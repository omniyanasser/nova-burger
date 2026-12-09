"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ITEMS, LOGO, RESTAURANT, WHATSAPP, egp, itemImage, itemsCount } from "../menu";
import { useCart, type CartLine } from "./cart";

type Mode = "delivery" | "pickup";

/* The picture beside a cart line: the menu photo, or a tiny stack of the
   layers for a burger built by hand. */
function Thumb({ line }: { line: CartLine }) {
  if (line.custom && line.layers?.length) {
    const n = line.layers.length;
    const step = Math.min(7, 40 / Math.max(1, n - 1));
    return (
      <span className="cd-thumb is-stack" aria-hidden="true">
        {line.layers.map((src, i) => (
          <img key={i} src={src} alt="" style={{ bottom: 8 + i * step, zIndex: i }} />
        ))}
      </span>
    );
  }
  const item = ITEMS.find((i) => `menu:${i.name}` === line.key);
  return (
    <span className="cd-thumb" aria-hidden="true">
      <img src={item ? itemImage(item) : LOGO} alt="" />
    </span>
  );
}

export function CartDrawer() {
  const { lines, count, total, open, setOpen, inc, dec, removeLine, clear } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [mode, setMode] = useState<Mode>("delivery");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    if (open) setSent(false);
  }, [open]);

  const phoneOk = /^01[0125]\d{8}$/.test(phone.replace(/\s+/g, ""));
  const errors = {
    name: !name.trim() ? "اكتب اسمك" : "",
    phone: !phoneOk ? "اكتب رقم موبايل صحيح (11 رقم)" : "",
    address: mode === "delivery" && !address.trim() ? "اكتب العنوان بالتفصيل" : "",
  };
  const valid = !errors.name && !errors.phone && !errors.address;

  const send = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!valid || !lines.length || !RESTAURANT.isAvailable) return;

    const rows = lines.map((l, i) => {
      const head = `${i + 1}) ${l.name} × ${l.qty} = ${egp(l.unitPrice * l.qty)}`;
      return l.details ? `${head}\n    (${l.details})` : head;
    });
    const msg = [
      `🍔 *طلب جديد - ${RESTAURANT.name}*`,
      "",
      `👤 الاسم: ${name.trim()}`,
      `📞 الموبايل: ${phone.replace(/\s+/g, "")}`,
      `🛵 نوع الطلب: ${mode === "delivery" ? "توصيل" : "استلام من المطعم"}`,
      mode === "delivery" ? `📍 العنوان: ${address.trim()}` : "",
      "",
      "*الطلب:*",
      ...rows,
      "",
      `💰 *الإجمالي: ${egp(total)}*${mode === "delivery" ? " (من غير التوصيل)" : ""}`,
      notes.trim() ? `📝 ملاحظات: ${notes.trim()}` : "",
    ]
      .filter((r, i, a) => r !== "" || (a[i - 1] ?? "") !== "")
      .join("\n");

    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    setSent(true);
  };

  return (
    <>
      {/* floating bar */}
      <button type="button" className={`cb${count && !open ? " is-on" : ""}`} onClick={() => setOpen(true)} tabIndex={count && !open ? 0 : -1} aria-hidden={!count || open}>
        <span className="cb-count">{count}</span>
        <span className="cb-label">عرض السلة</span>
        <b>{egp(total)}</b>
      </button>

      <div className={`cd-veil${open ? " is-on" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={`cd${open ? " is-on" : ""}`} role="dialog" aria-modal="true" aria-label="سلة الطلبات" aria-hidden={!open}>
        <div className="cd-head">
          <h2>
            السلة <span>{count ? itemsCount(count) : ""}</span>
          </h2>
          <button type="button" className="cd-x" onClick={() => setOpen(false)} aria-label="اقفل السلة" tabIndex={open ? 0 : -1}>
            ×
          </button>
        </div>

        {sent ? (
          <div className="cd-done">
            <img src={LOGO} alt="" width={84} height={84} />
            <h3>طلبك اتفتح على واتساب</h3>
            <p>دوس «إرسال» في واتساب عشان الطلب يوصلنا. هنكلمك نأكد عليه في أسرع وقت.</p>
            <div className="cd-done-row">
              <button type="button" className="cd-send" onClick={() => { clear(); setSent(false); setOpen(false); }}>
                تمام، فضّي السلة
              </button>
              <button type="button" className="cd-ghost" onClick={() => setSent(false)}>
                رجوع للطلب
              </button>
            </div>
          </div>
        ) : !lines.length ? (
          <div className="cd-empty">
            <p>السلة فاضية لسه.</p>
            <div className="cd-done-row">
              <a className="cd-send" href="#build" onClick={() => setOpen(false)}>اعمل البرجر بإيدك</a>
              <a className="cd-ghost" href="#menu" onClick={() => setOpen(false)}>شوف المنيو</a>
            </div>
          </div>
        ) : (
          <form className="cd-body" onSubmit={send} noValidate>
            <ul className="cd-lines">
              {lines.map((l) => (
                <li key={l.key}>
                  <Thumb line={l} />
                  <div className="cd-line-main">
                    <span className="cd-line-name">
                      {l.custom ? <i>على ذوقك</i> : null}
                      {l.name}
                    </span>
                    {l.details ? <span className="cd-line-details">{l.details}</span> : null}
                    <span className="cd-line-unit">{egp(l.unitPrice)} للواحد</span>
                  </div>
                  <div className="cd-line-side">
                    <div className="mn-step is-small">
                      <button type="button" onClick={() => inc(l.key)} aria-label="زود واحد">+</button>
                      <span>{l.qty}</span>
                      <button type="button" onClick={() => dec(l.key)} aria-label="شيل واحد">−</button>
                    </div>
                    <b>{egp(l.unitPrice * l.qty)}</b>
                    <button type="button" className="cd-del" onClick={() => removeLine(l.key)}>حذف</button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cd-form">
              <h3>بيانات الطلب</h3>
              <div className="cd-modes" role="radiogroup" aria-label="نوع الطلب">
                {(["delivery", "pickup"] as Mode[]).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? "is-on" : ""} onClick={() => setMode(m)}>
                    {m === "delivery" ? "🛵 توصيل" : "🏪 استلام من المطعم"}
                  </button>
                ))}
              </div>
              <label>
                <span>الاسم</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="اسمك" />
                {tried && errors.name ? <em>{errors.name}</em> : null}
              </label>
              <label>
                <span>رقم الموبايل</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" dir="ltr" />
                {tried && errors.phone ? <em>{errors.phone}</em> : null}
              </label>
              {mode === "delivery" ? (
                <label>
                  <span>العنوان</span>
                  <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} autoComplete="street-address" placeholder="المنطقة، الشارع، رقم العمارة، الدور" />
                  {tried && errors.address ? <em>{errors.address}</em> : null}
                </label>
              ) : null}
              <label>
                <span>ملاحظات (اختياري)</span>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="مثلاً: من غير بصل، صوص زيادة…" />
              </label>
            </div>

            <div className="cd-foot">
              <p className="cd-total">
                <span>الإجمالي</span>
                <b>{egp(total)}</b>
              </p>
              {mode === "delivery" && RESTAURANT.deliveryNote ? <p className="cd-hint">{RESTAURANT.deliveryNote}</p> : null}
              <button type="submit" className="cd-send" disabled={!RESTAURANT.isAvailable}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
                </svg>
                ابعت الطلب على واتساب
              </button>
              <button type="button" className="cd-clear" onClick={clear}>فضّي السلة</button>
            </div>
          </form>
        )}
      </aside>
    </>
  );
}
