"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { MenuItem } from "../menu";

export type CartLine = {
  key: string;
  name: string;
  /** what is inside (for a burger built by hand) */
  details?: string;
  unitPrice: number;
  qty: number;
  custom?: boolean;
  /** picture files of a hand-built burger, bottom to top (for the cart thumbnail) */
  layers?: string[];
};

type CartApi = {
  lines: CartLine[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  addItem: (item: MenuItem) => void;
  addCustom: (line: { name: string; details: string; unitPrice: number; layers: string[] }) => void;
  inc: (key: string) => void;
  dec: (key: string) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  qtyOf: (item: MenuItem) => number;
};

const CartContext = createContext<CartApi | null>(null);
const STORAGE = "nova-cart-v1";
/* The same dish can sit in two categories (e.g. best sellers): one line per name. */
const keyOf = (item: MenuItem) => `menu:${item.name}`;

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE);
      if (saved) setLines(JSON.parse(saved));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(lines));
  }, [lines, loaded]);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);

  const addItem = useCallback((item: MenuItem) => {
    const key = keyOf(item);
    setLines((list) =>
      list.some((l) => l.key === key)
        ? list.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l))
        : [...list, { key, name: item.name, unitPrice: item.price, qty: 1 }],
    );
  }, []);

  const addCustom = useCallback((line: { name: string; details: string; unitPrice: number; layers: string[] }) => {
    setLines((list) => [...list, { ...line, key: `custom:${Date.now()}`, qty: 1, custom: true }]);
  }, []);

  const inc = useCallback((key: string) => setLines((list) => list.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l))), []);
  const dec = useCallback(
    (key: string) => setLines((list) => list.flatMap((l) => (l.key !== key ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : []))),
    [],
  );
  const removeLine = useCallback((key: string) => setLines((list) => list.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);
  const qtyOf = useCallback((item: MenuItem) => lines.find((l) => l.key === keyOf(item))?.qty ?? 0, [lines]);

  const value = useMemo<CartApi>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: lines.reduce((s, l) => s + l.qty * l.unitPrice, 0),
      open,
      setOpen,
      addItem,
      addCustom,
      inc,
      dec,
      removeLine,
      clear,
      qtyOf,
    }),
    [lines, open, addItem, addCustom, inc, dec, removeLine, clear, qtyOf],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
