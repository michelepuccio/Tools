// Sales Score: punti di oggi verso l'obiettivo, tap per visite, chiamate, WhatsApp, email, e quattro spunte del giorno (sport, meditazione, affetti, studiare).
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const P = (light, dark) => ({ light, dark });
const GREEN = "#21D07A", DARKINK = "#04140B";
const TYPES = [
  { k: "visit", n: "Visita", p: 10, icon: "map-pin" },
  { k: "call", n: "Chiamata", p: 5, icon: "phone" },
  { k: "wa", n: "WhatsApp", p: 3, icon: "chat-circle" },
  { k: "mail", n: "Email", p: 2, icon: "envelope" },
];
const HABITS = [{ k: "sport", n: "Sport", icon: "barbell" }, { k: "med", n: "Meditazione", icon: "flower-lotus" }, { k: "love", n: "Affetti", icon: "heart" }, { k: "study", n: "Studiare", icon: "book-open" }];
const key = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));

// from start.js, as they are
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const INK = "#FFFFFF", GROUND = "#0B0C0E", WELL = "#1C1F24", TRACK = "#FFFFFF33";
const { t, second, main, root } = system({ ground: GROUND, well: WELL, ink: INK, gray: "#FFFFFFB3", accent: GREEN, muted: "#FFFFFF8C" });

const dayLog = (ctx, k) => ctx.state.log[k] ?? { p: 0 };
const todayLog = ctx => dayLog(ctx, key(ctx.now, ctx.timeZone));
const goalOf = ctx => Math.max(5, settingsOf(ctx).dailyGoal || 40);

