/* ── The "build it yourself" burger ─────────────────────────────────
   Names, notes, prices and availability come from src/data/menu.json
   (editable from /admin). The numbers here only describe how each
   picture sits in the stack — every number is tuned, do not change. */

import { BUILDER } from "./menu";

export const BRAND = {
  name: "NOVA BURGER",
  tagline: "اعمل البرجر بإيدك",
  ready: "حوالي 20 دقيقة",
  currency: "ج.م",
};

/* The bun comes with every burger: one price for both halves. */
export const BUN = {
  name: BUILDER.bunName,
  price: BUILDER.bunPrice,
  /* ratio = image height ÷ width. rise = how much of the image's height
     the stack grows by once this piece is on. sink = how far the piece
     settles into whatever is under it (as a share of its own height). */
  bottom: { img: "bun-bottom.webp", w: 1, ratio: 0.272, rise: 0.74 },
  top: { img: "bun-top.webp", w: 0.99, ratio: 0.399, sink: 0.07 },
};

export type Layer = {
  id: string;
  name: string;
  note: string;
  price: number;
  img: string;
  /** width, where 1 is the width of the bun */
  w: number;
  ratio: number;
  rise: number;
  sink: number;
};

/* How each layer picture sits in the stack. */
const SHAPES: Record<string, Pick<Layer, "img" | "w" | "ratio" | "rise" | "sink">> = {
  beef: { img: "beef.webp", w: 0.98, ratio: 0.353, rise: 0.6, sink: 0.14 },
  chicken: { img: "chicken.webp", w: 1.08, ratio: 0.306, rise: 0.56, sink: 0.2 },
  cheese: { img: "cheese.webp", w: 1, ratio: 0.378, rise: 0.2, sink: 0.6 },
  bacon: { img: "bacon.webp", w: 1.02, ratio: 0.204, rise: 0.42, sink: 0.36 },
  lettuce: { img: "lettuce.webp", w: 1.08, ratio: 0.241, rise: 0.32, sink: 0.45 },
  tomato: { img: "tomato.webp", w: 0.92, ratio: 0.267, rise: 0.34, sink: 0.36 },
  onion: { img: "onion.webp", w: 0.88, ratio: 0.194, rise: 0.36, sink: 0.4 },
  pickles: { img: "pickles.webp", w: 0.86, ratio: 0.168, rise: 0.36, sink: 0.42 },
  egg: { img: "egg.webp", w: 0.98, ratio: 0.221, rise: 0.3, sink: 0.42 },
  sauce: { img: "sauce.webp", w: 0.94, ratio: 0.27, rise: 0.16, sink: 0.62 },
};

export const LAYERS: Layer[] = BUILDER.layers
  .filter((l) => l.isAvailable && SHAPES[l.id])
  .map((l) => ({ id: l.id, name: l.name, note: l.note, price: l.price, ...SHAPES[l.id] }));

const SIDE_IMAGES: Record<string, string> = { fries: "fries.webp", shake: "shake.webp" };

export const SIDES = BUILDER.sides
  .filter((s) => s.isAvailable && SIDE_IMAGES[s.id])
  .map((s) => ({ id: s.id, name: s.name, price: s.price, img: SIDE_IMAGES[s.id] }));

/* The burger the page opens with, bottom to top (skipping any layer that is switched off). */
export const START = ["beef", "cheese"].filter((id) => LAYERS.some((l) => l.id === id));

/* The most layers one burger can hold before the tray stops adding. */
export const MAX_LAYERS = 12;

/* How wide the bun is in real life, for the ruler beside the stack. */
export const BUN_CM = 11;
