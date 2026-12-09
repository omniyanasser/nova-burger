"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { LOGO, type Category, type MenuData, type MenuItem } from "../../menu";
import fallbackMenu from "../../data/menu.json";
import { AdminApiError, MENU_PATH, loadMenu, prepareImage, publish, toBase64 } from "./github";

type Pending = Record<string, { dataUrl: string; base64: string }>;
type Tab = "items" | "categories" | "builder" | "restaurant" | "backup";

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);

/* Fill in anything an older menu.json might be missing. */
function normalize(raw: MenuData): MenuData {
  const fb = fallbackMenu as MenuData;
  return {
    restaurant: { ...fb.restaurant, ...raw.restaurant },
    categories: (raw.categories ?? []).map((c) => ({ ...c, isActive: c.isActive ?? true })),
    items: (raw.items ?? []).map((i) => ({ ...i, isAvailable: i.isAvailable ?? true, description: i.description ?? "" })),
    builder: { ...fb.builder, ...raw.builder, layers: raw.builder?.layers ?? fb.builder.layers, sides: raw.builder?.sides ?? fb.builder.sides },
  };
}

function countChanges(a: MenuData, b: MenuData) {
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  const list = <T extends { id: string }>(A: T[], B: T[]) => {
    const mA = new Map(A.map((o) => [o.id, o]));
    const mB = new Map(B.map((o) => [o.id, o]));
    let c = 0;
    for (const [id, o] of mB) if (!mA.has(id) || !same(mA.get(id), o)) c++;
    for (const id of mA.keys()) if (!mB.has(id)) c++;
    if (!c && !same(A.map((o) => o.id), B.map((o) => o.id))) c++;
    return c;
  };
  return list(a.items, b.items) + list(a.categories, b.categories) + (same(a.restaurant, b.restaurant) ? 0 : 1) + (same(a.builder, b.builder) ? 0 : 1);
}

/* ═════════════════════ entry ═════════════════════
   Opened from the secret admin link only (checked on the server). */
export function AdminApp({ adminKey }: { adminKey: string }) {
  return <Dashboard adminKey={adminKey} />;
}