widget = {
  layout: 2,
  settings: {
    dailyGoal: { title: "Obiettivo giornaliero", type: "number", min: 5, max: 500, step: 5, default: 40 },
    showStreak: { title: "Mostra serie", type: "toggle", default: true },
  },
  initialState: { log: {}, undo: [], undoDay: "" },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    add(ctx, a) {
      const s = ctx.state, k = key(ctx.now, ctx.timeZone), ty = TYPES.find(x => x.k === a?.t); if (!ty) return;
      const d = { ...dayLog(ctx, k) }; d.p = (d.p || 0) + ty.p; d[ty.k] = (d[ty.k] || 0) + 1;
      s.log = Object.fromEntries([...Object.entries(s.log).filter(([x]) => x !== k).slice(-39), [k, d]]);
      if (s.undoDay !== k) { s.undoDay = k; s.undo = []; }
      s.undo = [...s.undo.slice(-19), ty.k];
    },
    undo(ctx) {
      const s = ctx.state, k = key(ctx.now, ctx.timeZone); if (s.undoDay !== k || !s.undo.length) return;
      const ty = TYPES.find(x => x.k === s.undo[s.undo.length - 1]); s.undo = s.undo.slice(0, -1);
      const d = { ...dayLog(ctx, k) }; d.p = Math.max(0, (d.p || 0) - ty.p); d[ty.k] = Math.max(0, (d[ty.k] || 0) - 1);
      s.log = { ...s.log, [k]: d };
    },
    habit(ctx, a) {
      const s = ctx.state, k = key(ctx.now, ctx.timeZone), h = HABITS.find(x => x.k === a?.k); if (!h) return;
      const d = { ...dayLog(ctx, k) }; d[h.k] = !d[h.k];
      s.log = Object.fromEntries([...Object.entries(s.log).filter(([x]) => x !== k).slice(-39), [k, d]]);
    },
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, g = goalOf(ctx), d = todayLog(ctx), n = d.p || 0;
    const share = Math.min(1, n / g), done = n >= g, left = done ? "Centrato" : "Mancano " + (g - n) + " pt";
    const today = dayOf(ctx.now, ctx.timeZone), past = i => dayLog(ctx, key(ctx.now - i * DAY, ctx.timeZone));
    const run = streak(day => { const v = ctx.state.log[sayKey(day)]; return v && v.p > 0 ? true : undefined; }, today);
    const canUndo = ctx.state.undoDay === key(ctx.now, ctx.timeZone) && ctx.state.undo.length > 0;
    const showRun = settingsOf(ctx).showStreak;
    const gap = Spacer({ minLength: 8 });

    const ring = (dm, w, ...mid) => ZStack({ width: dm, height: dm, label: n + " punti su " + g },
      Circle({ stroke: TRACK, lineWidth: w, width: dm - w, height: dm - w }),
      share > 0 ? Circle({ trim: [0, share], stroke: GREEN, lineWidth: w, lineCap: "round", rotation: -90, width: dm - w, height: dm - w, accentable: true }) : null, mid);
    const dial = dm => ring(dm, Math.round(dm * 0.1), VStack({ spacing: 0 }, t(n, dm >= 120 ? 48 : 34, "bold", { contentTransition: "numericText", accentable: true }), second("di " + g + " pt", 15)));
    const undo = side => Button({ action: "undo", hidden: !canUndo }, Icon("arrow-bend-up-left", { label: "Annulla ultimo tap", font: 17, weight: "semibold", color: INK, width: side, height: side, border: { color: "#FFFFFF33", width: 1 }, clip: "circle" }));
    const tileBtn = ty => Button({ action: "add", args: { t: ty.k } }, VStack({ spacing: 2, maxWidth: "infinity", height: 40, background: WELL, cornerRadius: 12, label: ty.n + ", più " + ty.p + " punti" },
      Icon(ty.icon, { font: 17, weight: "semibold", color: GREEN })));
    const rowBtn = ty => Button({ action: "add", args: { t: ty.k } }, HStack({ spacing: 6, maxWidth: "infinity", height: 40, padding: { horizontal: 12 }, background: WELL, cornerRadius: 12 },
      Icon(ty.icon, { font: 17, weight: "semibold", color: GREEN }), t(ty.n, 13, "semibold"), Spacer({ minLength: 0 })));
    const sales = words => words
      ? VStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4 } }, HStack({ spacing: 8 }, rowBtn(TYPES[0]), rowBtn(TYPES[1])), HStack({ spacing: 8 }, rowBtn(TYPES[2]), rowBtn(TYPES[3])))
      : HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4 } }, TYPES.map(tileBtn));
    const habit = (h, words, side) => { const on = !!d[h.k]; return Button({ action: "habit", args: { k: h.k } }, HStack({ spacing: 6, height: side, maxWidth: words ? "infinity" : side, padding: words ? { leading: 12, trailing: 16 } : 0, background: on ? GREEN : WELL, cornerRadius: side / 2, label: words ? undefined : h.n + (on ? ", fatto" : ", da fare") },
      Icon(on ? "check-circle" : h.icon, { font: 17, weight: "semibold", style: on ? "fill" : undefined, color: on ? DARKINK : INK, label: words ? (on ? "Fatto" : "Da fare") : undefined }), words ? t(h.n, 13, "semibold", { color: on ? DARKINK : INK }) : null)); };
    const habitsRow = (side, words) => words
      ? VStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, HStack({ spacing: 8 }, habit(HABITS[0], true, side), habit(HABITS[1], true, side)), HStack({ spacing: 8 }, habit(HABITS[2], true, side), habit(HABITS[3], true, side)))
      : HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, HABITS.map(h => habit(h, false, side)));
    const say = () => HStack({ spacing: 8, align: "top" }, VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" },
      second("Punti oggi"), t(left, 15, "semibold", { contentTransition: "numericText" }),
      showRun ? second(run === 1 ? "1 giorno di fila" : run + " giorni di fila", 15) : null), HStack({ margin: { top: -4, trailing: -4 } }, undo(32)));
    const week = (h) => HStack({ spacing: 0, maxWidth: "infinity" }, [6, 5, 4, 3, 2, 1, 0].map(i => {
      const v = past(i).p || 0, max = Math.max(g, ...[0, 1, 2, 3, 4, 5, 6].map(j => past(j).p || 0)), bw = 14;
      return [VStack({ spacing: 4 }, ZStack({ align: "bottom", width: bw, height: h }, Capsule({ fill: v > 0 || i === 0 ? GREEN : TRACK, width: bw, height: Math.max(bw, v / max * h) })),
        (i === 0 ? t : second)(sayDay(today - i, ctx.locale, { weekday: "narrow" }), 13, ...(i === 0 ? ["semibold"] : []), { fixedSize: true, label: sayDay(today - i, ctx.locale, { weekday: "long" }) + ", " + v + " punti" })), i ? Spacer({ minLength: 0 }) : null];
    }));
    const days14 = Array.from({ length: 14 }, (_, i) => past(13 - i));
    const dotsRow = (label, data) => HStack({ spacing: 12, maxWidth: "infinity" }, second(label, 13, { width: 96, frameAlign: "leading" }),
      Dots({ data, columns: 14, gap: 0.3, color: GREEN, empty: TRACK, today: 13, maxWidth: "infinity" }));
    const history = () => VStack({ align: "leading", spacing: 10, maxWidth: "infinity" }, t("Ultimi 14 giorni", 15, "semibold"),
      dotsRow("Obiettivo", days14.map(x => Math.min(1, (x.p || 0) / g))), HABITS.map(h => dotsRow(h.n, days14.map(x => (x[h.k] ? 1 : 0)))));
    const card = { ...root, spacing: 0, align: "leading" };

    if (f === "small") return VStack(card,
      HStack({ spacing: 8, align: "top" }, VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        second("Punti oggi", 13), t(n, 34, "bold", { contentTransition: "numericText", accentable: true }), second("su " + g, 13)), ring(34, 6)),
      gap, HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, main("+10", "add", { t: "visit" }, { icon: "map-pin", maxWidth: "infinity", padding: { horizontal: 8 }, label: "Visita, più 10 punti" }), undo(36)));
    if (f === "medium") return HStack({ ...card, spacing: 16, align: "center" }, HStack({ margin: { vertical: -4, leading: -4 } }, dial(H - 32)),
      VStack({ spacing: 8, ...FULL, align: "leading" }, HStack({ spacing: 8 }, t(left, 15, "semibold", { contentTransition: "numericText", maxWidth: "infinity", frameAlign: "leading" }), HStack({ margin: { top: -4, trailing: -4 } }, undo(32))), sales(false), Spacer({ minLength: 0 }), habitsRow(32, false)));
    if (f === "extraWide") return HStack({ ...card, spacing: 32, align: "top" },
      VStack({ spacing: 0, ...FULL, align: "leading" }, HStack({ spacing: 20 }, dial(104), say()), gap, sales(true), Spacer({ minLength: 8 }), habitsRow(40, true)),
      VStack({ spacing: 0, ...FULL, align: "leading" }, t("Settimana", 15, "semibold"), Spacer({ minLength: 8 }), week(64), gap, history()));
    const big = f === "extraLarge";
    return VStack(card,
      HStack({ spacing: 20 }, dial(big ? 112 : 104), say()), gap,
      big ? [history(), gap] : null,
      sales(true), Spacer({ minLength: 8 }), habitsRow(40, true));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(todayLog(ctx).p || 0, goalOf(ctx)), max: goalOf(ctx), valueLabel: String(todayLog(ctx).p || 0), label: "Punti", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Sales Score", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text((todayLog(ctx).p || 0) + " di " + goalOf(ctx) + " pt oggi", { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: Math.min(todayLog(ctx).p || 0, goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => Text((todayLog(ctx).p || 0) + " di " + goalOf(ctx) + " pt oggi", { lineLimit: 1, minScale: 0.6 }),
  },
  control: ctx => ({ title: "Visita +10", value: (todayLog(ctx).p || 0) + " di " + goalOf(ctx) + " pt", icon: "briefcase", action: "add", args: { t: "visit" } }),
  leftOut: { small: ["habit"] },
};
function sayKey(day) { const p = partsOf(day); return p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(p.n).padStart(2, "0"); }
