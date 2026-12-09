"use client";

import { useEffect, useState } from "react";
import { LOGO, RESTAURANT, egp, itemsCount } from "../menu";
import { useCart } from "./cart";

const LINKS = [
  { href: "#build", label: "اعمل البرجر بإيدك" },
  { href: "#menu", label: "المنيو" },
  { href: "#contact", label: "تواصل معانا" },
];

export function Navbar() {
  const { count, total, setOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`nv${scrolled ? " is-scrolled" : ""}${menuOpen ? " is-open" : ""}`}>
      <div className="nv-in">
        <a className="nv-brand" href="#build" aria-label={RESTAURANT.name}>
          <img src={LOGO} alt="" width={44} height={44} />
          <span>
            NOVA <b>BURGER</b>
          </span>
        </a>

        <nav className="nv-links" aria-label="القائمة الرئيسية">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nv-end">
          <a className="nv-phone" href={`tel:${RESTAURANT.phone}`} aria-label="اتصل بينا">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path fill="currentColor" d="M6.6 10.8a15.5 15.5 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z" />
            </svg>
            <span dir="ltr">{RESTAURANT.phone}</span>
          </a>
          <button type="button" className="nv-cart" onClick={() => setOpen(true)} aria-label={count ? `السلة، ${itemsCount(count)}` : "السلة فاضية"}>
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
              <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21h.01M17 21h.01" />
            </svg>
            <span className="nv-cart-total">{count ? egp(total) : "السلة"}</span>
            {count ? <span className="nv-badge" key={count}>{count}</span> : null}
          </button>
          <button type="button" className="nv-burger" onClick={() => setMenuOpen((v) => !v)} aria-label="القائمة" aria-expanded={menuOpen}>
            <span />
            <span />
          </button>
        </div>
      </div>
    </header>
  );
}