/* ═════════════════════ dashboard ═════════════════════ */
function Dashboard({ adminKey }: { adminKey: string }) {
  const [draft, setDraft] = useState<MenuData | null>(null);
  const [base, setBase] = useState("");
  const [loadErr, setLoadErr] = useState("");
  const [pending, setPending] = useState<Pending>({});
  const [uploaded, setUploaded] = useState<Set<string>>(() => new Set());
  const [tab, setTab] = useState<Tab>("items");
  const [step, setStep] = useState("");
  const [toast, setToast] = useState<{ text: string; link?: string; bad?: boolean } | null>(null);
  const [local, setLocal] = useState(false);

  const load = useCallback(async () => {
    setLoadErr("");
    setDraft(null);
    try {
      const res = await loadMenu<MenuData>(adminKey);
      const m = normalize(res.menu);
      setLocal(res.local);
      setDraft(m);
      setBase(JSON.stringify(m));
    } catch (e) {
      setLoadErr(e instanceof AdminApiError ? e.message : "مقدرتش أحمّل المنيو.");
    }
  }, [adminKey]);

  useEffect(() => {
    load();
  }, [load]);

  const baseMenu = useMemo(() => (base ? (JSON.parse(base) as MenuData) : null), [base]);
  const changes = useMemo(() => (draft && baseMenu ? countChanges(baseMenu, draft) : 0), [draft, baseMenu]);
  const dirty = changes > 0;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.link ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const update = useCallback((fn: (m: MenuData) => MenuData) => setDraft((d) => (d ? fn(d) : d)), []);
  const src = useCallback((p?: string) => (p ? pending[p]?.dataUrl ?? p : LOGO), [pending]);

  const addImage = useCallback(async (file: File, name: string) => {
    const img = await prepareImage(file);
    const path = `/menu/uploads/${name}-${Date.now().toString(36)}.jpg`;
    setPending((p) => ({ ...p, [path]: img }));
    return path;
  }, []);

  const doPublish = async () => {
    if (!draft || !dirty) return;
    const json = JSON.stringify(draft, null, 2) + "\n";
    const used = new Set<string>([...draft.items.map((i) => i.image ?? ""), ...draft.categories.map((c) => c.image ?? "")]);
    const images = Object.entries(pending).filter(([p]) => used.has(p) && !uploaded.has(p));
    const files = [{ path: MENU_PATH, base64: toBase64(json) }, ...images.map(([p, v]) => ({ path: `public${p}`, base64: v.base64 }))];
    try {
      setStep("بيجهّز النشر…");
      const result = await publish(adminKey, files, `تحديث المنيو من لوحة التحكم (${changes} تعديل)`, setStep);
      setBase(JSON.stringify(draft));
      setUploaded((s) => new Set([...s, ...images.map(([p]) => p)]));
      setToast(result.local ? { text: "اتحفظ ✓ (وضع التجربة على الجهاز: الملفات اتعدّلت في المشروع)." } : { text: "اتنشر ✓ الموقع هيتحدّث خلال دقيقة أو اتنين.", link: result.url || undefined });
    } catch (e) {
      setToast({ text: e instanceof AdminApiError ? e.message : "النشر منجحش، جرّب تاني.", bad: true });
    } finally {
      setStep("");
    }
  };

  const discard = () => {
    if (baseMenu && confirm("متأكد إنك عايز تلغي كل التعديلات اللي لسه ما اتنشرتش؟")) setDraft(baseMenu);
  };

  const TABS: { id: Tab; label: string; count?: number }[] = [
    { id: "items", label: "الأصناف", count: draft?.items.length },
    { id: "categories", label: "الأقسام", count: draft?.categories.length },
    { id: "builder", label: "اعمل البرجر بإيدك" },
    { id: "restaurant", label: "بيانات المطعم" },
    { id: "backup", label: "نسخة احتياطية" },
  ];

  return (
    <div className="ad">
      <header className="ad-head">
        <div className="ad-head-in">
          <a className="ad-brand" href="/" target="_blank" rel="noopener noreferrer" title="افتح الموقع">
            <img src={LOGO} alt="" width={40} height={40} />
            <span>
              لوحة التحكم <small>{local ? "وضع التجربة على الجهاز" : "نوفا برجر"}</small>
            </span>
          </a>
          <div className="ad-head-end">
            <span className={`ad-status${dirty ? " is-dirty" : ""}`}>{!draft ? "…" : dirty ? `${changes} تعديل مش منشور` : "كل حاجة منشورة ✓"}</span>
            {dirty ? (
              <button type="button" className="ad-btn ad-btn-ghost" onClick={discard}>
                تراجع
              </button>
            ) : null}
            <button type="button" className="ad-btn ad-btn-primary" onClick={doPublish} disabled={!dirty || !!step}>
              نشر التعديلات
            </button>
            <a className="ad-btn ad-btn-ghost" href="/" target="_blank" rel="noopener noreferrer">
              الموقع ↗
            </a>
          </div>
        </div>
        <nav className="ad-tabs" aria-label="أقسام لوحة التحكم">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? "is-on" : ""} onClick={() => setTab(t.id)}>
              {t.label}
              {t.count !== undefined ? <span>{t.count}</span> : null}
            </button>
          ))}
        </nav>
      </header>

      <main className="ad-main">
        {loadErr ? (
          <div className="ad-empty">
            <p className="ad-error">{loadErr}</p>
            <div className="ad-row-btns">
              <button type="button" className="ad-btn ad-btn-primary" onClick={load}>جرّب تاني</button>
            </div>
          </div>
        ) : !draft ? (
          <div className="ad-empty">
            <span className="ad-spin" />
            <p className="ad-muted">بيحمّل المنيو…</p>
          </div>
        ) : tab === "items" ? (
          <ItemsTab menu={draft} update={update} src={src} addImage={addImage} />
        ) : tab === "categories" ? (
          <CategoriesTab menu={draft} update={update} src={src} addImage={addImage} />
        ) : tab === "builder" ? (
          <BuilderTab menu={draft} update={update} />
        ) : tab === "restaurant" ? (
          <RestaurantTab menu={draft} update={update} />
        ) : (
          <BackupTab menu={draft} setDraft={(m) => setDraft(normalize(m))} reload={() => (!dirty || confirm("التعديلات اللي مش منشورة هتضيع. تكمل؟")) && load()} />
        )}
      </main>

      {step ? (
        <div className="ad-overlay">
          <div className="ad-progress">
            <span className="ad-spin" />
            <p>{step}</p>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className={`ad-toast${toast.bad ? " is-bad" : ""}`} role="status">
          <span>{toast.text}</span>
          {toast.link ? (
            <a href={toast.link} target="_blank" rel="noopener noreferrer">
              التفاصيل
            </a>
          ) : null}
          <button type="button" onClick={() => setToast(null)} aria-label="إغلاق">×</button>
        </div>
      ) : null}
    </div>
  );
}

