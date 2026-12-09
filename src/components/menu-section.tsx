"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_IMAGES, ITEMS, RESTAURANT, itemImage, itemsCount, type MenuItem } from "../menu";
import { useCart } from "./cart";

export function MenuSection() {
  const cats = useMemo(() => CATEGORIES.filter((c) => c.isActive).sort((a, b) => a.displayOrder - b.displayOrder), []);
  const [active, setActive] = useState(cats[0]?.id);
  const chipsRef = useRef<HTMLDivElement>(null);

  /* Highlight the category that is on screen. */
  useEffect(() => {
    const els = cats.map((c) => document.getElementById(c.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [cats]);

  /* Keep the active chip in view in the chip bar. */
  useEffect(() => {
    const chip = chipsRef.current?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  return (
    <section className="mn" id="menu" aria-labelledby="menu-title">
      <div className="mn-head">
        <p className="mn-eyebrow">
          <span />
          أو اختار من المنيو
        </p>
        <h2 id="menu-title">
          منيو <em>نوفا</em>
        </h2>
        <p className="mn-sub">كل الأصناف بتتحضر فريش وقت الطلب. ضيف اللي نفسك فيه للسلة وابعت الطلب على واتساب على طول.</p>
        {!RESTAURANT.isAvailable ? <p className="mn-closed">المطعم مقفول دلوقتي ومش بيستقبل طلبات.</p> : null}
      </div>

      <div className="mn-chips" ref={chipsRef} role="tablist" aria-label="أقسام المنيو">
        {cats.map((c) => (
          <a key={c.id} href={`#${c.id}`} data-cat={c.id} className={`mn-chip${active === c.id ? " is-on" : ""}`} role="tab" aria-selected={active === c.id}>
            <img src={CATEGORY_IMAGES[c.id]} alt="" />
            {c.name}
          </a>
        ))}
      </div>

      <div className="mn-body">
        {cats.map((c) => {
          const items = ITEMS.filter((i) => i.categoryId === c.id);
          if (!items.length) return null;
          return (
            <div key={c.id} id={c.id} className="mn-cat">
              <div className="mn-cat-head">
                <h3>{c.name}</h3>
                <span>{itemsCount(items.length)}</span>
              </div>
              <div className="mn-grid">
                {items.map((item) => (
                  <Card key={item.id} item={item} best={c.id === "cat-best-sellers"} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Card({ item, best }: { item: MenuItem; best: boolean }) {
  const { addItem, qtyOf, inc, dec } = useCart();
  const qty = qtyOf(item);
  const key = `menu:${item.name}`;
  const off = !item.isAvailable || !RESTAURANT.isAvailable;

  return (
    <article className={`mn-card${off ? " is-off" : ""}${qty ? " is-in" : ""}`}>
      <div className="mn-img">
        <img src={itemImage(item)} alt={item.name} loading="lazy" />
        {best ? <span className="mn-tag">الأكثر طلباً</span> : null}
        {!item.isAvailable ? <span className="mn-tag is-dark">غير متاح</span> : null}
      </div>
      <div className="mn-info">
        <h4>{item.name}</h4>
        <p>{item.description}</p>
        <div className="mn-foot">
          <b className="mn-price">
            {item.price} <small>ج.م</small>
          </b>
          {qty ? (
            <div className="mn-step" role="group" aria-label={`كمية ${item.name}`}>
              <button type="button" onClick={() => inc(key)} aria-label="زود واحد">+</button>
              <span key={qty}>{qty}</span>
              <button type="button" onClick={() => dec(key)} aria-label="شيل واحد">−</button>
            </div>
          ) : (
            <button type="button" className="mn-add" onClick={() => addItem(item)} disabled={off}>
              <span aria-hidden="true">+</span> أضف
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
