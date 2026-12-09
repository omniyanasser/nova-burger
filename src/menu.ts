/* ── The menu ─────────────────────────────────────────────────────────
   All the data lives in src/data/menu.json, which the admin page (/admin)
   edits and publishes to GitHub. This file only gives it types and helpers. */

import data from "./data/menu.json";

export type Restaurant = {
  name: string;
  phone: string;
  currency: string;
  isAvailable: boolean;
  address: string;
  hours: string;
  deliveryNote: string;
};
export type Category = { id: string; name: string; displayOrder: number; isActive: boolean; image?: string };
export type MenuItem = { id: string; categoryId: string; name: string; description: string; price: number; isAvailable: boolean; image?: string };
export type BuilderLayer = { id: string; name: string; note: string; price: number; isAvailable: boolean };
export type BuilderSide = { id: string; name: string; price: number; isAvailable: boolean };
export type Builder = { bunName: string; bunPrice: number; layers: BuilderLayer[]; sides: BuilderSide[] };
export type MenuData = { restaurant: Restaurant; categories: Category[]; items: MenuItem[]; builder: Builder };

export const MENU = data as MenuData;
export const RESTAURANT = MENU.restaurant;
export const CATEGORIES = MENU.categories;
export const ITEMS = MENU.items;
export const BUILDER = MENU.builder;

/* Egyptian number → international format for wa.me links. */
export const toWhatsApp = (phone: string) => `20${phone.replace(/\D/g, "").replace(/^20/, "").replace(/^0/, "")}`;
export const WHATSAPP = toWhatsApp(RESTAURANT.phone);

export const LOGO = "/menu/logo.webp";

export const CATEGORY_IMAGES: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.image || LOGO]));

export const itemImage = (item: MenuItem) => item.image || CATEGORY_IMAGES[item.categoryId] || LOGO;
export const egp = (n: number) => `${Math.round(n)} ج.م`;
/* Arabic counting: صنف واحد · صنفين · 3 أصناف · 11 صنف */
export const itemsCount = (n: number) => (n === 1 ? "صنف واحد" : n === 2 ? "صنفين" : n <= 10 ? `${n} أصناف` : `${n} صنف`);