type TabProps = {
  menu: MenuData;
  update: (fn: (m: MenuData) => MenuData) => void;
};
type ImageProps = {
  src: (p?: string) => string;
  addImage: (file: File, name: string) => Promise<string>;
};

/* ═════════════════════ items ═════════════════════ */
function ItemsTab({ menu, update, src, addImage }: TabProps & ImageProps) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const cats = [...menu.categories].sort((a, b) => a.displayOrder - b.displayOrder);
  const query = q.trim();

  const startNew = (categoryId?: string) => {
    if (!cats.length) return alert("اعمل قسم الأول من تبويب «الأقسام».");
    setIsNew(true);
    setEditing({ id: uid("item"), categoryId: categoryId ?? (cat !== "all" ? cat : cats[0].id), name: "", description: "", price: 0, isAvailable: true, image: "" });
  };

  const save = (item: MenuItem) => {
    update((m) => {
      const exists = m.items.some((i) => i.id === item.id);
      if (!exists) return { ...m, items: [...m.items, item] };
      const old = m.items.find((i) => i.id === item.id)!;
      if (old.categoryId !== item.categoryId) return { ...m, items: [...m.items.filter((i) => i.id !== item.id), item] };
      return { ...m, items: m.items.map((i) => (i.id === item.id ? item : i)) };
    });
    setEditing(null);
  };

  const remove = (item: MenuItem) => {
    if (confirm(`متأكد إنك عايز تمسح «${item.name}»؟`)) update((m) => ({ ...m, items: m.items.filter((i) => i.id !== item.id) }));
  };

  const toggle = (id: string) => update((m) => ({ ...m, items: m.items.map((i) => (i.id === id ? { ...i, isAvailable: !i.isAvailable } : i)) }));

  const move = (id: string, dir: -1 | 1) =>
    update((m) => {
      const items = [...m.items];
      const i = items.findIndex((x) => x.id === id);
      let j = i + dir;
      while (j >= 0 && j < items.length && items[j].categoryId !== items[i].categoryId) j += dir;
      if (j < 0 || j >= items.length) return m;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...m, items };
    });

  return (
    <section>
      <div className="ad-toolbar">
        <input className="ad-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن صنف…" />
        <select className="ad-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="القسم">
          <option value="all">كل الأقسام</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button type="button" className="ad-btn ad-btn-primary" onClick={() => startNew()}>
          + صنف جديد
        </button>
      </div>

      {cats
        .filter((c) => cat === "all" || c.id === cat)
        .map((c) => {
          const all = menu.items.filter((i) => i.categoryId === c.id);
          const items = all.filter((i) => !query || i.name.includes(query) || i.description.includes(query));
          if (query && !items.length) return null;
          return (
            <div key={c.id} className="ad-group">
              <div className="ad-group-head">
                <h3>
                  {c.name} <span>{all.length}</span>
                  {!c.isActive ? <em className="ad-pill is-off">القسم مخفي</em> : null}
                </h3>
                <button type="button" className="ad-link" onClick={() => startNew(c.id)}>+ أضف هنا</button>
              </div>
              {items.length ? (
                <ul className="ad-list">
                  {items.map((item, k) => (
                    <li key={item.id} className={item.isAvailable ? "" : "is-off"}>
                      <img className="ad-thumb" src={src(item.image || c.image)} alt="" />
                      <div className="ad-li-main">
                        <b>{item.name}</b>
                        <span>{item.description}</span>
                      </div>
                      <span className="ad-price">{item.price} ج.م</span>
                      <label className="ad-switch-wrap" title={item.isAvailable ? "متاح" : "مش متاح"}>
                        <Switch on={item.isAvailable} onChange={() => toggle(item.id)} label={`${item.name} متاح`} />
                        <small>{item.isAvailable ? "متاح" : "مخلص"}</small>
                      </label>
                      <div className="ad-li-actions">
                        {!query ? (
                          <>
                            <button type="button" className="ad-icon" onClick={() => move(item.id, -1)} disabled={k === 0} aria-label="لفوق">↑</button>
                            <button type="button" className="ad-icon" onClick={() => move(item.id, 1)} disabled={k === items.length - 1} aria-label="لتحت">↓</button>
                          </>
                        ) : null}
                        <button type="button" className="ad-btn ad-btn-sm" onClick={() => { setIsNew(false); setEditing(item); }}>تعديل</button>
                        <button type="button" className="ad-btn ad-btn-sm ad-btn-danger" onClick={() => remove(item)}>حذف</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ad-muted ad-pad">مفيش أصناف في القسم ده.</p>
              )}
            </div>
          );
        })}

      {editing ? <ItemEditor item={editing} isNew={isNew} cats={cats} src={src} addImage={addImage} onSave={save} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}

function ItemEditor({ item, isNew, cats, src, addImage, onSave, onClose }: { item: MenuItem; isNew: boolean; cats: Category[]; onSave: (i: MenuItem) => void; onClose: () => void } & ImageProps) {
  const [f, setF] = useState<MenuItem>(item);
  const [price, setPrice] = useState(isNew ? "" : String(item.price));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const catImage = cats.find((c) => c.id === f.categoryId)?.image;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const path = await addImage(file, f.id);
      setF((v) => ({ ...v, image: path }));
    } catch {
      setErr("مقدرتش أقرا الصورة دي. جرّب صورة JPG أو PNG.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr("اكتب اسم الصنف.");
    if (price.trim() === "" || Number.isNaN(Number(price.replace(",", ".")))) return setErr("اكتب السعر بالأرقام.");
    onSave({ ...f, name: f.name.trim(), description: f.description.trim(), price: num(price) });
  };

  return (
    <div className="ad-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="ad-modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label={isNew ? "صنف جديد" : "تعديل صنف"}>
        <div className="ad-modal-head">
          <h2>{isNew ? "صنف جديد" : "تعديل الصنف"}</h2>
          <button type="button" className="ad-icon" onClick={onClose} aria-label="إغلاق">×</button>
        </div>

        <div className="ad-modal-body">
          <div className="ad-image-edit">
            <img src={src(f.image || catImage)} alt="" />
            <div>
              <button type="button" className="ad-btn ad-btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
                {busy ? "بيجهّز الصورة…" : f.image ? "غيّر الصورة" : "ضيف صورة"}
              </button>
              {f.image ? (
                <button type="button" className="ad-link" onClick={() => setF((v) => ({ ...v, image: "" }))}>شيل الصورة</button>
              ) : (
                <small className="ad-muted">من غير صورة هتظهر صورة القسم.</small>
              )}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
            </div>
          </div>

          <label className="ad-field">
            <span>اسم الصنف</span>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلاً: دبل سماش" autoFocus={isNew} />
          </label>
          <div className="ad-row">
            <label className="ad-field">
              <span>القسم</span>
              <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="ad-field ad-field-sm">
              <span>السعر (ج.م)</span>
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0" dir="ltr" />
            </label>
          </div>
          <label className="ad-field">
            <span>الوصف / المكونات</span>
            <textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="عيش بريوش - صوص نوفا - …" />
          </label>
          <div className="ad-switch-line">
            <Switch on={f.isAvailable} onChange={(v) => setF({ ...f, isAvailable: v })} label="متاح للطلب" />
            <span>{f.isAvailable ? "متاح للطلب" : "مخلص (هيظهر «غير متاح»)"}</span>
          </div>
          {err ? <p className="ad-error">{err}</p> : null}
        </div>

        <div className="ad-modal-foot">
          <button type="submit" className="ad-btn ad-btn-primary" disabled={busy}>{isNew ? "ضيف الصنف" : "حفظ"}</button>
          <button type="button" className="ad-btn ad-btn-ghost" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </div>
  );
}

/* ═════════════════════ categories ═════════════════════ */
function CategoriesTab({ menu, update, src, addImage }: TabProps & ImageProps) {
  const cats = [...menu.categories].sort((a, b) => a.displayOrder - b.displayOrder);
  const [busy, setBusy] = useState("");

  const set = (id: string, patch: Partial<Category>) => update((m) => ({ ...m, categories: m.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));

  const move = (id: string, dir: -1 | 1) =>
    update((m) => {
      const list = [...m.categories].sort((a, b) => a.displayOrder - b.displayOrder);
      const i = list.findIndex((c) => c.id === id);
      const j = i + dir;
      if (j < 0 || j >= list.length) return m;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...m, categories: list.map((c, k) => ({ ...c, displayOrder: k + 1 })) };
    });

  const add = () =>
    update((m) => ({ ...m, categories: [...m.categories, { id: uid("cat"), name: "قسم جديد", displayOrder: m.categories.length + 1, isActive: true, image: "" }] }));

  const remove = (c: Category) => {
    const n = menu.items.filter((i) => i.categoryId === c.id).length;
    if (n) return alert(`القسم ده فيه ${n} صنف. انقلهم لقسم تاني أو امسحهم الأول.`);
    if (confirm(`متأكد إنك عايز تمسح قسم «${c.name}»؟`))
      update((m) => ({ ...m, categories: m.categories.filter((x) => x.id !== c.id).sort((a, b) => a.displayOrder - b.displayOrder).map((x, k) => ({ ...x, displayOrder: k + 1 })) }));
  };

  const pick = async (c: Category, file?: File) => {
    if (!file) return;
    setBusy(c.id);
    try {
      set(c.id, { image: await addImage(file, c.id) });
    } catch {
      alert("مقدرتش أقرا الصورة دي. جرّب صورة JPG أو PNG.");
    } finally {
      setBusy("");
    }
  };

  return (
    <section>
      <div className="ad-toolbar">
        <p className="ad-muted ad-grow">الترتيب هنا هو ترتيب الأقسام في المنيو. القسم المخفي مش بيظهر للزباين.</p>
        <button type="button" className="ad-btn ad-btn-primary" onClick={add}>+ قسم جديد</button>
      </div>
      <ul className="ad-list ad-cats">
        {cats.map((c, k) => (
          <li key={c.id} className={c.isActive ? "" : "is-off"}>
            <label className="ad-thumb-pick" title="غيّر الصورة">
              <img className="ad-thumb" src={src(c.image)} alt="" />
              <span>{busy === c.id ? "…" : "تغيير"}</span>
              <input type="file" accept="image/*" hidden onChange={(e) => { pick(c, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <div className="ad-li-main">
              <input className="ad-inline" value={c.name} onChange={(e) => set(c.id, { name: e.target.value })} aria-label="اسم القسم" />
              <span>{menu.items.filter((i) => i.categoryId === c.id).length} صنف</span>
            </div>
            <label className="ad-switch-wrap">
              <Switch on={c.isActive} onChange={(v) => set(c.id, { isActive: v })} label={`إظهار ${c.name}`} />
              <small>{c.isActive ? "ظاهر" : "مخفي"}</small>
            </label>
            <div className="ad-li-actions">
              <button type="button" className="ad-icon" onClick={() => move(c.id, -1)} disabled={k === 0} aria-label="لفوق">↑</button>
              <button type="button" className="ad-icon" onClick={() => move(c.id, 1)} disabled={k === cats.length - 1} aria-label="لتحت">↓</button>
              <button type="button" className="ad-btn ad-btn-sm ad-btn-danger" onClick={() => remove(c)}>حذف</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ═════════════════════ builder ═════════════════════ */
function BuilderTab({ menu, update }: TabProps) {
  const b = menu.builder;
  const setB = (patch: Partial<MenuData["builder"]>) => update((m) => ({ ...m, builder: { ...m.builder, ...patch } }));
  const setLayer = (id: string, patch: Partial<MenuData["builder"]["layers"][number]>) => setB({ layers: b.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const setSide = (id: string, patch: Partial<MenuData["builder"]["sides"][number]>) => setB({ sides: b.sides.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  return (
    <section>
      <p className="ad-muted ad-pad-b">هنا بتعدّل أسعار وأسماء طبقات «اعمل البرجر بإيدك». الطبقة اللي تقفلها مش هتظهر للزباين.</p>
      <div className="ad-card">
        <h3>العيش (بييجي مع كل برجر)</h3>
        <div className="ad-row">
          <label className="ad-field">
            <span>الاسم</span>
            <input value={b.bunName} onChange={(e) => setB({ bunName: e.target.value })} />
          </label>
          <label className="ad-field ad-field-sm">
            <span>السعر (ج.م)</span>
            <NumInput value={b.bunPrice} onChange={(v) => setB({ bunPrice: v })} />
          </label>
        </div>
      </div>

      <div className="ad-card">
        <h3>الطبقات</h3>
        <div className="ad-table">
          {b.layers.map((l) => (
            <div key={l.id} className={`ad-tr${l.isAvailable ? "" : " is-off"}`}>
              <label className="ad-field">
                <span>الاسم</span>
                <input value={l.name} onChange={(e) => setLayer(l.id, { name: e.target.value })} />
              </label>
              <label className="ad-field ad-grow">
                <span>الوصف</span>
                <input value={l.note} onChange={(e) => setLayer(l.id, { note: e.target.value })} />
              </label>
              <label className="ad-field ad-field-sm">
                <span>السعر</span>
                <NumInput value={l.price} onChange={(v) => setLayer(l.id, { price: v })} />
              </label>
              <label className="ad-switch-wrap">
                <Switch on={l.isAvailable} onChange={(v) => setLayer(l.id, { isAvailable: v })} label={`${l.name} متاح`} />
                <small>{l.isAvailable ? "متاح" : "مقفول"}</small>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="ad-card">
        <h3>الإضافات جنب البرجر</h3>
        <div className="ad-table">
          {b.sides.map((s) => (
            <div key={s.id} className={`ad-tr${s.isAvailable ? "" : " is-off"}`}>
              <label className="ad-field ad-grow">
                <span>الاسم</span>
                <input value={s.name} onChange={(e) => setSide(s.id, { name: e.target.value })} />
              </label>
              <label className="ad-field ad-field-sm">
                <span>السعر</span>
                <NumInput value={s.price} onChange={(v) => setSide(s.id, { price: v })} />
              </label>
              <label className="ad-switch-wrap">
                <Switch on={s.isAvailable} onChange={(v) => setSide(s.id, { isAvailable: v })} label={`${s.name} متاح`} />
                <small>{s.isAvailable ? "متاح" : "مقفول"}</small>
              </label>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═════════════════════ restaurant ═════════════════════ */
function RestaurantTab({ menu, update }: TabProps) {
  const r = menu.restaurant;
  const set = (patch: Partial<MenuData["restaurant"]>) => update((m) => ({ ...m, restaurant: { ...m.restaurant, ...patch } }));
  const phoneOk = /^01[0125]\d{8}$/.test(r.phone.replace(/\s/g, ""));

  return (
    <section>
      <div className="ad-card">
        <div className={`ad-open${r.isAvailable ? " is-on" : ""}`}>
          <Switch on={r.isAvailable} onChange={(v) => set({ isAvailable: v })} label="المطعم بيستقبل طلبات" />
          <div>
            <b>{r.isAvailable ? "المطعم فاتح وبيستقبل طلبات" : "المطعم مقفول"}</b>
            <span>{r.isAvailable ? "الزباين يقدروا يطلبوا عادي." : "هيظهر للزباين إن المطعم مقفول وزرار الطلب هيتقفل."}</span>
          </div>
        </div>
      </div>
      <div className="ad-card">
        <h3>بيانات المطعم</h3>
        <label className="ad-field">
          <span>اسم المطعم</span>
          <input value={r.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="ad-field">
          <span>رقم الموبايل / واتساب (الطلبات بتوصل عليه)</span>
          <input value={r.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" />
          {!phoneOk ? <em className="ad-error">الرقم لازم يكون 11 رقم ويبدأ بـ 01</em> : null}
        </label>
        <label className="ad-field">
          <span>العنوان (اختياري)</span>
          <input value={r.address} onChange={(e) => set({ address: e.target.value })} placeholder="المدينة، الشارع…" />
        </label>
        <label className="ad-field">
          <span>مواعيد العمل (اختياري)</span>
          <input value={r.hours} onChange={(e) => set({ hours: e.target.value })} placeholder="مثلاً: يومياً من 12 الظهر لـ 2 بالليل" />
        </label>
        <label className="ad-field">
          <span>ملاحظة التوصيل (بتظهر في السلة)</span>
          <input value={r.deliveryNote} onChange={(e) => set({ deliveryNote: e.target.value })} placeholder="رسوم التوصيل بتتحدد حسب المنطقة." />
        </label>
      </div>
    </section>
  );
}

/* ═════════════════════ backup ═════════════════════ */
function BackupTab({ menu, setDraft, reload }: { menu: MenuData; setDraft: (m: MenuData) => void; reload: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(menu, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nova-menu-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as MenuData;
      if (!data.restaurant || !Array.isArray(data.categories) || !Array.isArray(data.items)) throw new Error();
      if (confirm("ده هيستبدل المنيو الحالي بالنسخة اللي في الملف (ولسه محتاج تدوس «نشر»). تكمل؟")) setDraft(data);
    } catch {
      alert("الملف ده مش نسخة منيو صحيحة.");
    }
  };

  return (
    <section className="ad-backup">
      <div className="ad-card">
        <h3>تحميل نسخة احتياطية</h3>
        <p className="ad-muted">بينزّل ملف فيه كل المنيو (الأصناف والأسعار والأقسام). احتفظ بيه في مكان آمن.</p>
        <button type="button" className="ad-btn ad-btn-primary" onClick={download}>تحميل النسخة</button>
      </div>
      <div className="ad-card">
        <h3>استرجاع نسخة</h3>
        <p className="ad-muted">ارفع ملف نسخة قديمة عشان ترجع المنيو زي ما كان. التعديل مش هيتنشر غير لما تدوس «نشر التعديلات».</p>
        <button type="button" className="ad-btn" onClick={() => fileRef.current?.click()}>اختار ملف</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
      </div>
      <div className="ad-card">
        <h3>تحديث آخر نسخة منشورة</h3>
        <p className="ad-muted">بيجيب آخر نسخة منشورة (مفيد لو حد تاني عدّل من جهاز تاني).</p>
        <button type="button" className="ad-btn" onClick={reload}>تحديث</button>
      </div>
    </section>
  );
}

/* ═════════════════════ small parts ═════════════════════ */
function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`ad-switch${on ? " is-on" : ""}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function NumInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText((t) => (num(t) === value ? t : String(value)));
  }, [value]);
  return (
    <input
      value={text}
      inputMode="decimal"
      dir="ltr"
      onChange={(e) => {
        setText(e.target.value);
        onChange(num(e.target.value));
      }}
    />
  );
}

