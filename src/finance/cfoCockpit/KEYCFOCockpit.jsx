import React, { useState, useMemo, useEffect } from "react";
import {
  LayoutDashboard,
  Wallet,
  Megaphone,
  Filter,
  Kanban,
  Bot,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  Eye,
  EyeOff,
  X,
  Plus,
  Sparkles,
  Check,
  Trash2,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  History,
  ShieldCheck,
  RotateCcw,
  AlertTriangle,
  XCircle,
  Search,
  MoreHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  Sprout,
  User,
  Calendar
} from "lucide-react";

/* =====================================================================
   KEY OS · CFO & RNP COCKPIT (ПАЛИТРА KEY OS v46.8 + ПОЛНЫЙ АУДИТ P0–P3)
   Финальный релиз (Этап 3.3):
   - UX-510: Замкнутый цикл РНП («Было → Сейчас» в карточках Канбана + индикация выхода на план)
   - UX-511: Журнал изменений (Audit Log: кто, когда и какую метрику/сделку изменил)
   - UX-604: Маскирование персональных данных клиентов (152-ФЗ) в реестре ДДУ
   - UX-310: Автосохранение сделок, задач, кастомных фактов и журнала в localStorage + сброс к эталону
   Правки P0 повторного аудита (F1 дебиторка вне периода, F2 возраст акта от даты, F5 ФИО не в хранилище). Этап 3, шаги E–G: боковая панель метрики, воронка, водопад, история и динамика. Этап 2, шаги A–D (матрица, реестр ДДУ, шапка, Канбан): новая «Сводка», «Деньги на 14 дней». Этап 1 (пп. 1–11 + метка ДЕМО): CONFIG, период по датам сделок (без ×3/×12), УСН «доходы минус расходы» по поступлению, график выплат брокерам (ДДУ + 14 дн.)
   ===================================================================== */

const C = {
  bg: "#0F1219",
  appBg: "#0B0E14",
  surface: "rgba(28,32,43,0.72)",
  surfaceRaised: "rgba(39,44,58,0.62)",
  border: "rgba(255,255,255,0.085)",
  hairline: "rgba(255,255,255,0.065)",
  textPrimary: "#EEEFF3",
  textSecondary: "#AAB2C7",
  textTertiary: "#939CB4",
  brass: "#C9A227",
  brassSoft: "rgba(201,162,39,0.16)",
  // Янтарный: статус «предупреждение» (золотой остаётся брендом, CTA и «ключевым рычагом»)
  amber: "#E8893A",
  amberSoft: "rgba(232,137,58,0.16)",
  red: "#E2574C",
  redSoft: "rgba(226,87,76,0.16)",
  green: "#4FA97D",
  greenSoft: "rgba(79,169,125,0.16)",
  blue: "#5B8DEF",
  blueSoft: "rgba(91,141,239,0.16)"
};

const NORMS = {
  grossRevenue: { goal: 3150000, plan: 2800000 },
  netProfit: { goal: 980000, plan: 850000 },
  marginPct: { goal: 32.0, plan: 30.0 },
  cashIn: { goal: 2800000, plan: 2450000 },
  cpql: { goal: 2400, plan: 3000 },
  cpl: { goal: 1600, plan: 2000 },
  adBudget: { goal: 450000, plan: 470000 },
  leads: { goal: 260, plan: 235 },
  carouselPct: { goal: 85.0, plan: 75.0 },
  slaMin: { goal: 1.8, plan: 3.0 },
  crQualPct: { goal: 60.0, plan: 55.0 },
  crShowPct: { goal: 40.0, plan: 35.0 },
  crBookPct: { goal: 30.0, plan: 26.0 },
  crDealFromBookPct: { goal: 75.0, plan: 67.0 }
};

/* =====================================================================
   CONFIG: все зашитые параметры расчётов в одном месте
   ===================================================================== */
const CONFIG = {
  // null = реальная сегодняшняя дата. Для демо можно зафиксировать, например, "2026-10-29"
  asOf: null,
  // Налог УСН «доходы минус расходы». Ставка НЕ ПОДТВЕРЖДЕНА (база 15%, регионально 5–15%)
  usnRate: 0.15,
  usnRateConfirmed: false,
  aggregatorRate: 0.024,
  opexMonthly: 135000,
  creditMonthly: 74300,
  // Что из кредитного платежа признаётся расходом для УСН: "full" | "interest" | "none". Уточнить у бухгалтера
  creditDeductMode: "full",
  // Нужен, только если creditDeductMode === "interest" (сумма процентов в месяц, ₽)
  creditInterestMonthly: null,
  // Срок выплаты брокеру = дата ДДУ + N дней (независимо от оплаты акта застройщиком)
  payoutDelayDays: 14,
  // Акт считается просроченным, если ждёт оплаты дольше N дней
  overdueDays: 15,
  // true: в расходы УСН идут только выплаты, отмеченные как «выплачена»; false: ещё и те, у которых срок наступил
  taxCountsPayoutOnlyWhenPaid: true,
  // Норма неснижаемого остатка на депозите, ₽ (это норма, а не остаток: реальный остаток придёт из интеграции с банком)
  depositFloor: 800000,
  // Единые пороги статуса по % плана: «в плане» ≥ ok, «риск» ≥ warn, ниже — «отставание».
  // Предложение из плана (100 / 90) не утверждено, поэтому оставлены действующие 95 / 85
  status: { ok: 95, warn: 85 },
  // «Деньги на N дней»
  forecastDays: 14,
  // День месяца платежа. null = дата не задана, платёж показывается строкой «без даты» вне прогноза по дням
  opexPayDay: null,
  creditPayDay: null,
  // Допущение: вероятность оплаты акта по возрасту ожидания (подтвердить)
  collect: [
    { maxDays: 7, p: 0.9 },
    { maxDays: 15, p: 0.7 },
    { maxDays: Infinity, p: 0.4 }
  ]
};

const MONTHS_SHORT_RU = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const MONTHS_RU = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const DAY_MS = 86400000;
const pad2 = (n) => String(n).padStart(2, "0");

function toISODate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseISODate(str) {
  const [y, m, d] = String(str).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function getToday() {
  const base = CONFIG.asOf ? parseISODate(CONFIG.asOf) : new Date();
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}
function addDays(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function daysBetween(a, b) {
  return Math.round((b - a) / DAY_MS);
}
function fmtDM(d) {
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
}
function fmtDMY(d) {
  return `${fmtDM(d)}.${d.getFullYear()}`;
}
function pctLabel(x) {
  return `${String(Math.round(x * 1000) / 10).replace(".", ",")}%`;
}
// Срок задачи хранится датой ГГГГ-ММ-ДД. Старый формат «дд.мм» читается как дата текущего года
function parseTaskDue(due) {
  if (!due) return null;
  const str = String(due).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return parseISODate(str);
  const m = str.match(/^(\d{1,2})\.(\d{1,2})$/);
  if (m) return new Date(getToday().getFullYear(), Number(m[2]) - 1, Number(m[1]));
  return null;
}
function taskDueInfo(task, today) {
  const d = parseTaskDue(task.due);
  if (!d) return { label: "без срока", state: "none" };
  if (task.col === "completed") return { label: fmtDM(d), state: "done" };
  const diff = daysBetween(today, d);
  if (diff < 0) return { label: fmtDM(d), state: "late", days: -diff };
  if (diff === 0) return { label: "сегодня", state: "today" };
  return { label: fmtDM(d), state: "ok" };
}

/* =====================================================================
   HISTORY: помесячные значения метрик по ВСЕМ каналам (для «к прошлому периоду», трендов и спарклайнов).
   Пока пусто: истории в данных нет. Формат: ключ = месяц ГГГГ-ММ, значение = объект { id метрики: число }.
   Числа те же, что в «Факте» метрики. Пример (НЕ реальные данные, не раскомментировать без замены):
   // "2026-09": { f1: 0, f2: 0, f4: 0, m1: 0, c1: 0 }
   ===================================================================== */
const HISTORY = {};

function prevMonthKey(key) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function monthShort(key) {
  return MONTHS_SHORT_RU[Number(key.split("-")[1]) - 1];
}
// Изменение метрики относительно базы (прошлый месяц): в единицах метрики, п.п. для долей и в %
function describeChange(row, base) {
  const change = row.factVal - base;
  const isPct = String(row.fmt(row.factVal)).trim().endsWith("%");
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  const abs = String(row.fmt(Math.abs(change)));
  return {
    text: change === 0 ? "без изменений" : isPct ? `${sign}${abs.replace(/%$/, "")} п.п.` : `${sign}${abs}`,
    pct: !isPct && base !== 0 && change !== 0 ? `${sign}${Math.abs(Math.round((change / Math.abs(base)) * 100))}%` : "",
    good: row.direction === "higher" ? change >= 0 : change <= 0,
    up: change > 0,
    zero: change === 0
  };
}
function Sparkline({ values, color, label, height = 44 }) {
  if (!values || values.length < 2) return null;
  const W = 240;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [pad + (i / (values.length - 1)) * (W - 2 * pad), height - pad - ((v - min) / span) * (height - 2 * pad)]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={label}>
      <polyline points={pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} />
    </svg>
  );
}

// Восстановление сделки из localStorage. ФИО в хранилище лежит только в маске (152-ФЗ):
// у демо-сделок полное имя берётся из кода, у добавленных вручную остаётся маска
function restoreDeal(d) {
  const init = INITIAL_DEALS.find(x => x.id === d.id);
  const masked = init ? formatClientPII(init.client, true) : null;
  return {
    ...d,
    client: init && (d.client === masked || d.client === init.client) ? init.client : d.client,
    actDate: d.actDate || (init && init.actDate) || d.date
  };
}

// Возраст неоплаченного акта в днях: от даты акта (actDate, иначе даты ДДУ) до сегодня. У оплаченного ожидания нет
function getDealAge(deal) {
  if (deal.status === "paid") return 0;
  const base = deal.actDate || deal.date;
  if (!base) return 0;
  return Math.max(0, daysBetween(parseISODate(base), getToday()));
}

// Допущение: поле deal.date = дата подписания ДДУ
function getPayoutInfo(deal, today) {
  if (deal.brokerPayout === null || deal.brokerPayout === undefined) return { due: null, status: "unavailable" };
  const due = addDays(parseISODate(deal.date), CONFIG.payoutDelayDays);
  const status = deal.payoutPaid ? "paid" : due <= today ? "due" : "planned";
  return { due, status };
}

function statusLevel(pct) {
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return "none";
  return pct >= CONFIG.status.ok ? "ok" : pct >= CONFIG.status.warn ? "warn" : "bad";
}
function statusColor(pct) {
  const l = statusLevel(pct);
  return l === "ok" ? C.green : l === "warn" ? C.amber : l === "none" ? C.textTertiary : C.red;
}
function statusBg(pct) {
  const l = statusLevel(pct);
  return l === "ok" ? C.greenSoft : l === "warn" ? C.amberSoft : l === "none" ? "rgba(255,255,255,0.05)" : C.redSoft;
}
function heroStatus(pct) {
  const l = statusLevel(pct);
  return l === "ok" ? "positive" : l === "warn" ? "warning" : l === "none" ? "neutral" : "danger";
}
function statusWord(pct) {
  const l = statusLevel(pct);
  return l === "ok" ? "В плане" : l === "warn" ? "Риск" : l === "none" ? "Не оценивается" : "Отставание";
}
// Шкала с отметками: заливка = факт, белая отметка = план, золотая = цель. Работает и для «меньше — лучше»
function MetricScale({ row, height = 8 }) {
  if (row.factVal === null) return <div className="text-xs py-2" style={{ color: C.textTertiary }}>Нет данных за период</div>;
  if (row.planPct === null) return <div className="text-xs py-2" style={{ color: C.textTertiary }}>План не утверждён — шкала не применяется</div>;
  const maxV = Math.max(row.factVal, row.planVal, row.goalVal || 0, 1) * 1.08;
  const pos = (v) => `${Math.max(0, Math.min(100, (v / maxV) * 100))}%`;
  const col = statusColor(row.planPct);
  return (
    <div className="relative w-full" style={{ height: height + 8 }} role="img" aria-label={`Факт ${row.factText}, план ${row.planText}, цель ${row.goalText}`}>
      <div className="absolute left-0 right-0 rounded-full" style={{ top: 4, height, backgroundColor: "rgba(255,255,255,0.07)" }} />
      <div className="absolute left-0 rounded-full transition-all duration-500" style={{ top: 4, height, width: pos(Math.max(row.factVal, 0)), backgroundColor: col }} />
      <div className="absolute" title={`План ${row.planText}`} style={{ left: pos(row.planVal), top: 0, width: 2, height: height + 8, backgroundColor: C.textPrimary, transform: "translateX(-1px)" }} />
      <div className="absolute" title={`Цель ${row.goalText}`} style={{ left: pos(row.goalVal), top: 0, width: 2, height: height + 8, backgroundColor: C.brass, transform: "translateX(-1px)" }} />
    </div>
  );
}

function SliceTable({ slice }) {
  return (
    <div className="space-y-1.5">
      <div className="rounded-2xl overflow-x-auto" style={{ border: `1px solid ${C.border}` }}>
        <table className="w-full text-xs tabular-nums border-collapse">
          <thead>
            <tr style={{ backgroundColor: "rgba(255,255,255,0.03)", color: C.textTertiary }}>
              {slice.headers.map((h, i) => (
                <th key={i} className={`py-2 px-3 font-bold ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.rows.map((r, ri) => (
              <tr key={ri} style={{ borderTop: `1px solid ${C.hairline}` }}>
                {r.cells.map((cell, ci) => (
                  <td
                    key={ci}
                    className={`py-2 px-3 ${ci === 0 ? "text-left" : "text-right"} ${ci === r.cells.length - 1 ? "font-bold" : ""}`}
                    style={{ color: ci === r.cells.length - 1 && r.bad ? C.red : ci === 0 ? C.textPrimary : C.textSecondary }}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {slice.note && <div className="text-xs" style={{ color: C.textTertiary }}>{slice.note}</div>}
    </div>
  );
}

// Значок статуса вместо стрелок: стрелки зарезервированы под динамику к прошлому периоду (данных истории пока нет)
function StatusIcon({ pct, size = 12 }) {
  const l = statusLevel(pct);
  if (l === "none") return <span className="text-xs" aria-label="Не оценивается">—</span>;
  if (l === "ok") return <CheckCircle2 size={size} />;
  if (l === "warn") return <AlertTriangle size={size} />;
  return <XCircle size={size} />;
}

// Метрики, которые не зависят от фильтра канала (SLA и КЭВ брокеров не разбиты по каналам)
const CHANNEL_UNAWARE_IDS = ["c1", "c2"];

// Тип суммы в задаче: потери (оценка), замороженные деньги, затраты
const LOSS_KIND_LABEL = { loss: "Потери (оценка)", frozen: "Заморожено", cost: "Затраты" };
function getLossKind(task) {
  if (task.lossKind && LOSS_KIND_LABEL[task.lossKind]) return task.lossKind;
  if (task.dealId) return "frozen";
  if (/перерасход/i.test(task.loss || "")) return "cost";
  return "loss";
}

const INITIAL_DEALS = [
  { id: "DEAL-101", date: "2026-10-03", client: "Иван Смирнов", project: "Клубный дом K15", brokerName: "Алексей М.", channelId: "yandex_search", effectivePct: 35, price: 14200000, grossComm: 397600, brokerPayout: 139160, status: "paid" },
  { id: "DEAL-102", date: "2026-10-06", client: "Мария Ковалёва", project: "ЖК Центральный", brokerName: "Елена К.", channelId: "yandex_rsya", effectivePct: 30, price: 11500000, grossComm: 345000, brokerPayout: 103500, status: "pending", actDate: "2026-10-07" },
  { id: "DEAL-103", date: "2026-10-09", client: "Артур Попов", project: "Клубный дом K15", brokerName: "Дмитрий В.", channelId: "yandex_search", effectivePct: 35, price: 16800000, grossComm: 470400, brokerPayout: 164640, status: "paid" },
  { id: "DEAL-104", date: "2026-10-12", client: "Ольга Власова", project: "ЖК у Парка", brokerName: "Максим Р.", channelId: "tg_ads", effectivePct: 30, price: 10500000, grossComm: 294000, brokerPayout: 88200, status: "paid" },
  { id: "DEAL-105", date: "2026-10-15", client: "Сергей Новиков", project: "ЖК Джокер", brokerName: "Алексей М.", channelId: "yandex_search", effectivePct: 35, price: 12000000, grossComm: 420000, brokerPayout: 147000, status: "paid" },
  { id: "DEAL-106", date: "2026-10-18", client: "Анна Титова", project: "Клубный дом K15", brokerName: "Дмитрий В.", channelId: "yandex_search", effectivePct: 35, price: 13200000, grossComm: 369600, brokerPayout: 129360, status: "paid" },
  { id: "DEAL-107", date: "2026-10-20", client: "Павел Дорохов", project: "ЖК Центральный", brokerName: "Елена К.", channelId: "yandex_rsya", effectivePct: 30, price: 11000000, grossComm: 330000, brokerPayout: 99000, status: "paid" },
  { id: "DEAL-108", date: "2026-10-22", client: "Виктор Громов", project: "Клубный дом K15", brokerName: "Алексей М.", channelId: "tg_ads", effectivePct: 35, price: 13500000, grossComm: 378000, brokerPayout: 132300, status: "pending", actDate: "2026-10-22" }
];

const INITIAL_TASKS = [
  { id: "t1", metricId: "c2", baselineText: "2.8 мин", baseline: { value: 2.8, text: "2.8 мин", periodKey: "2026-10", periodLabel: "Октябрь 2026 (MTD)", channelId: "all", channelName: "Все каналы" }, lossKind: "loss", col: "todo", title: "Поднять скорость звонка брокера Елены К. до SLA ≤ 3 мин", metric: "SLA первого звонка", owner: "РОП / Елена К.", due: "27.10", lossRub: 175000, loss: "Упущено 2 показа = -175 000 ₽", priority: "high" },
  { id: "t2", metricId: "f4", baselineText: "2 281 600 ₽", baseline: { value: 2281600, text: "2 281 600 ₽", periodKey: "2026-10", periodLabel: "Октябрь 2026 (MTD)", channelId: "all", channelName: "Все каналы" }, lossKind: "frozen", dealId: "DEAL-102", col: "in_progress", title: "Дожать оплату просроченного акта ДДУ DEAL-102 (17 дней ожидания)", metric: "Поступившая выручка (ДДС)", owner: "Координатор", due: "25.10", lossRub: 345000, loss: "Заморожено в дебиторке 345 000 ₽", priority: "critical" },
  { id: "t3", metricId: "m1", baselineText: "3 643 ₽", baseline: { value: 3643, text: "3 643 ₽", periodKey: "2026-10", periodLabel: "Октябрь 2026 (MTD)", channelId: "all", channelName: "Все каналы" }, lossKind: "cost", col: "todo", title: "Проверить креативы VK Лид-формы (CPQL 11 750 ₽ на малой выборке n=4)", metric: "Цена квал-лида (CPQL)", owner: "Директолог", due: "28.10", lossRub: 29000, loss: "Перерасход 29 000 ₽", priority: "medium" }
];

const INITIAL_AUDIT = [
  { id: "a1", time: "24.10 · 09:15", actor: "ДЕМО · запись-образец", action: "Образец записи: отмечено 6 оплаченных актов ДДУ на 2 281 600 ₽" },
  { id: "a2", time: "24.10 · 09:20", actor: "ДЕМО · запись-образец", action: "Образец записи: просрочка акта DEAL-102 (17 дней ожидания > нормы 15 дн.)" }
];

const STORAGE_KEY = "key_cfo_cockpit_state_v3";

function loadSavedState(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed[key] !== undefined ? parsed[key] : fallback;
  } catch {
    return fallback;
  }
}

// Маскирование ФИО клиента по 152-ФЗ (UX-604)
function formatClientPII(fullName, masked) {
  const clean = String(fullName || "").trim();
  if (!masked || !clean) return clean;
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return `${parts[0].slice(0, 2)}***`;
  return `${parts[0]} ${parts[1][0]}. ***`;
}

function buildMetricRow({
  id, name, sub, goalVal, planVal, factVal, formatFn,
  direction = "higher", isKey = false, manualAllowed = false, isManual = false
}) {
  const hasFact = factVal !== null && factVal !== undefined && Number.isFinite(Number(factVal));
  const hasPlan = planVal !== null && planVal !== undefined && Number.isFinite(Number(planVal)) && Number(planVal) > 0;
  const hasGoal = goalVal !== null && goalVal !== undefined && Number.isFinite(Number(goalVal)) && Number(goalVal) > 0;
  const safeFact = hasFact ? Number(factVal) : 0;
  const safePlan = hasPlan ? Number(planVal) : 0;
  const safeGoal = hasGoal ? Number(goalVal) : 0;
  let planPct = null;
  let goalPct = null;
  if (hasFact && hasPlan) planPct = direction === "higher" ? Math.round((safeFact / safePlan) * 100) : safeFact > 0 ? Math.round((safePlan / safeFact) * 100) : 0;
  if (hasFact && hasGoal) goalPct = direction === "higher" ? Math.round((safeFact / safeGoal) * 100) : safeFact > 0 ? Math.round((safeGoal / safeFact) * 100) : 0;
  const delta = hasFact && hasPlan ? safeFact - safePlan : null;
  const deltaGood = delta === null ? null : direction === "higher" ? delta >= 0 : delta <= 0;
  const isPctUnit = hasFact && String(formatFn(safeFact)).trim().endsWith("%");
  const deltaSign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const deltaAbs = delta === null ? "" : String(formatFn(Math.abs(delta)));
  const deltaText = !hasFact ? "Нет данных за период" : !hasPlan ? "План не утверждён" : delta === 0 ? "ровно по плану" : isPctUnit ? deltaSign + deltaAbs.replace(/%$/, "") + " п.п." : deltaSign + deltaAbs;
  const deltaPctText = hasFact && hasPlan && !isPctUnit && delta !== 0 ? deltaSign + Math.abs(Math.round((delta / safePlan) * 100)) + "%" : "";
  return {
    id, name, sub, direction, manualAllowed, isManual, fmt: formatFn,
    deltaText, deltaPctText, deltaGood,
    goalVal: hasGoal ? safeGoal : null, planVal: hasPlan ? safePlan : null, factVal: hasFact ? safeFact : null,
    goalText: hasGoal ? formatFn(safeGoal) : "—", planText: hasPlan ? formatFn(safePlan) : "—", factText: hasFact ? formatFn(safeFact) : "—",
    goalPct, planPct, isKey
  };
}

function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="klLogoGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0D27A" />
          <stop offset="0.55" stopColor="#C9A227" />
          <stop offset="1" stopColor="#8A6A16" />
        </linearGradient>
      </defs>
      <circle cx="11" cy="11" r="6.4" stroke="url(#klLogoGrad)" strokeWidth="2.4" />
      <circle cx="11" cy="11" r="2" fill="url(#klLogoGrad)" />
      <path d="M15.5 15.5L27 27M27 27V20.5M27 27H20.5" stroke="url(#klLogoGrad)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Wordmark({ compact, subtitle = "REAL ESTATE · RNP" }) {
  return (
    <div className="flex flex-col leading-none">
      <span className="font-extrabold tracking-tight" style={{ color: C.textPrimary, fontSize: compact ? 15 : 17, letterSpacing: 0.2 }}>
        Key
      </span>
      {!compact && (
        <span className="font-semibold" style={{ color: C.brass, fontSize: 9.5, letterSpacing: 1.8, marginTop: 2 }}>
          {subtitle}
        </span>
      )}
    </div>
  );
}

export default function KEYCFOCockpit() {
  const [activeNav, setActiveNav] = useState("overview");
  const [finPeriod, setFinPeriod] = useState("month");
  const [selectedChannel, setSelectedChannel] = useState("all");
  const [onlyDeviations, setOnlyDeviations] = useState(false);
  const [businessPhase, setBusinessPhase] = useState("growth");
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [dealFilter, setDealFilter] = useState("all");
  const [dealSort, setDealSort] = useState("overdue");
  const [dealSearch, setDealSearch] = useState("");
  const [dealAge, setDealAge] = useState("all");
  const [dealGroup, setDealGroup] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [wfOpen, setWfOpen] = useState(null);
  const [funnelOpen, setFunnelOpen] = useState(null);
  const [maskPII, setMaskPII] = useState(() => loadSavedState("maskPII", true));
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Тост-уведомления с действием и отменой Undo (UX-105, UX-515)
  const [toast, setToast] = useState(null);
  const triggerToast = (message, actionLabel = null, onAction = null) => {
    setToast({ message, actionLabel, onAction });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 6000);
  };

  // Модальные состояния и FAB быстрого ввода (UX-501)
  const [detailModal, setDetailModal] = useState(null);
  const [editFactVal, setEditFactVal] = useState("");
  // Значения режима «Что если» живут только в текущей сессии: гипотеза не должна пережить перезагрузку и стать «фактом»
  const [customFacts, setCustomFacts] = useState({});
  const [showNewDealModal, setShowNewDealModal] = useState(false);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [kanbanMobileTab, setKanbanMobileTab] = useState("todo");

  // Сведённый реестр сделок ДДУ, задач Канбана и Журнал аудита с сохранением в localStorage (UX-310, UX-511)
  const [deals, setDeals] = useState(() => loadSavedState("deals", INITIAL_DEALS).map(restoreDeal));
  const [kanbanTasks, setKanbanTasks] = useState(() => loadSavedState("kanbanTasks", INITIAL_TASKS));
  const [auditLog, setAuditLog] = useState(() => loadSavedState("auditLog", INITIAL_AUDIT));
  // Счётчик номеров сделок никогда не убывает, поэтому ID не повторяются после удаления и отмены
  const [dealSeq, setDealSeq] = useState(() => loadSavedState("dealSeq", 0));
  // Остаток на счетах: вводится вручную, в банк интеграции нет
  const [manualBalance, setManualBalance] = useState(() => loadSavedState("manualBalance", ""));

  const appendAudit = (actor, action) => {
    const now = new Date();
    const day = CONFIG.asOf ? getToday() : now;
    const stamp = `${fmtDM(day)} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const id = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setAuditLog((prev) => [{ id, time: stamp, actor, action }, ...prev.slice(0, 49)]);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ deals: deals.map(d => ({ ...d, client: formatClientPII(d.client, true) })), kanbanTasks, dealSeq, maskPII, auditLog, manualBalance })
      );
    } catch {}
  }, [deals, kanbanTasks, dealSeq, maskPII, auditLog, manualBalance]);

  const handleResetDemoData = () => {
    setDeals(INITIAL_DEALS);
    setKanbanTasks(INITIAL_TASKS);
    setCustomFacts({});
    setAuditLog(INITIAL_AUDIT);
    setDealSeq(0);
    setManualBalance("");
    if (typeof window !== "undefined") {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch {}
    }
    triggerToast("Демо-данные восстановлены к эталону Октября 2026");
  };

  const requestResetDemoData = () => {
    setConfirmDialog({
      title: "Сбросить все данные к демо-эталону?",
      message: "Сделки, задачи Канбана, отметки об оплатах и выплатах, сценарии «Что если» и журнал изменений вернутся к исходным демо-значениям. Отменить это действие нельзя.",
      confirmLabel: "Сбросить всё",
      danger: true,
      onConfirm: handleResetDemoData
    });
  };

  // Смена фазы меняет норму маржи для всех статусов, поэтому только через подтверждение
  const requestPhaseChange = () => {
    const prev = businessPhase;
    const next = prev === "growth" ? "consolidation" : "growth";
    const nameOf = (p) => (p === "consolidation" ? "Закрепление (маржа ≥ 31%)" : "Рост (маржа ≥ 30%)");
    setConfirmDialog({
      title: `Сменить фазу на «${next === "consolidation" ? "Закрепление" : "Рост"}»?`,
      message: `Норма рентабельности изменится с ≥ ${prev === "consolidation" ? "31" : "30"}% на ≥ ${next === "consolidation" ? "31" : "30"}%. Статусы показателей пересчитаются. Смена попадёт в журнал.`,
      confirmLabel: "Сменить фазу",
      danger: false,
      onConfirm: () => {
        setBusinessPhase(next);
        appendAudit("CEO", `Сменена фаза бизнеса на «${nameOf(next)}»`);
        triggerToast(`Фаза: ${nameOf(next)}`, "Вернуть", () => {
          setBusinessPhase(prev);
          appendAudit("CEO", `Возвращена фаза бизнеса «${nameOf(prev)}»`);
        });
      }
    });
  };

  // Режим «Что если»: ручные значения метрик не являются фактом
  const handleResetWhatIf = () => {
    const prevFacts = customFacts;
    if (Object.keys(prevFacts).length === 0) return;
    setCustomFacts({});
    appendAudit("CEO / РОП", "Режим «Что если» выключен: метрики вернулись к расчётным фактам");
    triggerToast("Метрики вернулись к расчётным фактам", "Вернуть сценарий", () => {
      setCustomFacts(prevFacts);
      appendAudit("CEO / РОП", "Восстановлен сценарий «Что если»");
    });
  };

  // Закрытие всех модальных окон по клавише Esc и блокировка скролла фона (UX-309, UX-506)
  useEffect(() => {
    const anyModalOpen = Boolean(detailModal || showNewDealModal || showNewTaskModal || showAuditModal || confirmDialog);
    if (typeof document !== "undefined") {
      document.body.style.overflow = anyModalOpen ? "hidden" : "";
    }
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setDetailModal(null);
        setShowNewDealModal(false);
        setShowNewTaskModal(false);
        setShowAuditModal(false);
        setConfirmDialog(null);
        setFabOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") document.body.style.overflow = "";
    };
  }, [detailModal, showNewDealModal, showNewTaskModal, showAuditModal, confirmDialog]);

  // Меню действий по сделке закрывается по клику вне, Esc, прокрутке и ресайзу
  useEffect(() => {
    if (!openMenu || typeof document === "undefined") return undefined;
    const close = () => setOpenMenu(null);
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openMenu]);

  // Фокус внутри модального окна: захват Tab и возврат фокуса на кнопку, открывшую окно
  const anyModalOpenFlag = Boolean(detailModal || showNewDealModal || showNewTaskModal || showAuditModal || confirmDialog);
  useEffect(() => {
    if (!anyModalOpenFlag || typeof document === "undefined") return undefined;
    const opener = document.activeElement;
    const topDialog = () => {
      const all = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
      return all[all.length - 1];
    };
    const focusables = (dlg) =>
      Array.from(dlg.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter((el) => el.offsetParent !== null);
    const timer = setTimeout(() => {
      const dlg = topDialog();
      if (dlg && !dlg.contains(document.activeElement)) {
        const items = focusables(dlg);
        (items[0] || dlg).focus();
      }
    }, 0);
    const onKey = (e) => {
      if (e.key !== "Tab") return;
      const dlg = topDialog();
      if (!dlg) return;
      const items = focusables(dlg);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!dlg.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, [anyModalOpenFlag]);

  const [newDealForm, setNewDealForm] = useState({
    client: "",
    project: "Клубный дом K15",
    brokerName: "Алексей М.",
    channelId: "yandex_search",
    price: "12500000",
    commPct: "2.8"
  });

  const [newTaskForm, setNewTaskForm] = useState({
    title: "",
    metric: "Индекс Карусели КЭВ",
    owner: "CEO / РОП",
    due: toISODate(addDays(getToday(), 3)),
    lossRub: "150000",
    lossKind: "loss",
    priority: "high"
  });

  // Голосовой ввод и озвучка (UX-401..404)
  const [voiceTarget, setVoiceTarget] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const toggleDictation = (target) => {
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      triggerToast("Браузер не поддерживает голосовой ввод — используйте микрофон клавиатуры");
      return;
    }
    if (voiceTarget === target) {
      setVoiceTarget(null);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "ru-RU";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceTarget(target);
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript || "";
        if (target === "ai") {
          setAiQuery(text);
        } else if (target === "task") {
          setNewTaskForm((prev) => ({
            ...prev,
            title: prev.title ? `${prev.title} ${text}` : text
          }));
        } else if (target === "deal") {
          const low = text.toLowerCase();
          let project = newDealForm.project;
          let commPct = newDealForm.commPct;
          if (low.includes("центральн")) { project = "ЖК Центральный"; commPct = "3.0"; }
          else if (low.includes("парк")) { project = "ЖК у Парка"; commPct = "2.8"; }
          else if (low.includes("джокер")) { project = "ЖК Джокер"; commPct = "3.5"; }
          else if (low.includes("15") || low.includes("к15")) { project = "Клубный дом K15"; commPct = "2.8"; }

          let brokerName = newDealForm.brokerName;
          if (low.includes("елен")) brokerName = "Елена К.";
          else if (low.includes("дмитр")) brokerName = "Дмитрий В.";
          else if (low.includes("максим")) brokerName = "Максим Р.";
          else if (low.includes("алекс")) brokerName = "Алексей М.";

          const numMatch = text.replace(/\s+/g, "").match(/\d{7,9}/);
          const price = numMatch ? numMatch[0] : newDealForm.price;

          setNewDealForm((prev) => ({
            ...prev,
            client: prev.client || text.split(" ").slice(0, 2).join(" "),
            project,
            brokerName,
            price,
            commPct
          }));
          triggerToast("Поля сделки заполнены голосом — проверьте расчёт перед сохранением!");
        }
        setVoiceTarget(null);
      };
      rec.onerror = () => {
        setVoiceTarget(null);
        triggerToast("Не удалось распознать речь. Проверьте доступ к микрофону.");
      };
      rec.onend = () => setVoiceTarget(null);
      rec.start();
    } catch {
      setVoiceTarget(null);
    }
  };

  const toggleSpeakText = (textToSpeak) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      triggerToast("Озвучка не поддерживается в этом браузере");
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(textToSpeak);
    utter.lang = "ru-RU";
    utter.rate = 1.03;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const fmtRub = (val) =>
    new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: 0
    }).format(Math.round(Number(val) || 0));

  const fmtPct = (val) => `${Number(val || 0).toFixed(1)}%`;

  /* =====================================================================
     ЕДИНЫЙ СЕЛЕКТОР РАСЧЁТОВ (UX-001..006)
     ===================================================================== */
  const metrics = useMemo(() => {
    // Период: календарный месяц «сегодня». Сделки фильтруются по дате, никаких множителей ×3/×12
    const today = getToday();
    const monthKey = toISODate(today).slice(0, 7);
    const periodLabel = `${MONTHS_RU[today.getMonth()]} ${today.getFullYear()} (MTD)`;
    const periodDeals = deals.filter(d => String(d.date || "").slice(0, 7) === monthKey);

    const baseChannels = [
      { id: "yandex_search", name: "Яндекс Поиск (K15)", spend: 210000, clicks: 4200, chCtr: 8.4, chCpc: 50, leads: 96, qual: 58, showings: 22, bookings: 6 },
      { id: "yandex_rsya", name: "Яндекс РСЯ (Квизы)", spend: 140000, clicks: 7700, chCtr: 2.1, chCpc: 18, leads: 82, qual: 42, showings: 14, bookings: 3 },
      { id: "tg_ads", name: "Telegram Бот K15", spend: 73000, clicks: 1320, chCtr: 5.2, chCpc: 55, leads: 38, qual: 25, showings: 10, bookings: 3 },
      { id: "vk_leads", name: "VK Лид-формы", spend: 47000, clicks: 1880, chCtr: 1.4, chCpc: 25, leads: 24, qual: 4, showings: 1, bookings: 0 }
    ];

    const allChannelsScaled = baseChannels.map(ch => {
      const chDeals = periodDeals.filter(d => d.channelId === ch.id);
      const chGross = chDeals.reduce((sum, d) => sum + d.grossComm, 0);
      const chBrokerPayout = chDeals.reduce((sum, d) => sum + d.brokerPayout, 0);
      const spend = ch.spend;
      const leads = ch.leads;
      const qual = ch.qual;
      const showings = ch.showings;
      const bookings = ch.bookings;
      const dealsCount = chDeals.length;

      const chCpl = leads > 0 ? Math.round(spend / leads) : 0;
      const chCpql = qual > 0 ? Math.round(spend / qual) : 0;
      // Оценка налога по каналу: УСН на (комиссия − выплаты − агрегатор − реклама) + агрегатор
      const chAggr = chGross * CONFIG.aggregatorRate;
      const chTaxEst = Math.max((chGross - chBrokerPayout - chAggr - spend) * CONFIG.usnRate, 0);
      const chProfit = Math.round(chGross - chBrokerPayout - chAggr - chTaxEst - spend);
      const chRomi = spend > 0 ? Math.round((chProfit / spend) * 100) : 0;

      return {
        ...ch,
        spend,
        clicks: ch.clicks,
        leads,
        qual,
        showings,
        bookings,
        dealsCount,
        chGross,
        chCpl,
        chCpql,
        chProfit,
        chRomi,
        lowSample: qual < 10
      };
    });

    const filteredChannels = allChannelsScaled.filter(
      ch => selectedChannel === "all" || ch.id === selectedChannel
    );

    const activeDeals = selectedChannel === "all"
      ? periodDeals
      : periodDeals.filter(d => d.channelId === selectedChannel);

    const totalSignedGross = activeDeals.reduce((acc, d) => acc + d.grossComm, 0);
    const cashGrossReceived = activeDeals.filter(d => d.status === "paid").reduce((acc, d) => acc + d.grossComm, 0);
    // Дебиторка и просрочка не привязаны к периоду: неоплаченный акт прошлого месяца остаётся долгом
    const channelDeals = selectedChannel === "all" ? deals : deals.filter(d => d.channelId === selectedChannel);
    const openDeals = channelDeals.filter(d => d.status === "pending");
    const registryDeals = channelDeals.filter(d => String(d.date || "").slice(0, 7) === monthKey || d.status === "pending");
    const carryOverCount = openDeals.filter(d => String(d.date || "").slice(0, 7) !== monthKey).length;
    const accountsReceivable = openDeals.reduce((acc, d) => acc + d.grossComm, 0);
    const overdueReceivable = openDeals.filter(d => getDealAge(d) > CONFIG.overdueDays).reduce((acc, d) => acc + d.grossComm, 0);

    const brokerPayoutsTotal = activeDeals.reduce((acc, d) => acc + d.brokerPayout, 0);
    const aggregatorFee = Math.round(totalSignedGross * CONFIG.aggregatorRate);

    const adSpendTotal = filteredChannels.reduce((acc, c) => acc + c.spend, 0);
    const totalCompanySpend = allChannelsScaled.reduce((acc, c) => acc + c.spend, 0);
    const channelShare = selectedChannel === "all" ? 1 : (adSpendTotal / (totalCompanySpend || 1));

    const opexTotal = Math.round(CONFIG.opexMonthly * channelShare);
    const creditPayment = Math.round(CONFIG.creditMonthly * channelShare);

    // УСН «доходы минус расходы» по поступлению (оценка). Ставка в CONFIG, пока не подтверждена
    const taxIncome = cashGrossReceived;
    const deductiblePayouts = activeDeals
      .filter(d => d.payoutPaid || (!CONFIG.taxCountsPayoutOnlyWhenPaid && getPayoutInfo(d, today).status === "due"))
      .reduce((acc, d) => acc + d.brokerPayout, 0);
    const paidPayoutsAmount = activeDeals.filter(d => d.payoutPaid).reduce((acc, d) => acc + d.brokerPayout, 0);
    const taxAggregator = Math.round(taxIncome * CONFIG.aggregatorRate);
    const taxCredit = CONFIG.creditDeductMode === "full"
      ? creditPayment
      : CONFIG.creditDeductMode === "interest"
        ? Math.round((CONFIG.creditInterestMonthly || 0) * channelShare)
        : 0;
    const taxExpenses = deductiblePayouts + taxAggregator + adSpendTotal + opexTotal + taxCredit;
    const taxBase = taxIncome - taxExpenses;
    const taxUsn = Math.max(Math.round(taxBase * CONFIG.usnRate), 0);

    // Обязательства по выплатам брокерам: не привязаны к периоду (неоплаченная выплата прошлого месяца остаётся долгом)
    const obligationDeals = channelDeals;
    const payouts = { dueAmount: 0, dueCount: 0, dueActUnpaidAmount: 0, plannedAmount: 0, plannedCount: 0 };
    obligationDeals.forEach(d => {
      const st = getPayoutInfo(d, today).status;
      if (st === "due") {
        payouts.dueAmount += d.brokerPayout;
        payouts.dueCount += 1;
        if (d.status === "pending") payouts.dueActUnpaidAmount += d.brokerPayout;
      } else if (st === "planned") {
        payouts.plannedAmount += d.brokerPayout;
        payouts.plannedCount += 1;
      }
    });

    const netProfit = Math.round(
      totalSignedGross - brokerPayoutsTotal - taxUsn - aggregatorFee - adSpendTotal - opexTotal - creditPayment
    );
    const profitabilityPct = totalSignedGross > 0 ? (netProfit / totalSignedGross) * 100 : 0;

    const totalLeads = filteredChannels.reduce((acc, c) => acc + c.leads, 0);
    const qualLeads = filteredChannels.reduce((acc, c) => acc + c.qual, 0);
    const totalShowings = filteredChannels.reduce((acc, c) => acc + c.showings, 0);
    const totalBookings = filteredChannels.reduce((acc, c) => acc + c.bookings, 0);
    const closedDealsCount = activeDeals.length;

    const cpl = totalLeads > 0 ? Math.round(adSpendTotal / totalLeads) : 0;
    const cpql = qualLeads > 0 ? Math.round(adSpendTotal / qualLeads) : 0;

    const crQualPct = totalLeads > 0 ? (qualLeads / totalLeads) * 100 : 0;
    const crShowPct = qualLeads > 0 ? (totalShowings / qualLeads) * 100 : 0;
    const crBookPct = totalShowings > 0 ? (totalBookings / totalShowings) * 100 : 0;
    const crDealFromBookPct = totalBookings > 0 ? (closedDealsCount / totalBookings) * 100 : 0;
    const totalLeadToDealCr = totalLeads > 0 ? (closedDealsCount / totalLeads) * 100 : 0;

    const baseBrokers = [
      { id: "b1", name: "Алексей М.", grade: "Эксперт", slaMin: 2.1, qualGiven: 38, appointed: 15, showUpCr: 87, carouselOk: 14, carouselPct: 93, bookings: 5, effectivePct: 35 },
      { id: "b2", name: "Елена К.", grade: "Агент KEY", slaMin: 4.8, qualGiven: 31, appointed: 10, showUpCr: 71, carouselOk: 7, carouselPct: 70, bookings: 3, effectivePct: 30 },
      { id: "b3", name: "Дмитрий В.", grade: "Брокер", slaMin: 1.8, qualGiven: 34, appointed: 13, showUpCr: 90, carouselOk: 11, carouselPct: 85, bookings: 3, effectivePct: 35 },
      { id: "b4", name: "Максим Р.", grade: "Стажёр", slaMin: 2.5, qualGiven: 26, appointed: 9, showUpCr: 82, carouselOk: 7, carouselPct: 78, bookings: 1, effectivePct: 30 }
    ];

    const brokerStats = baseBrokers.map(b => {
      const bDeals = activeDeals.filter(d => d.brokerName === b.name);
      return {
        ...b,
        dealCount: bDeals.length,
        payoutTotal: bDeals.reduce((sum, d) => sum + d.brokerPayout, 0)
      };
    });

    const totalCarouselOk = brokerStats.reduce((acc, b) => acc + b.carouselOk, 0);
    const totalConducted = brokerStats.reduce((acc, b) => acc + b.appointed, 0);
    const carouselIndexPct = totalConducted > 0 ? Math.round((totalCarouselOk / totalConducted) * 100) : 0;
    // SLA: среднее взвешенное по числу лидов, переданных брокеру (простое среднее по брокерам скрывало отстающих)
    const slaLeadsTotal = brokerStats.reduce((acc, b) => acc + b.qualGiven, 0);
    const avgSlaMin = slaLeadsTotal > 0
      ? Number((brokerStats.reduce((acc, b) => acc + b.slaMin * b.qualGiven, 0) / slaLeadsTotal).toFixed(1))
      : 0;
    // Распределения реакции по лидам в данных нет, поэтому считаем долю лидов у брокеров, чей средний SLA выше нормы
    const slaSlowBrokers = brokerStats.filter(b => b.slaMin > NORMS.slaMin.plan);
    const slaSlowLeadsPct = slaLeadsTotal > 0
      ? Math.round((slaSlowBrokers.reduce((acc, b) => acc + b.qualGiven, 0) / slaLeadsTotal) * 100)
      : 0;

    return {
      periodLabel,
      monthKey,
      channelShare,
      taxIncome,
      paidPayoutsAmount,
      taxExpenses,
      taxBase,
      payouts,
      activeDeals,
      totalSignedGross,
      cashGrossReceived,
      accountsReceivable,
      overdueReceivable,
      openDeals,
      registryDeals,
      carryOverCount,
      brokerPayoutsTotal,
      taxUsn,
      aggregatorFee,
      adSpendTotal,
      opexTotal,
      creditPayment,
      netProfit,
      profitabilityPct,
      totalLeads,
      qualLeads,
      totalShowings,
      totalBookings,
      closedDealsCount,
      cpl,
      cpql,
      crQualPct,
      crShowPct,
      crBookPct,
      crDealFromBookPct,
      totalLeadToDealCr,
      carouselIndexPct,
      avgSlaMin,
      slaSlowBrokers,
      slaSlowLeadsPct,
      channelBreakdown: filteredChannels,
      brokerStats,
      overdueDeals: obligationDeals.filter(d => d.status === "pending" && getDealAge(d) > CONFIG.overdueDays)
    };
  }, [selectedChannel, deals]);

  const newDealPreview = useMemo(() => {
    const priceNum = Number(newDealForm.price) || 0;
    const commPctNum = Number(newDealForm.commPct) || 0;
    const gross = Math.round(priceNum * (commPctNum / 100));
    // Вознаграждение агента определяется по месячной ступени после фактического поступления комиссии.
    // Удержания партнёра и налог нельзя оценить без карточки условий и подтверждённой налоговой методики.
    return { gross };
  }, [newDealForm]);

  const liveAiSummary = useMemo(() => {
    const worstBroker = [...metrics.brokerStats].sort((a, b) => a.carouselPct - b.carouselPct)[0];
    return `Сводка за ${metrics.periodLabel}: Начисленная выручка ${fmtRub(metrics.totalSignedGross)} (${metrics.closedDealsCount} ДДУ), чистая прибыль ${fmtRub(metrics.netProfit)} (рентабельность ${metrics.profitabilityPct.toFixed(1)}%). Поступивший кэш (ДДС): ${fmtRub(metrics.cashGrossReceived)}, в дебиторке: ${fmtRub(metrics.accountsReceivable)}. Главная точка роста — ${worstBroker.name} (КЭВ ${worstBroker.carouselPct}%, SLA ${worstBroker.slaMin} мин).`;
  }, [metrics]);

  const [aiCustomAnswer, setAiCustomAnswer] = useState("");

  const handleAskAi = (qText) => {
    const q = (qText || aiQuery).trim();
    if (!q) return;
    const low = q.toLowerCase();
    if (low.includes("марж") || low.includes("прибыл") || low.includes("деньг") || low.includes("дебит")) {
      setAiCustomAnswer(
        `Ответ по финансам (${metrics.periodLabel}): Валовая выручка ${fmtRub(metrics.totalSignedGross)}, чистая прибыль ${fmtRub(metrics.netProfit)} (маржа ${metrics.profitabilityPct.toFixed(1)}%). Налог УСН (оценка): ${fmtRub(metrics.taxUsn)}. В дебиторке застройщиков ожидает оплаты ${fmtRub(metrics.accountsReceivable)}, из них просрочено (>${CONFIG.overdueDays} дн) — ${fmtRub(metrics.overdueReceivable)}. Брокерам к выплате (срок наступил): ${fmtRub(metrics.payouts.dueAmount)}.`
      );
    } else if (low.includes("лид") || low.includes("маркет") || low.includes("рекл") || low.includes("cpql")) {
      const reliable = metrics.channelBreakdown.filter(c => !c.lowSample).sort((a, b) => b.chRomi - a.chRomi);
      const lowSample = metrics.channelBreakdown.filter(c => c.lowSample);
      const bestText = reliable.length ? ` Лучший ROMI (оценка) у «${reliable[0].name}»: ${reliable[0].chRomi}%.` : "";
      const lowText = lowSample.length
        ? ` Мало данных для выводов (меньше 10 квал-лидов): ${lowSample.map(c => `${c.name} — ${c.qual}`).join(", ")}.`
        : "";
      setAiCustomAnswer(
        `Ответ по маркетингу (${metrics.periodLabel}): Всего ${metrics.totalLeads} сырых лидов (CPL ${fmtRub(metrics.cpl)}) и ${metrics.qualLeads} квал-лидов (CPQL ${fmtRub(metrics.cpql)} при норме ≤ ${fmtRub(NORMS.cpql.plan)}).${bestText}${lowText}`
      );
    } else {
      const steps = [
        { name: "Лид → Квал", fact: metrics.crQualPct, plan: NORMS.crQualPct.plan },
        { name: "Квал → Показ", fact: metrics.crShowPct, plan: NORMS.crShowPct.plan },
        { name: "Показ → Бронь", fact: metrics.crBookPct, plan: NORMS.crBookPct.plan },
        { name: "Бронь → ДДУ", fact: metrics.crDealFromBookPct, plan: NORMS.crDealFromBookPct.plan }
      ];
      const weakest = [...steps].sort((a, b) => a.fact / a.plan - b.fact / b.plan)[0];
      const slaText = metrics.slaSlowBrokers.length
        ? ` SLA первого звонка выше нормы (≤ ${NORMS.slaMin.plan} мин) у: ${metrics.slaSlowBrokers.map(b => `${b.name} (${b.slaMin} мин)`).join(", ")}.`
        : ` SLA первого звонка в норме (в среднем ${metrics.avgSlaMin} мин).`;
      setAiCustomAnswer(
        `Ответ по запросу «${q}» (шаблон по расчётам): самый слабый шаг воронки относительно плана — ${weakest.name}: ${weakest.fact.toFixed(1)}% при плане ${weakest.plan}%.${slaText}`
      );
    }
    setAiQuery("");
  };

  const financeRows = useMemo(() => {
    const m = metrics.channelShare;
    const minMarginPlan = businessPhase === "consolidation" ? 31.0 : NORMS.marginPct.plan;
    return [
      buildMetricRow({
        id: "f1",
        name: "Валовая выручка (Gross Комиссия)",
        sub: "Начислено по зарегистрированным ДДУ (Авто из реестра сделок)",
        goalVal: NORMS.grossRevenue.goal * m,
        planVal: NORMS.grossRevenue.plan * m,
        factVal: metrics.totalSignedGross,
        formatFn: fmtRub,
        direction: "higher",
        isKey: true,
        manualAllowed: false
      }),
      buildMetricRow({
        id: "f2",
        name: "Чистая прибыль бизнеса (Net Profit)",
        sub: "После выплаты брокерам, налога УСН (оценка), агрегатора, рекламы, OPEX и кредита",
        goalVal: NORMS.netProfit.goal * m,
        planVal: NORMS.netProfit.plan * m,
        factVal: metrics.netProfit,
        formatFn: fmtRub,
        direction: "higher",
        isKey: true,
        manualAllowed: false
      }),
      buildMetricRow({
        id: "f3",
        name: "Рентабельность по чистой прибыли",
        sub: businessPhase === "consolidation" ? "Режим Закрепления: норма маржи повышена до ≥ 31%" : "Доля чистой прибыли в начисленной выручке",
        goalVal: NORMS.marginPct.goal,
        planVal: minMarginPlan,
        factVal: Number(metrics.profitabilityPct.toFixed(1)),
        formatFn: fmtPct,
        direction: "higher",
        isKey: false,
        manualAllowed: false
      }),
      buildMetricRow({
        id: "f4",
        name: "Поступившая выручка (Cash In / ДДС)",
        sub: "Акты, отмеченные оплаченными в реестре сделок (не данные выписки)",
        goalVal: NORMS.cashIn.goal * m,
        planVal: NORMS.cashIn.plan * m,
        factVal: metrics.cashGrossReceived,
        formatFn: fmtRub,
        direction: "higher",
        isKey: false,
        manualAllowed: false
      })
    ];
  }, [metrics, businessPhase]);

  const marketingRows = useMemo(() => {
    const m = metrics.channelShare;
    return [
      buildMetricRow({
        id: "m1",
        isManual: customFacts["m1"] !== undefined,
        name: "Цена квалифицированного лида (CPQL)",
        sub: "Затраты на квал-лид с бюджетом ≥ 10 млн ₽ (меньше — лучше)",
        goalVal: NORMS.cpql.goal,
        planVal: NORMS.cpql.plan,
        factVal: customFacts.m1 ?? metrics.cpql,
        formatFn: fmtRub,
        direction: "lower",
        isKey: true,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "m2",
        isManual: customFacts["m2"] !== undefined,
        name: "Цена сырого лида (CPL)",
        sub: "Стоимость уникальной заявки со всех моно-лендингов (меньше — лучше)",
        goalVal: NORMS.cpl.goal,
        planVal: NORMS.cpl.plan,
        factVal: customFacts.m2 ?? metrics.cpl,
        formatFn: fmtRub,
        direction: "lower",
        isKey: false,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "m3",
        isManual: customFacts["m3"] !== undefined,
        name: "Рекламный бюджет (Медиамикс)",
        sub: "Фактически открученный бюджет за период",
        goalVal: NORMS.adBudget.goal * m,
        planVal: NORMS.adBudget.plan * m,
        factVal: customFacts.m3 ?? metrics.adSpendTotal,
        formatFn: fmtRub,
        direction: "lower",
        isKey: false,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "m4",
        isManual: customFacts["m4"] !== undefined,
        name: "Сырые лиды всего (Leads)",
        sub: "Общий поток уникальных обращений",
        goalVal: Math.round(NORMS.leads.goal * m),
        planVal: Math.round(NORMS.leads.plan * m),
        factVal: customFacts.m4 ?? metrics.totalLeads,
        formatFn: (v) => `${Math.round(v)} шт`,
        direction: "higher",
        isKey: false,
        manualAllowed: true
      })
    ];
  }, [metrics, customFacts]);

  const conversionRows = useMemo(() => {
    return [
      buildMetricRow({
        id: "c1",
        isManual: customFacts["c1"] !== undefined,
        name: "★ Индекс Карусели КЭВ (1+2 ЖК)",
        sub: "Доля выездов с показом 2–3 ЖК и фото листов осмотра в CRM",
        goalVal: NORMS.carouselPct.goal,
        planVal: NORMS.carouselPct.plan,
        factVal: customFacts.c1 ?? metrics.carouselIndexPct,
        formatFn: fmtPct,
        direction: "higher",
        isKey: true,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "c2",
        isManual: customFacts["c2"] !== undefined,
        name: "SLA первого звонка брокера",
        sub: `Среднее по отделу, взвешенное по лидам (меньше — лучше). Лидов у брокеров медленнее нормы: ${metrics.slaSlowLeadsPct}%`,
        goalVal: NORMS.slaMin.goal,
        planVal: NORMS.slaMin.plan,
        factVal: customFacts.c2 ?? metrics.avgSlaMin,
        formatFn: (v) => `${Number(v).toFixed(1)} мин`,
        direction: "lower",
        isKey: false,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "c3",
        isManual: customFacts["c3"] !== undefined,
        name: "Конверсия Лид → Квал (CR1)",
        sub: `Квалифицировано ${metrics.qualLeads} из ${metrics.totalLeads} лидов`,
        goalVal: NORMS.crQualPct.goal,
        planVal: NORMS.crQualPct.plan,
        factVal: customFacts.c3 ?? Number(metrics.crQualPct.toFixed(1)),
        formatFn: fmtPct,
        direction: "higher",
        isKey: false,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "c4",
        isManual: customFacts["c4"] !== undefined,
        name: "Конверсия Квал → Выездной показ",
        sub: `Проведено ${metrics.totalShowings} выездов из ${metrics.qualLeads} квал-лидов`,
        goalVal: NORMS.crShowPct.goal,
        planVal: NORMS.crShowPct.plan,
        factVal: customFacts.c4 ?? Number(metrics.crShowPct.toFixed(1)),
        formatFn: fmtPct,
        direction: "higher",
        isKey: true,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "c5",
        isManual: customFacts["c5"] !== undefined,
        name: "Конверсия Показ → Твёрдая бронь",
        sub: `Поставлено ${metrics.totalBookings} броней из ${metrics.totalShowings} показов`,
        goalVal: NORMS.crBookPct.goal,
        planVal: NORMS.crBookPct.plan,
        factVal: customFacts.c5 ?? Number(metrics.crBookPct.toFixed(1)),
        formatFn: fmtPct,
        direction: "higher",
        isKey: false,
        manualAllowed: true
      }),
      buildMetricRow({
        id: "c6",
        isManual: customFacts["c6"] !== undefined,
        name: "Конверсия Бронь → ДДУ (Сделка)",
        sub: `Зарегистрировано ${metrics.closedDealsCount} ДДУ из ${metrics.totalBookings} твёрдых броней`,
        goalVal: NORMS.crDealFromBookPct.goal,
        planVal: NORMS.crDealFromBookPct.plan,
        factVal: Number(metrics.crDealFromBookPct.toFixed(1)),
        formatFn: fmtPct,
        direction: "higher",
        isKey: true,
        manualAllowed: false
      })
    ];
  }, [metrics, customFacts]);

  // Словарь всех метрик по ID для живой связки с Канбаном «Было → Стало» (UX-510)
  const allMetricsById = useMemo(() => {
    const map = {};
    [...financeRows, ...marketingRows, ...conversionRows].forEach((r) => {
      map[r.id] = r;
    });
    return map;
  }, [financeRows, marketingRows, conversionRows]);

  const topDeviations = useMemo(() => {
    const all = [...financeRows, ...marketingRows, ...conversionRows];
    return all
      .filter(r => r.planPct !== null && r.planPct < CONFIG.status.ok)
      .sort((a, b) => a.planPct - b.planPct)
      .slice(0, 3);
  }, [financeRows, marketingRows, conversionRows]);

  // Постановка задачи из метрики с сохранением baselineText («Было», UX-510)
  const createTaskFromMetric = (metricRow) => {
    if (metricRow.factVal === null || metricRow.planPct === null) {
      triggerToast("Для этой метрики нет подтверждённого факта и утверждённого плана. Задачу по отклонению создать нельзя.");
      return;
    }
    if (metricRow.isManual) {
      triggerToast(`Метрика «${metricRow.name}» в режиме «Что если». Верните расчётные факты, чтобы поставить задачу`);
      return;
    }
    const existing = kanbanTasks.find(t => t.metricId === metricRow.id && t.col !== "completed");
    if (existing) {
      triggerToast(`Задача по «${metricRow.name}» уже в работе`, "Открыть Канбан →", () => setActiveNav("kanban"));
      return;
    }
    const diffPct = Math.max(0, 100 - metricRow.planPct);
    const estLossRub = diffPct > 0 ? diffPct * 15000 : 100000;
    const lossText = diffPct > 0
      ? `Отставание от плана на ${diffPct}% (оценка ~${fmtRub(estLossRub)})`
      : `Точка роста до амбициозной цели (${metricRow.goalText})`;

    const newT = {
      id: "t_" + Date.now(),
      metricId: metricRow.id,
      baselineText: metricRow.factText,
      baseline: {
        value: metricRow.factVal,
        text: metricRow.factText,
        periodKey: metrics.monthKey,
        periodLabel: metrics.periodLabel,
        channelId: selectedChannel,
        channelName: currentChannelName
      },
      lossKind: "loss",
      col: "todo",
      title: `Дожать метрику: ${metricRow.name} (норма ${metricRow.planText})`,
      metric: metricRow.name,
      owner: "CEO / РОП",
      due: toISODate(getToday()),
      lossRub: estLossRub,
      loss: lossText,
      priority: diffPct >= 10 ? "critical" : "high"
    };
    setKanbanTasks([newT, ...kanbanTasks]);
    appendAudit("CEO / РОП", `Поставлена задача в Канбан по метрике «${metricRow.name}» (база: ${metricRow.factText})`);
    triggerToast(`Задача по «${metricRow.name}» добавлена в Канбан`, "Перейти в Канбан →", () => setActiveNav("kanban"));
  };

  const handleMarkDealPaid = (dealId) => {
    const target = deals.find(d => d.id === dealId);
    if (!target) return;
    const tasksBefore = kanbanTasks.filter(t => t.dealId === dealId);
    setDeals(prev => prev.map(d => d.id === dealId ? { ...d, status: "paid" } : d));
    setKanbanTasks(prev =>
      prev.map(t => t.dealId === dealId ? { ...t, col: "completed", lossRub: 0, loss: `Акт оплачен (${fmtRub(target.grossComm)})` } : t)
    );
    appendAudit("CEO / Финансы", `Акт ДДУ ${dealId} отмечен оплаченным (+${fmtRub(target.grossComm)} в ДДС)`);
    triggerToast(`Акт ${dealId} (${fmtRub(target.grossComm)}) оплачен! ДДС обновлён.`, "Отменить", () => {
      // Откатываем только эту сделку и её задачи, остальные правки не трогаем
      setDeals(prev => prev.map(d => d.id === dealId ? { ...d, status: target.status } : d));
      setKanbanTasks(prev => prev.map(t => tasksBefore.find(b => b.id === t.id) ?? t));
      appendAudit("CEO / Финансы", `Отменена отметка об оплате акта ${dealId}: акт снова ждёт оплаты`);
    });
  };

  const handleMarkPayoutPaid = (dealId) => {
    const target = deals.find(d => d.id === dealId);
    if (!target || target.payoutPaid) return;
    if (target.brokerPayout === null || target.brokerPayout === undefined) {
      triggerToast("Выплата агента не рассчитана: сначала нужно подтвердить поступление комиссии и месячную ступень.");
      return;
    }
    setDeals(prev => prev.map(d => d.id === dealId ? { ...d, payoutPaid: true, payoutPaidDate: toISODate(getToday()) } : d));
    appendAudit("CEO / Финансы", `Выплата брокеру ${target.brokerName} по ${dealId} отмечена выплаченной (${fmtRub(target.brokerPayout)})`);
    triggerToast(`Выплата ${fmtRub(target.brokerPayout)} брокеру ${target.brokerName} отмечена`, "Отменить", () => {
      setDeals(prev => prev.map(d => d.id === dealId ? { ...d, payoutPaid: false, payoutPaidDate: undefined } : d));
      appendAudit("CEO / Финансы", `Отменена отметка о выплате брокеру ${target.brokerName} по ${dealId}`);
    });
  };

  const handleDeleteDeal = (dealId) => {
    const deletedDeal = deals.find(d => d.id === dealId);
    if (!deletedDeal) return;
    setDeals(prev => prev.filter(d => d.id !== dealId));
    appendAudit("CEO / Финансы", `Удалена сделка ${dealId} (${fmtRub(deletedDeal.grossComm)})`);
    triggerToast(`Сделка ${dealId} удалена из реестра`, "Вернуть сделку", () => {
      setDeals(prev => (prev.some(d => d.id === dealId) ? prev : [deletedDeal, ...prev]));
      appendAudit("CEO / Финансы", `Восстановлена сделка ${dealId} (${fmtRub(deletedDeal.grossComm)})`);
    });
  };

  const requestDeleteDeal = (dealId) => {
    const d = deals.find(x => x.id === dealId);
    if (!d) return;
    setConfirmDialog({
      title: `Удалить сделку ${dealId}?`,
      message: `Комиссия ${fmtRub(d.grossComm)}, выплата брокеру ${fmtRub(d.brokerPayout)}. Выручка, налог, ДДС и график выплат пересчитаются. Сразу после удаления сделку можно вернуть кнопкой в уведомлении.`,
      confirmLabel: "Удалить сделку",
      danger: true,
      onConfirm: () => handleDeleteDeal(dealId)
    });
  };

  const handleDeleteTask = (taskId) => {
    const deletedTask = kanbanTasks.find(t => t.id === taskId);
    if (!deletedTask) return;
    setKanbanTasks(prev => prev.filter(t => t.id !== taskId));
    appendAudit("CEO / РОП", `Удалена задача из Канбана: «${deletedTask.title}»`);
    triggerToast("Задача удалена из Канбана", "Вернуть задачу", () => {
      setKanbanTasks(prev => (prev.some(t => t.id === taskId) ? prev : [deletedTask, ...prev]));
      appendAudit("CEO / РОП", `Восстановлена задача в Канбане: «${deletedTask.title}»`);
    });
  };

  const handleAddNewDeal = (e) => {
    e.preventDefault();
    const cleanClient = newDealForm.client.trim();
    const p = Number(newDealForm.price);
    const cPct = Number(newDealForm.commPct);
    if (!cleanClient || !Number.isFinite(p) || p < 1000000 || !Number.isFinite(cPct) || cPct <= 0) {
      triggerToast("Проверьте корректность ФИО, цены квартиры (от 1 млн ₽) и % комиссии");
      return;
    }
    const maxDealNum = deals.reduce((mx, d) => Math.max(mx, parseInt(String(d.id).replace(/\D/g, ""), 10) || 0), 0);
    const nextDealNum = Math.max(dealSeq, maxDealNum) + 1;
    setDealSeq(nextDealNum);
    const nd = {
      id: "DEAL-" + nextDealNum,
      date: toISODate(getToday()),
      client: cleanClient,
      project: newDealForm.project,
      brokerName: newDealForm.brokerName,
      channelId: newDealForm.channelId,
      effectivePct: null,
      price: p,
      grossComm: newDealPreview.gross,
      brokerPayout: null,
      agentCompensationStatus: "awaiting_actual_commission_receipt",
      status: "pending",
      actDate: toISODate(getToday())
    };
    setDeals([nd, ...deals]);
    setShowNewDealModal(false);
    setNewDealForm({ client: "", project: "Клубный дом K15", brokerName: "Алексей М.", channelId: "yandex_search", price: "12500000", commPct: "2.8" });
    appendAudit("CEO / Отдел продаж", `Добавлена сделка ДДУ ${nd.id}: ${nd.project} (+${fmtRub(nd.grossComm)})`);
    triggerToast(`Сделка ${nd.id} (+${fmtRub(nd.grossComm)}) добавлена в реестр!`, "Открыть реестр ДДУ →", () => {
      setActiveNav("finance");
      setDealFilter("pending");
    });
  };

  const handleCreateCustomTask = (e) => {
    e.preventDefault();
    if (!newTaskForm.title.trim()) return;
    const lossNum = Number(newTaskForm.lossRub) || 0;
    const foundMetric = [...financeRows, ...marketingRows, ...conversionRows].find(
      (r) => r.name.includes(newTaskForm.metric) || newTaskForm.metric.includes(r.name)
    );
    // Значение из режима «Что если» базой не становится
    const linkedMetric = foundMetric && !foundMetric.isManual ? foundMetric : null;
    const nt = {
      id: "t_" + Date.now(),
      metricId: linkedMetric?.id || null,
      baselineText: linkedMetric?.factText || null,
      baseline: linkedMetric
        ? {
            value: linkedMetric.factVal,
            text: linkedMetric.factText,
            periodKey: metrics.monthKey,
            periodLabel: metrics.periodLabel,
            channelId: selectedChannel,
            channelName: currentChannelName
          }
        : null,
      lossKind: newTaskForm.lossKind || "loss",
      col: "todo",
      title: newTaskForm.title.trim(),
      metric: newTaskForm.metric,
      owner: newTaskForm.owner,
      due: newTaskForm.due,
      lossRub: lossNum,
      loss: lossNum > 0 ? `Цена вопроса: ${fmtRub(lossNum)}` : "Контроль исполнения",
      priority: newTaskForm.priority
    };
    setKanbanTasks([nt, ...kanbanTasks]);
    setShowNewTaskModal(false);
    setNewTaskForm({ title: "", metric: "Индекс Карусели КЭВ", owner: "CEO / РОП", due: toISODate(addDays(getToday(), 3)), lossRub: "150000", lossKind: "loss", priority: "high" });
    appendAudit("CEO / РОП", `Создано поручение в Канбане: «${nt.title}»`);
    triggerToast("Новая задача добавлена в Канбан РНП");
  };

  const NAV_ITEMS = [
    { id: "overview", shortLabel: "Сводка", label: "Сводный пульт (3 столпа)", sub: "Всё как на ладони", icon: LayoutDashboard },
    { id: "finance", shortLabel: "Финансы", label: "I. Финансы (Деньги и ДДУ)", sub: "Водопад P&L, касса, реестр ДДУ", icon: Wallet, badge: metrics.overdueDeals.length ? `${metrics.overdueDeals.length}` : null },
    { id: "marketing", shortLabel: "Маркетинг", label: "II. Маркетинг (Трафик)", sub: "CPL, CPQL, CTR, CPC", icon: Megaphone },
    { id: "conversions", shortLabel: "Конверсии", label: "III. Конверсии (КЭВ)", sub: "Квал → Показ → Бронь → ДДУ", icon: Filter },
    { id: "kanban", shortLabel: "Канбан", label: "Канбан решений РНП", sub: "Задачи по отклонениям", icon: Kanban, badge: kanbanTasks.filter(t => t.col !== "completed").length }
  ];

  const renderPlanFactTable = (title, subtitle, rows, accentBadge) => {
    const filteredRows = rows.filter(r => !onlyDeviations || (r.planPct !== null && r.planPct < CONFIG.status.ok));
    return (
      <div className="rounded-3xl overflow-hidden kcard" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderBottom: `1px solid ${C.hairline}` }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider" style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.28)" }}>
                {accentBadge}
              </span>
              <h2 className="text-sm sm:text-base font-bold tracking-tight" style={{ color: C.textPrimary }}>{title}</h2>
            </div>
            <p className="text-xs sm:text-xs mt-1" style={{ color: C.textSecondary }}>{subtitle}</p>
            <p className="text-xs mt-1" style={{ color: C.textTertiary }}>Шкала: заливка — факт, белая отметка — план, золотая — цель</p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => setOnlyDeviations(!onlyDeviations)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 kpress"
              style={{
                backgroundColor: onlyDeviations ? C.redSoft : C.surfaceRaised,
                color: onlyDeviations ? C.red : C.textSecondary,
                border: `1px solid ${onlyDeviations ? C.red : C.border}`
              }}
            >
              <Eye size={13} />
              <span>{onlyDeviations ? `Показаны отставания (<${CONFIG.status.ok}%)` : `Фильтр: только <${CONFIG.status.ok}% плана`}</span>
            </button>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: rows.some(r => r.planPct === null) ? C.textTertiary : C.green }}>
            {rows.some(r => r.planPct === null) ? "Нет подтверждённых данных или утверждённого плана для выбранных показателей" : "✓ Все показатели в этом контуре выполняются на ≥ " + CONFIG.status.ok + "% от плана"}
          </div>
        ) : (
          <>
            {/* МОБИЛЬНЫЙ ВИД: КАРТОЧКИ KEY OS */}
            <div className="md:hidden p-3.5 space-y-2.5">
              {filteredRows.map(row => {
                const gCol = statusColor(row.goalPct);
                const pCol = statusColor(row.planPct);
                const pBg = statusBg(row.planPct);
                const hasOpenTask = kanbanTasks.some(t => t.metricId === row.id && t.col !== "completed");
                return (
                  <div
                    key={row.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Открыть разбор метрики «${row.name}»`}
                    onClick={() => {
                      setDetailModal(row);
                      setEditFactVal(String(row.factVal));
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailModal(row);
                        setEditFactVal(String(row.factVal));
                      }
                    }}
                    className="p-3.5 rounded-2xl space-y-2.5 kpress k-interactive-card"
                    style={{
                      background: row.isKey
                        ? `linear-gradient(145deg, rgba(201,162,39,0.14) 0%, ${C.surfaceRaised} 55%, rgba(91,141,239,0.05) 100%)`
                        : C.surfaceRaised,
                      border: `1px solid ${row.isKey ? "rgba(201,162,39,0.38)" : C.border}`
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-xs leading-snug" style={{ color: row.isKey ? C.brass : C.textPrimary }}>
                          {row.name}{row.isManual && <>{" "}<span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>Что если · не факт</span></>}{selectedChannel !== "all" && <>{" "}{channelChip(row.id)}</>}
                        </div>
                        <div className="text-xs mt-0.5 leading-snug" style={{ color: C.textTertiary }}>{row.sub}</div>
                      </div>
                      {((row.planPct !== null && row.planPct < CONFIG.status.ok) || hasOpenTask) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            createTaskFromMetric(row);
                          }}
                          className="px-2.5 h-7 rounded-full shrink-0 flex items-center justify-center font-bold text-xs kpress"
                          style={{
                            backgroundColor: hasOpenTask ? C.greenSoft : C.brassSoft,
                            color: hasOpenTask ? C.green : C.brass,
                            border: `1px solid ${hasOpenTask ? "rgba(79,169,125,0.35)" : "rgba(201,162,39,0.35)"}`
                          }}
                        >
                          {hasOpenTask ? "✓ В Канбане" : "+ В задачу"}
                        </button>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <div>
                        <div className="text-xs uppercase font-bold tracking-wider" style={{ color: C.textTertiary }}>ФАКТ</div>
                        <div
                          className="text-2xl font-bold tabular-nums mt-0.5 tracking-tight"
                          style={{ color: row.factVal < 0 ? C.red : C.textPrimary }}
                        >
                          {row.factText}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 shrink-0" style={{ backgroundColor: pBg, color: pCol }}>
                        <StatusIcon pct={row.planPct} size={12} />
                        {statusWord(row.planPct)}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
                      <MetricScale row={row} />
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span style={{ color: C.textSecondary }}>План: <strong style={{ color: C.textPrimary }}>{row.planText}</strong> ({row.planPct === null ? "—" : row.planPct + "%"})</span>
                        <span style={{ color: C.textSecondary }}>Цель: <strong style={{ color: C.brass }}>{row.goalText}</strong></span>
                      </div>
                      <div className="text-xs font-semibold tabular-nums" style={{ color: row.deltaGood ? C.green : pCol }}>
                        Отклонение от плана: {row.deltaText}{row.deltaPctText ? ` · ${row.deltaPctText}` : ""}
                      </div>
                      {renderDyn(row)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ПК-ВИД: МАТРИЦА ЦЕЛЬ / ПЛАН / ФАКТ */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${C.hairline}`, backgroundColor: "rgba(255,255,255,0.02)" }}>
                    <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-xs" style={{ color: C.textTertiary }}>Показатель</th>
                    <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-xs text-right" style={{ color: C.textPrimary }}>Факт</th>
                    <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-xs text-right" style={{ color: C.textTertiary }}>План · Цель</th>
                    <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-xs text-right" style={{ color: C.textTertiary }}>Отклонение</th>
                    <th className="py-3.5 px-3 font-bold uppercase tracking-wider text-xs w-48" style={{ color: C.textTertiary }}>Шкала</th>
                    <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-xs text-right" style={{ color: C.textTertiary }}>Статус · действие</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(row => {
                    const pCol = statusColor(row.planPct);
                    const pBg = statusBg(row.planPct);
                    const hasOpenTask = kanbanTasks.some(t => t.metricId === row.id && t.col !== "completed");
                    return (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setDetailModal(row);
                          setEditFactVal(String(row.factVal));
                        }}
                        className="cursor-pointer transition-colors hover:bg-white/[0.02]"
                        style={{
                          backgroundColor: row.isKey ? "rgba(201,162,39,0.05)" : "transparent",
                          borderBottom: `1px solid ${C.hairline}`
                        }}
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-xs flex items-center gap-2 flex-wrap" style={{ color: row.isKey ? C.brass : C.textPrimary }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailModal(row);
                                setEditFactVal(String(row.factVal));
                              }}
                              className="text-left font-bold"
                              style={{ color: "inherit" }}
                            >
                              {row.name}
                            </button>
                            {row.isManual && <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>Что если · не факт</span>}
                            {selectedChannel !== "all" && channelChip(row.id)}
                            {row.isKey && (
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                                КЛЮЧЕВОЙ РЫЧАГ
                              </span>
                            )}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: C.textTertiary }}>{row.sub}</div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-bold text-base whitespace-nowrap" style={{ color: row.factVal < 0 ? C.red : C.textPrimary }}>
                          {row.factText}
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div style={{ color: C.textSecondary }}>План {row.planText}</div>
                          <div style={{ color: C.brass }}>Цель {row.goalText}</div>
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="font-bold" style={{ color: row.deltaGood ? C.green : pCol }}>{row.deltaText}</div>
                          {row.deltaPctText && <div style={{ color: C.textSecondary }}>{row.deltaPctText} к плану</div>}
                          <div>{renderDyn(row)}</div>
                        </td>

                        <td className="py-3.5 px-3 w-48">
                          <MetricScale row={row} />
                          <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{row.planPct === null ? "—" : row.planPct + "%"} плана · {row.goalPct === null ? "—" : row.goalPct + "%"} цели</div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2 flex-wrap">
                            <span className="px-2.5 py-1 rounded-full font-bold text-xs inline-flex items-center gap-1" style={{ backgroundColor: pBg, color: pCol }}>
                              <StatusIcon pct={row.planPct} size={11} />
                              {statusWord(row.planPct)}
                            </span>
                            {((row.planPct !== null && row.planPct < CONFIG.status.ok) || hasOpenTask) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  createTaskFromMetric(row);
                                }}
                                className="px-2.5 h-7 rounded-full flex items-center justify-center font-bold text-xs kpress"
                                style={{
                                  backgroundColor: hasOpenTask ? C.greenSoft : C.brassSoft,
                                  color: hasOpenTask ? C.green : C.brass,
                                  border: `1px solid ${hasOpenTask ? "rgba(79,169,125,0.35)" : "rgba(201,162,39,0.35)"}`
                                }}
                              >
                                {hasOpenTask ? "✓ В задаче" : "+ В задачу"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  };

  const netProfitRow = financeRows[1];
  const cashInRow = financeRows[3];
  const cpqlRow = marketingRows[0];
  const carouselRow = conversionRows[0];

  const overviewHeroCards = [
    {
      label: "Чистая прибыль (ОПиУ)",
      val: netProfitRow.factText,
      badge: `Маржа ${metrics.profitabilityPct.toFixed(1)}% (${netProfitRow.planPct}% плана)`,
      sub: `План: ${netProfitRow.planText} · Выручка: ${financeRows[0].factText}`,
      status: netProfitRow.factVal < 0 ? "danger" : heroStatus(netProfitRow.planPct),
      row: netProfitRow,
      nav: "finance",
      icon: Wallet
    },
    {
      label: "Поступивший кэш (ДДС)",
      val: cashInRow.factText,
      badge: `В пути (дебиторка): ${fmtRub(metrics.accountsReceivable)}`,
      sub: `План ДДС: ${cashInRow.planText} (${cashInRow.planPct}% плана)`,
      status: heroStatus(cashInRow.planPct),
      row: cashInRow,
      nav: "finance",
      icon: TrendingUp
    },
    {
      label: "Дебиторка (не получено)",
      val: fmtRub(metrics.accountsReceivable),
      badge: metrics.overdueReceivable > 0 ? `Просрочено: ${fmtRub(metrics.overdueReceivable)}` : "Просрочки нет",
      sub: `Актов в ожидании: ${metrics.openDeals.length}${metrics.carryOverCount > 0 ? `, из прошлых месяцев: ${metrics.carryOverCount}` : ""} · норма оплаты ≤ ${CONFIG.overdueDays} дн.`,
      status: metrics.overdueReceivable > 0 ? "danger" : metrics.accountsReceivable > 0 ? "warning" : "positive",
      word: metrics.overdueReceivable > 0 ? "Просрочка" : metrics.accountsReceivable > 0 ? "Ждёт оплаты" : "Долга нет",
      nav: "finance",
      icon: Clock
    },
    {
      label: "★ Карусель КЭВ",
      val: carouselRow.factText,
      badge: `${metrics.closedDealsCount} ДДУ из ${metrics.totalBookings} броней (${metrics.crDealFromBookPct.toFixed(0)}%)`,
      sub: `План КЭВ ≥ ${carouselRow.planText} · Цель ${carouselRow.goalText}`,
      status: heroStatus(carouselRow.planPct),
      row: carouselRow,
      nav: "conversions",
      icon: Filter
    }
  ];

  const lastDealDate = deals.reduce((mx, d) => (d.date && d.date > mx ? d.date : mx), "");
  // Живая строка метрики: панель всегда показывает актуальные числа, а не снимок на момент клика
  const detailRow = detailModal ? (allMetricsById[detailModal.id] || detailModal) : null;

  // «Состав расчёта», «Разрез» и формула словами для боковой панели метрики
  const buildMetricAnatomy = (row) => {
    const ch = metrics.channelBreakdown;
    const brokers = metrics.brokerStats;
    const pct1 = (x) => `${Number(x).toFixed(1)}%`;
    const cr = (a, b) => (b > 0 ? pct1((a / b) * 100) : "—");
    const chName = (c) => `${c.name}${c.lowSample ? " · мало данных" : ""}`;
    const lowNote = ch.some(c => c.lowSample) ? "Каналы, где меньше 10 квал-лидов, помечены: по ним выводы делать рано." : null;
    const gross = metrics.totalSignedGross;
    const byChannel = (title, headers, mk, note = lowNote) => ({
      title,
      headers,
      rows: ch.map(mk),
      note
    });
    const neg = (v) => `−${fmtRub(v)}`;

    switch (row.id) {
      case "f1":
        return {
          formula: "Σ комиссии по подписанным ДДУ за период (по дате ДДУ)",
          components: [
            { label: "Подписано ДДУ", value: `${metrics.activeDeals.length} шт.` },
            { label: "Комиссия Gross", value: fmtRub(gross), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "ДДУ", "Комиссия"], c => ({ cells: [c.name, String(c.dealsCount), fmtRub(c.chGross)] }), null)
        };
      case "f2":
        return {
          formula: `Gross − выплаты брокерам − УСН (оценка ${pctLabel(CONFIG.usnRate)}) − агрегатор ${pctLabel(CONFIG.aggregatorRate)} − реклама − OPEX − кредит`,
          components: [
            { label: "Gross комиссия", value: fmtRub(gross) },
            { label: "Выплаты брокерам", value: neg(metrics.brokerPayoutsTotal) },
            { label: "Налог УСН (оценка)", value: neg(metrics.taxUsn) },
            { label: "Агрегатор", value: neg(metrics.aggregatorFee) },
            { label: "Реклама", value: neg(metrics.adSpendTotal) },
            { label: "OPEX", value: neg(metrics.opexTotal) },
            { label: "Кредит", value: neg(metrics.creditPayment) },
            { label: "Чистая прибыль", value: fmtRub(metrics.netProfit), strong: true }
          ],
          slice: byChannel("По каналам (оценка)", ["Канал", "Комиссия", "Прибыль канала"], c => ({ cells: [c.name, fmtRub(c.chGross), fmtRub(c.chProfit)], bad: c.chProfit < 0 }), "Прибыль канала считается без OPEX и кредита (они общие), поэтому сумма по каналам больше итоговой.")
        };
      case "f3":
        return {
          formula: "Чистая прибыль ÷ Gross комиссия × 100%",
          components: [
            { label: "Чистая прибыль", value: fmtRub(metrics.netProfit) },
            { label: "Gross комиссия", value: fmtRub(gross) },
            { label: "Рентабельность", value: pct1(metrics.profitabilityPct), strong: true }
          ],
          slice: null,
          sliceNote: "По каналам маржа не считается: OPEX и кредит общие для компании."
        };
      case "f4": {
        const paid = metrics.activeDeals.filter(d => d.status === "paid");
        const pend = metrics.openDeals;
        const projects = Array.from(new Set(metrics.registryDeals.map(d => d.project)));
        return {
          formula: "Σ комиссии по актам, отмеченным оплаченными. Даты оплаты в данных нет, период берётся по дате ДДУ",
          components: [
            { label: `Оплачено актов: ${paid.length}`, value: fmtRub(metrics.cashGrossReceived), strong: true },
            { label: `Ждут оплаты: ${pend.length}${metrics.carryOverCount > 0 ? " (с прошлыми месяцами)" : ""}`, value: fmtRub(metrics.accountsReceivable) },
            { label: "Из них просрочено", value: fmtRub(metrics.overdueReceivable) }
          ],
          slice: {
            title: "По ЖК",
            headers: ["ЖК", "Оплачено", "Ждёт оплаты"],
            rows: projects.map(p => {
              const list = metrics.registryDeals.filter(d => d.project === p);
              const paidSum = list.filter(d => d.status === "paid").reduce((a, d) => a + d.grossComm, 0);
              const waitSum = list.filter(d => d.status === "pending").reduce((a, d) => a + d.grossComm, 0);
              return { cells: [p, fmtRub(paidSum), fmtRub(waitSum)], bad: list.some(isDealOverdue) };
            }),
            note: null
          }
        };
      }
      case "m1":
        return {
          formula: "Рекламный расход ÷ квалифицированные лиды",
          components: [
            { label: "Рекламный расход", value: fmtRub(metrics.adSpendTotal) },
            { label: "Квал-лиды", value: String(metrics.qualLeads) },
            { label: "CPQL", value: fmtRub(metrics.cpql), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Расход", "Квал", "CPQL"], c => ({ cells: [chName(c), fmtRub(c.spend), String(c.qual), c.qual > 0 ? fmtRub(c.chCpql) : "—"], bad: c.qual > 0 && c.chCpql > row.planVal }))
        };
      case "m2":
        return {
          formula: "Рекламный расход ÷ сырые лиды",
          components: [
            { label: "Рекламный расход", value: fmtRub(metrics.adSpendTotal) },
            { label: "Сырые лиды", value: String(metrics.totalLeads) },
            { label: "CPL", value: fmtRub(metrics.cpl), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Расход", "Лиды", "CPL"], c => ({ cells: [c.name, fmtRub(c.spend), String(c.leads), c.leads > 0 ? fmtRub(c.chCpl) : "—"], bad: c.leads > 0 && c.chCpl > row.planVal }), null)
        };
      case "m3":
        return {
          formula: "Σ расходов по каналам за период",
          components: [{ label: "Рекламный бюджет", value: fmtRub(metrics.adSpendTotal), strong: true }],
          slice: byChannel("По каналам", ["Канал", "Расход", "Доля"], c => ({ cells: [c.name, fmtRub(c.spend), metrics.adSpendTotal > 0 ? pct1((c.spend / metrics.adSpendTotal) * 100) : "—"] }), null)
        };
      case "m4":
        return {
          formula: "Σ сырых лидов по каналам за период",
          components: [{ label: "Сырые лиды", value: String(metrics.totalLeads), strong: true }],
          slice: byChannel("По каналам", ["Канал", "Лиды", "Доля"], c => ({ cells: [c.name, String(c.leads), metrics.totalLeads > 0 ? pct1((c.leads / metrics.totalLeads) * 100) : "—"] }), null)
        };
      case "c1": {
        const ok = brokers.reduce((a, b) => a + b.carouselOk, 0);
        const total = brokers.reduce((a, b) => a + b.appointed, 0);
        return {
          formula: "Выезды с показом 2–3 ЖК и фото листов осмотра ÷ все проведённые выезды × 100%",
          components: [
            { label: "Выезды с каруселью и фото", value: String(ok) },
            { label: "Проведено выездов", value: String(total) },
            { label: "Индекс Карусели", value: `${metrics.carouselIndexPct}%`, strong: true }
          ],
          slice: {
            title: "По брокерам",
            headers: ["Брокер", "Выездов", "С каруселью", "Индекс"],
            rows: brokers.map(b => ({ cells: [b.name, String(b.appointed), String(b.carouselOk), `${b.carouselPct}%`], bad: b.carouselPct < NORMS.carouselPct.plan })),
            note: "Индекс считается из компонентов (сумма ÷ сумма), а не средним по брокерам. Разреза по каналам в данных нет."
          }
        };
      }
      case "c2": {
        const leadsTotal = brokers.reduce((a, b) => a + b.qualGiven, 0);
        return {
          formula: "Σ (SLA брокера × его лиды) ÷ Σ лиды (среднее по отделу, взвешенное)",
          components: [
            { label: "Лидов передано брокерам", value: String(leadsTotal) },
            { label: "Лидов у брокеров медленнее нормы", value: `${metrics.slaSlowLeadsPct}%` },
            { label: "SLA по отделу", value: `${metrics.avgSlaMin} мин`, strong: true }
          ],
          slice: {
            title: "По брокерам",
            headers: ["Брокер", "Лидов", "SLA", "Статус"],
            rows: brokers.map(b => ({ cells: [b.name, String(b.qualGiven), `${b.slaMin} мин`, b.slaMin > NORMS.slaMin.plan ? "медленнее нормы" : "в норме"], bad: b.slaMin > NORMS.slaMin.plan })),
            note: "Распределения реакции по лидам в данных нет, поэтому считается среднее по брокеру. Разреза по каналам нет."
          }
        };
      }
      case "c3":
        return {
          formula: "Квал-лиды ÷ сырые лиды × 100%",
          components: [
            { label: "Сырые лиды", value: String(metrics.totalLeads) },
            { label: "Квал-лиды", value: String(metrics.qualLeads) },
            { label: "Конверсия", value: pct1(metrics.crQualPct), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Лиды", "Квал", "Конверсия"], c => ({ cells: [chName(c), String(c.leads), String(c.qual), cr(c.qual, c.leads)], bad: c.leads > 0 && (c.qual / c.leads) * 100 < row.planVal }))
        };
      case "c4":
        return {
          formula: "Выездные показы ÷ квал-лиды × 100%",
          components: [
            { label: "Квал-лиды", value: String(metrics.qualLeads) },
            { label: "Выездные показы", value: String(metrics.totalShowings) },
            { label: "Конверсия", value: pct1(metrics.crShowPct), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Квал", "Показы", "Конверсия"], c => ({ cells: [chName(c), String(c.qual), String(c.showings), cr(c.showings, c.qual)], bad: c.qual > 0 && (c.showings / c.qual) * 100 < row.planVal }))
        };
      case "c5":
        return {
          formula: "Твёрдые брони ÷ выездные показы × 100%",
          components: [
            { label: "Выездные показы", value: String(metrics.totalShowings) },
            { label: "Твёрдые брони", value: String(metrics.totalBookings) },
            { label: "Конверсия", value: pct1(metrics.crBookPct), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Показы", "Брони", "Конверсия"], c => ({ cells: [chName(c), String(c.showings), String(c.bookings), cr(c.bookings, c.showings)], bad: c.showings > 0 && (c.bookings / c.showings) * 100 < row.planVal }))
        };
      case "c6":
        return {
          formula: "Зарегистрированные ДДУ ÷ твёрдые брони × 100%",
          components: [
            { label: "Твёрдые брони", value: String(metrics.totalBookings) },
            { label: "Зарегистрировано ДДУ", value: String(metrics.closedDealsCount) },
            { label: "Конверсия", value: pct1(metrics.crDealFromBookPct), strong: true }
          ],
          slice: byChannel("По каналам", ["Канал", "Брони", "ДДУ", "Конверсия"], c => ({ cells: [chName(c), String(c.bookings), String(c.dealsCount), cr(c.dealsCount, c.bookings)], bad: c.bookings > 0 && (c.dealsCount / c.bookings) * 100 < row.planVal }))
        };
      default:
        return { formula: "Расчёт по демо-данным дашборда", components: [], slice: null };
    }
  };

  // ---------- Водопад P&L: плавающие столбцы, план только там, где он есть в нормах ----------
  const wfSteps = (() => {
    const f1 = allMetricsById.f1;
    const f2 = allMetricsById.f2;
    const m3 = allMetricsById.m3;
    const gross = metrics.totalSignedGross;
    const list = [
      { id: "gross", label: "Gross комиссия", type: "total", val: gross, plan: f1 ? f1.planVal : null, col: C.brass },
      { id: "payout", label: "Выплаты брокерам", type: "cost", val: metrics.brokerPayoutsTotal, plan: null },
      { id: "tax", label: "Налог УСН (оценка)", type: "cost", val: metrics.taxUsn, plan: null },
      { id: "aggr", label: "Агрегатор", type: "cost", val: metrics.aggregatorFee, plan: null },
      { id: "ad", label: "Реклама", type: "cost", val: metrics.adSpendTotal, plan: m3 ? m3.planVal : null },
      { id: "opex", label: "OPEX", type: "cost", val: metrics.opexTotal, plan: CONFIG.opexMonthly * metrics.channelShare },
      { id: "credit", label: "Кредит", type: "cost", val: metrics.creditPayment, plan: CONFIG.creditMonthly * metrics.channelShare },
      { id: "net", label: "Чистая прибыль", type: "total", val: metrics.netProfit, plan: f2 ? f2.planVal : null }
    ];
    const scaleMax = Math.max(gross, 1);
    let run = 0;
    return list.map(st => {
      let start = 0;
      let end = st.val;
      if (st.type === "cost") {
        start = run;
        end = run - st.val;
        run = end;
      } else if (st.id === "gross") {
        run = st.val;
      }
      const lo = Math.max(0, Math.min(start, end));
      const hi = Math.max(0, Math.max(start, end));
      const left = (lo / scaleMax) * 100;
      const width = Math.max(((hi - lo) / scaleMax) * 100, st.val === 0 ? 0 : 0.8);
      const planTick = st.type === "total" && st.plan ? Math.min(100, (st.plan / scaleMax) * 100) : null;
      let planPct = null;
      if (st.plan) {
        planPct = st.type === "total"
          ? Math.round((st.val / st.plan) * 100)
          : st.val > 0 ? Math.round((st.plan / st.val) * 100) : 100;
      }
      return { ...st, left, width, planTick, planPct, shareOfGross: gross > 0 ? Math.round((st.val / gross) * 100) : 0 };
    });
  })();

  const wfDetail = (id) => {
    const rowsOf = (arr) => (
      <div className="space-y-1">
        {arr.map((r, i) => (
          <div key={i} className="flex items-start justify-between gap-3">
            <span style={{ color: C.textSecondary }}>{r[0]}</span>
            <strong className="tabular-nums shrink-0" style={{ color: C.textPrimary }}>{r[1]}</strong>
          </div>
        ))}
      </div>
    );
    switch (id) {
      case "gross":
        return (
          <>
            {rowsOf([["Подписано ДДУ", `${metrics.activeDeals.length} шт.`], ["Комиссия Gross", fmtRub(metrics.totalSignedGross)]])}
            <button type="button" onClick={() => { setEditFactVal(String(allMetricsById.f1.factVal)); setDetailModal(allMetricsById.f1); }} className="px-3 py-1.5 rounded-xl text-xs font-bold kpress" style={{ backgroundColor: C.brassSoft, color: C.brass }}>Открыть разбор метрики →</button>
          </>
        );
      case "payout":
        return rowsOf(metrics.brokerStats.map(b => [`${b.name} · ставка ${b.effectivePct}% · ДДУ ${b.dealCount}`, fmtRub(b.payoutTotal)]));
      case "tax":
        return (
          <>
            {rowsOf([
              ["Ставка УСН", `${pctLabel(CONFIG.usnRate)}${CONFIG.usnRateConfirmed ? "" : " (не подтверждена)"}`],
              ["Поступления за период", fmtRub(metrics.taxIncome)],
              ["Расходы к вычету", fmtRub(metrics.taxExpenses)],
              ["Налоговая база", fmtRub(metrics.taxBase)]
            ])}
            <div style={{ color: C.textTertiary }}>В расходы идут только выплаты брокерам, отмеченные выплаченными. Это оценка, не расчёт для декларации.</div>
          </>
        );
      case "aggr":
        return rowsOf([["Ставка агрегатора", pctLabel(CONFIG.aggregatorRate)], ["База: Gross комиссия", fmtRub(metrics.totalSignedGross)]]);
      case "ad":
        return rowsOf(metrics.channelBreakdown.map(c => [c.name, fmtRub(c.spend)]));
      case "opex":
        return <div style={{ color: C.textSecondary }}>Постоянный расход из CONFIG ({fmtRub(CONFIG.opexMonthly)} в месяц). День платежа не задан, поэтому в прогноз по дням он не входит.</div>;
      case "credit":
        return <div style={{ color: C.textSecondary }}>Платёж по кредиту {fmtRub(CONFIG.creditMonthly)} в месяц. Для налога учитывается: {CONFIG.creditDeductMode === "full" ? "весь платёж" : CONFIG.creditDeductMode === "interest" ? "только проценты" : "не учитывается"} (уточнить у бухгалтера).</div>;
      case "net":
        return (
          <button type="button" onClick={() => { setEditFactVal(String(allMetricsById.f2.factVal)); setDetailModal(allMetricsById.f2); }} className="px-3 py-1.5 rounded-xl text-xs font-bold kpress" style={{ backgroundColor: C.brassSoft, color: C.brass }}>Открыть разбор метрики →</button>
        );
      default:
        return null;
    }
  };

  // ---------- Воронка продаж: шаги, узкое место ----------
  const funnelStages = [
    { id: "leads", label: "Сырые лиды", count: metrics.totalLeads },
    { id: "qual", label: "Квал-лиды", count: metrics.qualLeads },
    { id: "show", label: "Выездные показы", count: metrics.totalShowings },
    { id: "book", label: "Твёрдые брони", count: metrics.totalBookings },
    { id: "deal", label: "ДДУ", count: metrics.closedDealsCount }
  ];
  const funnelStepRows = ["c3", "c4", "c5", "c6"].map(id => allMetricsById[id]);
  const funnelWeakest = funnelStepRows.reduce((w, r) => (r && (!w || r.planPct < w.planPct) ? r : w), null);
  const funnelHasBottleneck = Boolean(funnelWeakest) && statusLevel(funnelWeakest.planPct) !== "ok";

  // История и динамика: только по всем каналам, пока в HISTORY нет данных, ничего не показываем
  const prevKey = prevMonthKey(metrics.monthKey);
  const histPrev = selectedChannel === "all" ? (HISTORY[prevKey] || null) : null;
  const renderDyn = (row) => {
    if (!row || !histPrev || typeof histPrev[row.id] !== "number") return null;
    const c = describeChange(row, histPrev[row.id]);
    const Arr = c.zero ? null : c.up ? ArrowUpRight : ArrowDownRight;
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums" style={{ color: c.zero ? C.textSecondary : c.good ? C.green : C.red }}>
        {Arr && <Arr size={12} />}
        к {monthShort(prevKey)}: {c.text}{c.pct ? ` · ${c.pct}` : ""}
      </span>
    );
  };
  const historySeries = (id) => {
    if (selectedChannel !== "all") return null;
    return Object.keys(HISTORY)
      .filter(k => k < metrics.monthKey && typeof HISTORY[k][id] === "number")
      .sort()
      .slice(-5)
      .map(k => ({ key: k, value: HISTORY[k][id] }));
  };
  // Накопленно по дням внутри месяца: только для того, что реально считается по датам сделок
  const dailyCumulative = (id) => {
    if (id !== "f1" && id !== "f4") return null;
    const n = getToday().getDate();
    if (n < 2) return null;
    const per = Array.from({ length: n }, () => 0);
    metrics.activeDeals.forEach(d => {
      if (id === "f4" && d.status !== "paid") return;
      const day = parseISODate(d.date).getDate();
      if (day >= 1 && day <= n) per[day - 1] += d.grossComm;
    });
    let c = 0;
    const cum = per.map(v => (c += v));
    return cum[cum.length - 1] > 0 ? cum : null;
  };

  const currentChannelName = selectedChannel === "all" ? "Все каналы" : (metrics.channelBreakdown[0]?.name || selectedChannel);
  const channelChip = (id) => {
    const unaware = CHANNEL_UNAWARE_IDS.includes(id);
    return (
      <span
        className="px-2 py-0.5 rounded-full text-xs font-bold"
        style={{ backgroundColor: unaware ? "rgba(255,255,255,0.06)" : C.blueSoft, color: unaware ? C.textSecondary : C.blue }}
      >
        Канал: {unaware ? "не влияет" : "влияет"}
      </span>
    );
  };

  const payoutToday = getToday();
  const payoutView = (d) => {
    const info = getPayoutInfo(d, payoutToday);
    if (info.status === "paid") {
      return { text: "Выплачена", col: C.green, bg: C.greenSoft, Icon: Check, due: info.due };
    }
    if (info.status === "unavailable") {
      return { text: "Не рассчитана — нет подтверждённого поступления", col: C.textTertiary, bg: "rgba(255,255,255,0.05)", Icon: Clock, due: null };
    }
    if (info.status === "due") {
      const late = daysBetween(info.due, payoutToday);
      return {
        text: late > 0 ? `Срок наступил ${late} дн. назад` : "Срок сегодня",
        col: late > 0 ? C.red : C.amber,
        bg: late > 0 ? C.redSoft : C.amberSoft,
        Icon: Clock,
        due: info.due
      };
    }
    return { text: `Запланирована на ${fmtDM(info.due)}`, col: C.textSecondary, bg: "rgba(255,255,255,0.06)", Icon: Clock, due: info.due };
  };

  const isDealOverdue = (d) => d.status === "pending" && getDealAge(d) > CONFIG.overdueDays;
  const dealInAge = (d, age) => {
    if (age === "all") return true;
    if (d.status !== "pending") return false;
    if (age === "0-7") return getDealAge(d) <= 7;
    if (age === "8-15") return getDealAge(d) > 7 && getDealAge(d) <= CONFIG.overdueDays;
    return getDealAge(d) > CONFIG.overdueDays;
  };

  const visibleDeals = useMemo(() => {
    const q = dealSearch.trim().toLowerCase();
    const list = metrics.registryDeals.filter(d => {
      if (dealFilter === "pending" && d.status !== "pending") return false;
      if (dealFilter === "overdue" && !(d.status === "pending" && getDealAge(d) > CONFIG.overdueDays)) return false;
      if (dealFilter === "paid" && d.status !== "paid") return false;
      if (!dealInAge(d, dealAge)) return false;
      if (q) {
        // При включённом 152-ФЗ искать по скрытым ФИО нельзя: это раскрыло бы данные
        const hay = [d.id, d.project, d.brokerName, maskPII ? "" : d.client].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const payoutKey = (d) => (d.payoutPaid ? Infinity : getPayoutInfo(d, getToday()).due.getTime());
    const cmp = {
      overdue: (a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || (a.status === "pending" ? getDealAge(b) - getDealAge(a) : String(b.date).localeCompare(String(a.date))),
      date: (a, b) => String(b.date).localeCompare(String(a.date)),
      amount: (a, b) => b.grossComm - a.grossComm,
      payout: (a, b) => payoutKey(a) - payoutKey(b)
    }[dealSort];
    return [...list].sort(cmp);
  }, [metrics.registryDeals, dealFilter, dealAge, dealSearch, dealSort, maskPII]);

  const dealGroups = useMemo(() => {
    if (!dealGroup) return [{ key: "all", project: null, deals: visibleDeals }];
    const map = new Map();
    visibleDeals.forEach(d => {
      if (!map.has(d.project)) map.set(d.project, []);
      map.get(d.project).push(d);
    });
    return Array.from(map.entries()).map(([project, list]) => ({ key: project, project, deals: list }));
  }, [visibleDeals, dealGroup]);

  const registryTotals = useMemo(() => ({
    count: visibleDeals.length,
    gross: visibleDeals.reduce((a, d) => a + d.grossComm, 0),
    payout: visibleDeals.reduce((a, d) => a + d.brokerPayout, 0),
    unpaid: visibleDeals.filter(d => d.status === "pending").reduce((a, d) => a + d.grossComm, 0)
  }), [visibleDeals]);

  const agingBuckets = useMemo(() => [
    { id: "0-7", label: "0–7 дн." },
    { id: "8-15", label: `8–${CONFIG.overdueDays} дн.` },
    { id: "16+", label: `>${CONFIG.overdueDays} дн.` }
  ].map(b => {
    const list = metrics.registryDeals.filter(d => dealInAge(d, b.id));
    return { ...b, count: list.length, sum: list.reduce((a, d) => a + d.grossComm, 0) };
  }), [metrics.registryDeals]);

  const resetDealFilters = () => {
    setDealFilter("all");
    setDealAge("all");
    setDealSearch("");
  };

  // Главное действие по строке: самое частое, без соседней корзины. Остальное в меню «⋯»
  const primaryDealAction = (d) => {
    if (d.status === "pending") return { label: "✓ Оплачено", run: () => handleMarkDealPaid(d.id), tone: "green" };
    if (!d.payoutPaid) return { label: "Выплачено", run: () => handleMarkPayoutPaid(d.id), tone: "neutral" };
    return null;
  };
  const openRowMenu = (e, d) => {
    e.stopPropagation();
    if (openMenu && openMenu.id === d.id) {
      setOpenMenu(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const below = window.innerHeight - r.bottom > 220;
    setOpenMenu({
      id: d.id,
      right: Math.max(8, window.innerWidth - r.right),
      ...(below ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 })
    });
  };
  const renderDealActions = (d) => {
    const prim = primaryDealAction(d);
    return (
      <div className="inline-flex items-center gap-1.5">
        {prim && (
          <button
            type="button"
            onClick={prim.run}
            className="px-3 py-1.5 rounded-xl text-xs font-bold kpress"
            style={prim.tone === "green"
              ? { backgroundColor: C.greenSoft, color: C.green, border: "1px solid rgba(79,169,125,0.35)" }
              : { backgroundColor: C.surface, color: C.textSecondary, border: `1px solid ${C.border}` }}
          >
            {prim.label}
          </button>
        )}
        <button
          type="button"
          onClick={(e) => openRowMenu(e, d)}
          aria-haspopup="menu"
          aria-expanded={Boolean(openMenu && openMenu.id === d.id)}
          aria-label={`Другие действия по сделке ${d.id}`}
          className="p-2 rounded-xl kpress"
          style={{ backgroundColor: C.surface, color: C.textSecondary, border: `1px solid ${C.border}` }}
        >
          <MoreHorizontal size={15} />
        </button>
      </div>
    );
  };

  const dealPill = (d) => {
    const overdue = isDealOverdue(d);
    return {
      bg: d.status === "paid" ? C.greenSoft : overdue ? C.redSoft : C.amberSoft,
      col: d.status === "paid" ? C.green : overdue ? C.red : C.amber
    };
  };

  const renderDealCard = (d) => {
    const overdue = isDealOverdue(d);
    const pill = dealPill(d);
    const pv = payoutView(d);
    const PvIcon = pv.Icon;
    return (
      <div
        key={d.id}
        className="p-3.5 rounded-2xl space-y-2 tabular-nums"
        style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${overdue ? C.red : C.border}` }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-xs" style={{ color: C.textPrimary }}>
            {d.id} · {formatClientPII(d.client, maskPII)} ({d.project})
          </span>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold shrink-0" style={{ backgroundColor: pill.bg, color: pill.col }}>
            {d.status === "paid" ? "✓ Оплачен в ДДС" : overdue ? `Просрочка ${getDealAge(d)} дн.` : `Ждёт ${getDealAge(d)} дн.`}
          </span>
        </div>
        <div className="text-xs" style={{ color: C.textSecondary }}>
          Брокер: <strong style={{ color: C.textPrimary }}>{d.brokerName}</strong> ({d.effectivePct}%) · Квартира: {fmtRub(d.price)}
        </div>
        <span className="px-2 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1" style={{ backgroundColor: pv.bg, color: pv.col }}>
          <PvIcon size={11} /> Выплата: {pv.text}
        </span>
        <div className="flex items-center justify-between gap-2 pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
          <div>
            <div className="text-xs" style={{ color: C.textTertiary }}>Комиссия Gross / Брокеру</div>
            <div className="text-xs font-bold" style={{ color: C.textPrimary }}>
              {fmtRub(d.grossComm)} <span style={{ color: C.textSecondary }}>/ {fmtRub(d.brokerPayout)}</span>
            </div>
          </div>
          {renderDealActions(d)}
        </div>
      </div>
    );
  };

  const renderDealRow = (d) => {
    const overdue = isDealOverdue(d);
    const pill = dealPill(d);
    const pv = payoutView(d);
    const PvIcon = pv.Icon;
    return (
      <tr key={d.id} style={{ borderBottom: `1px solid ${C.hairline}` }}>
        <td className="py-3 px-3">
          <div className="font-bold" style={{ color: C.textPrimary }}>{d.id}</div>
          <div className="text-xs" style={{ color: C.textTertiary }}>{fmtDMY(parseISODate(d.date))}</div>
        </td>
        <td className="py-3 px-3">
          <div className="font-bold" style={{ color: C.textPrimary }}>{formatClientPII(d.client, maskPII)}</div>
          <div className="text-xs" style={{ color: C.textSecondary }}>{d.project}</div>
        </td>
        <td className="py-3 px-3" style={{ color: C.textSecondary }}>{d.brokerName} ({d.effectivePct}%)</td>
        <td className="py-3 px-3 text-right" style={{ color: C.textSecondary }}>{fmtRub(d.price)}</td>
        <td className="py-3 px-3 text-right font-bold" style={{ color: C.textPrimary }}>{fmtRub(d.grossComm)}</td>
        <td className="py-3 px-3 text-right" style={{ color: C.textSecondary }}>{fmtRub(d.brokerPayout)}</td>
        <td className="py-3 px-3" style={{ color: C.textSecondary }}>{fmtDM(pv.due)}</td>
        <td className="py-3 px-3">
          <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1" style={{ backgroundColor: pv.bg, color: pv.col }}>
            <PvIcon size={11} /> {pv.text}
          </span>
        </td>
        <td className="py-3 px-3 text-right font-bold" style={{ color: d.status === "paid" ? C.textTertiary : overdue ? C.red : C.textPrimary }}>
          {d.status === "paid" ? "—" : getDealAge(d)}
        </td>
        <td className="py-3 px-3 text-center">
          <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1" style={{ backgroundColor: pill.bg, color: pill.col }}>
            {d.status === "paid" ? <Check size={11} /> : <Clock size={11} />}
            {d.status === "paid" ? "Оплачен (ДДС)" : overdue ? "Просрочка" : "В пути"}
          </span>
        </td>
        <td className="py-3 px-3 text-right">{renderDealActions(d)}</td>
      </tr>
    );
  };

  const ownerOptions = useMemo(() => {
    const set = new Set(["CEO / РОП", "Координатор", "Директолог"]);
    metrics.brokerStats.forEach(b => set.add(b.name));
    kanbanTasks.forEach(t => { if (t.owner) set.add(t.owner); });
    return Array.from(set);
  }, [metrics.brokerStats, kanbanTasks]);
  const kanbanOverdueCount = kanbanTasks.filter(t => taskDueInfo(t, getToday()).state === "late").length;

  // Суммы по открытым задачам раздельно: потери (оценка), замороженные деньги, затраты. Складывать их в одно число нельзя
  const lossTotals = useMemo(() => {
    const acc = { loss: 0, frozen: 0, cost: 0 };
    kanbanTasks
      .filter(t => t.col !== "completed")
      .forEach(t => { acc[getLossKind(t)] += Number(t.lossRub) || 0; });
    return acc;
  }, [kanbanTasks]);

  // ---------- «Деньги на N дней» ----------
  const cashForecast = useMemo(() => {
    const today = getToday();
    const horizon = CONFIG.forecastDays;
    const end = addDays(today, horizon);
    const scope = selectedChannel === "all" ? deals : deals.filter(d => d.channelId === selectedChannel);
    const items = [];
    scope.forEach(d => {
      if (d.payoutPaid) return;
      const info = getPayoutInfo(d, today);
      const late = info.due < today;
      const when = late ? today : info.due;
      if (when > end) return;
      items.push({
        key: `p_${d.id}`,
        date: when,
        dueDate: info.due,
        late,
        label: `Выплата брокеру ${d.brokerName} · ${d.id}`,
        amount: d.brokerPayout,
        actUnpaid: d.status === "pending"
      });
    });
    const undated = [];
    if (selectedChannel === "all") {
      [
        { key: "opex", label: "OPEX", amount: CONFIG.opexMonthly, day: CONFIG.opexPayDay },
        { key: "credit", label: "Платёж по кредиту", amount: CONFIG.creditMonthly, day: CONFIG.creditPayDay }
      ].forEach(r => {
        if (!r.day) {
          undated.push({ label: r.label, amount: r.amount });
          return;
        }
        for (let i = 0; i <= horizon; i++) {
          const dt = addDays(today, i);
          if (dt.getDate() === r.day) items.push({ key: `${r.key}_${toISODate(dt)}`, date: dt, late: false, label: r.label, amount: r.amount });
        }
      });
      undated.push({ label: "Налог УСН (оценка за месяц)", amount: metrics.taxUsn });
    }
    // Сначала просроченные (старые выше), затем по датам
    items.sort((a, b) => (b.late ? 1 : 0) - (a.late ? 1 : 0) || a.date - b.date || (a.dueDate || 0) - (b.dueDate || 0) || b.amount - a.amount);

    const days = Array.from({ length: horizon + 1 }, (_, i) => ({ i, date: addDays(today, i), out: 0 }));
    items.forEach(it => { days[Math.min(horizon, Math.max(0, daysBetween(today, it.date)))].out += it.amount; });

    const totalOut = items.reduce((a, it) => a + it.amount, 0);
    const dueNowOut = items.filter(it => it.dueDate && it.dueDate <= today).reduce((a, it) => a + it.amount, 0);
    const actUnpaidOut = items.filter(it => it.actUnpaid && it.dueDate && it.dueDate <= today).reduce((a, it) => a + it.amount, 0);

    const pending = scope.filter(d => d.status === "pending");
    const expectedList = pending.map(d => {
      const rule = CONFIG.collect.find(c => getDealAge(d) <= c.maxDays) || CONFIG.collect[CONFIG.collect.length - 1];
      return { id: d.id, amount: d.grossComm, p: rule.p, expected: Math.round(d.grossComm * rule.p), days: getDealAge(d) };
    });
    const expectedIn = expectedList.reduce((a, e) => a + e.expected, 0);

    const raw = String(manualBalance).trim();
    const balance = raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : null;
    let gapDate = null;
    let endBalance = null;
    if (balance !== null) {
      let cum = 0;
      for (const d of days) {
        cum += d.out;
        if (gapDate === null && balance - cum < 0) gapDate = d.date;
      }
      endBalance = balance - cum;
    }
    return { today, items, days, undated, totalOut, dueNowOut, actUnpaidOut, expectedList, expectedIn, balance, gapDate, endBalance };
  }, [deals, selectedChannel, manualBalance, metrics.taxUsn]);

  // ---------- Контекст и заголовок-вывод ----------
  const todayD = getToday();
  const overviewContext = `1–${todayD.getDate()} ${MONTHS_SHORT_RU[todayD.getMonth()]} ${todayD.getFullYear()} (MTD) · ${currentChannelName} · сделки до ${lastDealDate ? fmtDM(parseISODate(lastDealDate)) : "—"} · ДЕМО`;
  let overviewHeadline = `Чистая прибыль ${netProfitRow.planPct}% плана`;
  if (metrics.accountsReceivable > 0) {
    overviewHeadline += `, но ${fmtRub(metrics.accountsReceivable)} ещё не получены`;
    if (metrics.overdueReceivable > 0) overviewHeadline += `, из них ${fmtRub(metrics.overdueReceivable)} просрочены`;
  }
  if (cashForecast.dueNowOut > 0) overviewHeadline += `. Выплаты брокерам, срок которых наступил: ${fmtRub(cashForecast.dueNowOut)}`;

  // ---------- Задача по просроченной сделке ----------
  const createTaskForDeal = (deal) => {
    const existing = kanbanTasks.find(t => t.dealId === deal.id && t.col !== "completed");
    if (existing) {
      triggerToast(`Задача по ${deal.id} уже в работе`, "Открыть Канбан →", () => setActiveNav("kanban"));
      return;
    }
    const f4 = allMetricsById.f4;
    const newT = {
      id: "t_" + Date.now(),
      metricId: f4 && !f4.isManual ? "f4" : null,
      dealId: deal.id,
      baselineText: f4 && !f4.isManual ? f4.factText : null,
      baseline: f4 && !f4.isManual
        ? { value: f4.factVal, text: f4.factText, periodKey: metrics.monthKey, periodLabel: metrics.periodLabel, channelId: selectedChannel, channelName: currentChannelName }
        : null,
      lossKind: "frozen",
      col: "todo",
      title: `Дожать оплату акта ДДУ ${deal.id} (${getDealAge(deal)} дн. ожидания)`,
      metric: "Поступившая выручка (ДДС)",
      owner: "Координатор",
      due: toISODate(getToday()),
      lossRub: deal.grossComm,
      loss: `Заморожено ${fmtRub(deal.grossComm)} в дебиторке`,
      priority: "critical"
    };
    setKanbanTasks(prev => [newT, ...prev]);
    appendAudit("CEO / РОП", `Поставлена задача в Канбан по просроченному акту ${deal.id} (${fmtRub(deal.grossComm)})`);
    triggerToast(`Задача по ${deal.id} добавлена в Канбан`, "Перейти в Канбан →", () => setActiveNav("kanban"));
  };

  // ---------- «Что требует внимания» ----------
  const TASK_COL_LABEL = { todo: "К исполнению", in_progress: "В работе" };
  const attentionItems = (() => {
    const list = [];
    [...metrics.overdueDeals].sort((a, b) => b.grossComm - a.grossComm).forEach(d => {
      const payoutNote = getPayoutInfo(d, todayD).status !== "planned" && !d.payoutPaid ? ` · выплата брокеру ${fmtRub(d.brokerPayout)} уже должна быть сделана` : "";
      list.push({
        key: `deal_${d.id}`,
        kind: "deal",
        deal: d,
        title: `Просрочен акт ${d.id}`,
        chip: `Заморожено ${fmtRub(d.grossComm)}`,
        chipCol: C.red,
        chipBg: C.redSoft,
        detail: `${d.project} · ожидание ${getDealAge(d)} дн. (норма ≤ ${CONFIG.overdueDays})${payoutNote}`,
        task: kanbanTasks.find(t => t.col !== "completed" && t.dealId === d.id)
      });
    });
    if (metrics.slaSlowBrokers.length > 0 && allMetricsById.c2) {
      list.push({
        key: "sla",
        kind: "metric",
        metric: allMetricsById.c2,
        title: "SLA первого звонка медленнее нормы",
        chip: `${metrics.slaSlowBrokers.length} из ${metrics.brokerStats.length} брокеров`,
        chipCol: C.amber,
        chipBg: C.amberSoft,
        detail: `${metrics.slaSlowBrokers.map(b => `${b.name} — ${b.slaMin} мин`).join(", ")} при норме ≤ ${NORMS.slaMin.plan} мин · на них ${metrics.slaSlowLeadsPct}% лидов`,
        task: kanbanTasks.find(t => t.col !== "completed" && t.metricId === "c2")
      });
    }
    topDeviations.filter(dev => !(dev.id === "c2" && metrics.slaSlowBrokers.length > 0)).forEach(dev => {
      const est = Math.max(0, 100 - dev.planPct) * 15000;
      list.push({
        key: `dev_${dev.id}`,
        kind: "metric",
        metric: dev,
        title: dev.name,
        chip: `${dev.planPct}% плана · потери ~${fmtRub(est)} (оценка)`,
        chipCol: statusColor(dev.planPct),
        chipBg: statusBg(dev.planPct),
        detail: `Факт ${dev.factText} при плане ${dev.planText}`,
        task: kanbanTasks.find(t => t.col !== "completed" && t.metricId === dev.id)
      });
    });
    return list.slice(0, 5);
  })();

  // ---------- Тренд: накопленная выручка по дням vs линейный план ----------
  const trend = (() => {
    const year = todayD.getFullYear();
    const month = todayD.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = todayD.getDate();
    const planTotal = NORMS.grossRevenue.plan * metrics.channelShare;
    const perDay = Array.from({ length: daysInMonth }, () => 0);
    metrics.activeDeals.forEach(d => {
      const day = parseISODate(d.date).getDate();
      if (day >= 1 && day <= daysInMonth) perDay[day - 1] += d.grossComm;
    });
    let cum = 0;
    const fact = [];
    for (let i = 0; i < today; i++) {
      cum += perDay[i];
      fact.push(cum);
    }
    const planToDate = (planTotal / daysInMonth) * today;
    const ymax = Math.max(planTotal, ...fact, 1);
    return { daysInMonth, today, planTotal, fact, planToDate, ymax };
  })();
  const TW = 320;
  const TH = 120;
  const TP = 8;
  const tx = (day) => TP + ((day - 1) / Math.max(1, trend.daysInMonth - 1)) * (TW - 2 * TP);
  const ty = (v) => TH - 14 - (v / trend.ymax) * (TH - 24);
  const factPath = trend.fact.map((v, i) => `${i === 0 ? "M" : "L"} ${tx(i + 1).toFixed(1)} ${ty(v).toFixed(1)}`).join(" ");
  const planPath = `M ${tx(1).toFixed(1)} ${ty(trend.planTotal / trend.daysInMonth).toFixed(1)} L ${tx(trend.daysInMonth).toFixed(1)} ${ty(trend.planTotal).toFixed(1)}`;

  // ---------- Три строки-сводки ----------
  const summaryRows = [
    { nav: "finance", title: "Финансы", rows: financeRows },
    { nav: "marketing", title: "Маркетинг", rows: marketingRows },
    { nav: "conversions", title: "Конверсии", rows: conversionRows }
  ].map(g => {
    const okCount = g.rows.filter(r => statusLevel(r.planPct) === "ok").length;
    const worst = [...g.rows].sort((a, b) => a.planPct - b.planPct)[0];
    return { ...g, okCount, worst };
  });

  return (
    <div
      className="min-h-screen w-full flex flex-col lg:flex-row selection:bg-amber-500/25 pb-28 lg:pb-0"
      style={{
        background: `radial-gradient(circle at 18% 0%, rgba(201,162,39,0.08), transparent 28%), radial-gradient(circle at 100% 18%, rgba(91,141,239,0.06), transparent 30%), ${C.appBg}`,
        color: C.textPrimary,
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
      }}
    >
      <style>{`
        .kcard {
          backdrop-filter: blur(18px) saturate(125%);
          -webkit-backdrop-filter: blur(18px) saturate(125%);
          background-image: linear-gradient(180deg, rgba(255,255,255,0.025), rgba(255,255,255,0));
          box-shadow: 0 12px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.035);
          transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
        }
        .kpress {
          transition: transform 0.16s cubic-bezier(0.34,1.56,0.64,1), opacity 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .kpress:active { transform: translateY(1px) scale(0.97); }
        .k-interactive-card { cursor: pointer; }
        @keyframes kSheetUp { from { transform: translateY(28px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes kPanelIn { from { transform: translateX(36px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .k-panel { animation: kSheetUp 200ms ease-out; }
        @media (min-width: 1024px) { .k-panel { animation-name: kPanelIn; } }
        button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible,
        [role="button"]:focus-visible, [tabindex]:focus-visible {
          outline: 2px solid #C9A227;
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
          .kpress:active { transform: none; }
        }
        .k-interactive-card:hover {
          border-color: rgba(201,162,39,0.38) !important;
          box-shadow: 0 16px 34px rgba(0,0,0,0.32), 0 0 0 1px rgba(201,162,39,0.08);
        }
        .kcta {
          background: linear-gradient(135deg, #E3C23C 0%, #C9A227 55%, #A47E18 100%) !important;
          color: #14171F !important;
          border: 1px solid rgba(240,210,122,0.58) !important;
          box-shadow: 0 10px 24px rgba(201,162,39,0.22), inset 0 1px 0 rgba(255,255,255,0.22);
        }
        .k-nav-dock {
          background: rgba(24,28,38,0.78) !important;
          border: 1px solid rgba(255,255,255,0.085) !important;
          box-shadow: 0 18px 42px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.045) !important;
          backdrop-filter: blur(28px) saturate(145%);
          -webkit-backdrop-filter: blur(28px) saturate(145%);
        }
      `}</style>

      {/* ВСПЛЫВАЮЩИЙ ТОСТ С ДЕЙСТВИЕМ (UX-105, UX-515) */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-24 lg:bottom-8 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-2xl" style={{ backgroundColor: "#181C26", border: `1px solid ${C.brass}`, color: C.textPrimary }}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2 size={16} color={C.brass} className="shrink-0" />
            <span>{toast.message}</span>
          </div>
          {toast.actionLabel && (
            <button
              onClick={() => {
                toast.onAction?.();
                setToast(null);
              }}
              className="px-2.5 py-1 rounded-xl text-xs font-bold shrink-0 kpress"
              style={{ backgroundColor: C.brassSoft, color: C.brass }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}

      {/* ПЛАВАЮЩАЯ КНОПКА БЫСТРОГО ДЕЙСТВИЯ НА ЛЮБОМ ЭКРАНЕ (FAB +, UX-501) */}
      <div className="fixed bottom-24 lg:bottom-8 right-4 z-40 flex flex-col items-end gap-2">
        {fabOpen && (
          <div
            className="p-2 rounded-2xl shadow-2xl flex flex-col gap-1.5 min-w-[225px]"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.brass}` }}
          >
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setShowNewDealModal(true);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center justify-between kpress"
              style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary }}
            >
              <span>+ Новая сделка ДДУ</span>
              <Wallet size={14} style={{ color: C.brass }} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setShowNewTaskModal(true);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center justify-between kpress"
              style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary }}
            >
              <span>+ Задача в Канбан РНП</span>
              <Kanban size={14} style={{ color: C.brass }} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setShowNewTaskModal(true);
                setTimeout(() => toggleDictation("task"), 180);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center justify-between kpress"
              style={{ backgroundColor: C.brassSoft, color: C.brass }}
            >
              <span>Задача голосом</span>
              <Mic size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setShowAuditModal(true);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center justify-between kpress"
              style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
            >
              <span>Журнал изменений ({auditLog.length})</span>
              <History size={14} style={{ color: C.brass }} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                toggleSpeakText(liveAiSummary);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center justify-between kpress"
              style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
            >
              <span>{isSpeaking ? "Остановить брифинг" : "Озвучить сводку CEO"}</span>
              <Volume2 size={14} style={{ color: C.brass }} />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setFabOpen(!fabOpen)}
          aria-label="Быстрое действие"
          className="w-12 h-12 rounded-full flex items-center justify-center shadow-2xl kpress kcta"
        >
          {fabOpen ? <X size={20} strokeWidth={2.6} /> : <Plus size={22} strokeWidth={2.8} />}
        </button>
      </div>

      {/* МОБИЛЬНЫЙ ВЕРХНИЙ APP-BAR */}
      <header
        className="lg:hidden sticky top-0 z-30 px-4 py-3 flex items-center justify-between"
        style={{
          backgroundColor: "rgba(11,14,20,0.82)",
          backdropFilter: "blur(20px) saturate(140%)",
          WebkitBackdropFilter: "blur(20px) saturate(140%)",
          borderBottom: `1px solid ${C.hairline}`
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center justify-center rounded-2xl"
            style={{ width: 36, height: 36, backgroundColor: C.brassSoft, border: "1px solid rgba(201,162,39,0.35)" }}
          >
            <Logo size={20} />
          </div>
          <Wordmark subtitle={`${NAV_ITEMS.find(n => n.id === activeNav)?.shortLabel.toUpperCase()} · ВОРОНЕЖ`} />
        </div>

        <div className="flex items-center gap-2">
          <span
            className="px-2 py-0.5 rounded-full text-xs font-bold"
            style={{ backgroundColor: C.amberSoft, color: C.amber, border: `1px solid ${C.amber}` }}
          >
            ДЕМО
          </span>
          <button
            onClick={() => setShowAuditModal(true)}
            className="w-9 h-9 rounded-full flex items-center justify-center kpress"
            style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}
            aria-label="Журнал изменений"
          >
            <History size={16} />
          </button>
          <button
            onClick={() => setAiOpen(!aiOpen)}
            className="w-9 h-9 rounded-full flex items-center justify-center kpress"
            style={{
              backgroundColor: aiOpen ? C.brass : C.surfaceRaised,
              color: aiOpen ? "#14171F" : C.brass,
              border: `1px solid ${aiOpen ? C.brass : C.border}`
            }}
            aria-label="Сводка-помощник"
          >
            <Bot size={17} />
          </button>
          <button
            onClick={() => setShowNewDealModal(true)}
            className="px-3.5 h-9 rounded-full text-xs font-bold flex items-center gap-1 kpress kcta"
          >
            <Plus size={14} strokeWidth={2.6} />
            <span>ДДУ</span>
          </button>
        </div>
      </header>

      {/* ЛЕВЫЙ САЙДБАР (ПК ≥ 1024px) */}
      <aside
        className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between p-5 lg:min-h-screen"
        style={{
          backgroundColor: "rgba(15,18,25,0.85)",
          backdropFilter: "blur(24px)",
          borderRight: `1px solid ${C.border}`
        }}
      >
        <div>
          <div className="flex items-center gap-3 px-2 py-2 relative">
            <div
              className="flex items-center justify-center rounded-2xl"
              style={{ width: 40, height: 40, backgroundColor: C.brassSoft, border: "1px solid rgba(201,162,39,0.35)" }}
            >
              <Logo size={22} />
            </div>
            <Wordmark subtitle="ECONOMIC ENGINE · РНП" />
          </div>

          <div className="mt-6 px-2 text-xs font-bold uppercase tracking-wider" style={{ color: C.textTertiary }}>
            Контуры управления
          </div>

          <nav className="mt-2.5 flex flex-col gap-1.5">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-2xl text-left kpress"
                  style={{
                    background: active
                      ? `linear-gradient(145deg, rgba(201,162,39,0.18), ${C.surfaceRaised})`
                      : "transparent",
                    color: active ? C.textPrimary : C.textSecondary,
                    border: `1px solid ${active ? "rgba(201,162,39,0.42)" : "transparent"}`
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      size={18}
                      style={{
                        color: active ? C.brass : C.textTertiary,
                        filter: active ? "drop-shadow(0 0 8px rgba(201,162,39,0.45))" : "none"
                      }}
                    />
                    <div>
                      <div className="text-xs font-bold leading-tight" style={{ color: active ? C.textPrimary : C.textSecondary }}>
                        {item.label}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: C.textTertiary }}>{item.sub}</div>
                    </div>
                  </div>
                  {item.badge && (
                    <span
                      className="px-2 py-0.5 text-xs font-bold rounded-full"
                      style={{
                        backgroundColor: item.id === "finance" ? C.redSoft : C.brassSoft,
                        color: item.id === "finance" ? C.red : C.brass,
                        border: `1px solid ${item.id === "finance" ? "rgba(226,87,76,0.3)" : "rgba(201,162,39,0.3)"}`
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2.5 mt-8 pt-4" style={{ borderTop: `1px solid ${C.hairline}` }}>
          <button
            onClick={() => setAiOpen(!aiOpen)}
            className="w-full p-3.5 rounded-2xl text-left flex items-center justify-between kpress"
            style={{
              background: `linear-gradient(145deg, rgba(201,162,39,0.16), ${C.surface})`,
              border: "1px solid rgba(201,162,39,0.35)"
            }}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles size={17} style={{ color: C.brass }} />
              <div>
                <div className="text-xs font-bold" style={{ color: C.textPrimary }}>Сводка-помощник</div>
                <div className="text-xs" style={{ color: C.textSecondary }}>Ответы по расчётам дашборда</div>
              </div>
            </div>
            <ChevronRight size={14} style={{ color: C.brass }} />
          </button>

          <button
            onClick={() => setShowAuditModal(true)}
            className="w-full px-3.5 py-2.5 rounded-2xl text-left flex items-center justify-between text-xs font-semibold kpress"
            style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}
          >
            <span className="flex items-center gap-2">
              <History size={14} style={{ color: C.brass }} />
              <span>Журнал аудита</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
              {auditLog.length}
            </span>
          </button>

          <div className="px-2 flex items-center justify-between text-xs" style={{ color: C.textTertiary }}>
            <span>ДЕМО · сделки до {lastDealDate ? fmtDMY(parseISODate(lastDealDate)) : "—"}</span>
            <span>Сегодня: {fmtDMY(getToday())}</span>
          </div>
        </div>
      </aside>

      {/* ПЛАВАЮЩИЙ НИЖНИЙ ДОК НА СМАРТФОНЕ */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pt-2 pointer-events-none"
        style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}
      >
        <nav
          aria-label="Мобильная навигация"
          className="k-nav-dock pointer-events-auto flex items-center justify-around px-1 py-1.5 rounded-[26px] max-w-md mx-auto"
        >
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveNav(item.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="flex flex-col items-center justify-center gap-0.5 relative kpress"
                style={{ flex: 1, minWidth: 0, padding: "6px 2px" }}
              >
                <div className="relative flex items-center justify-center" style={{ width: 42, height: 30 }}>
                  <Icon
                    size={20}
                    color={active ? C.brass : C.textTertiary}
                    strokeWidth={active ? 2.45 : 2}
                    style={{
                      filter: active ? "drop-shadow(0 0 8px rgba(201,162,39,0.5))" : "none",
                      transform: active ? "translateY(-1px) scale(1.06)" : "none",
                      transition: "all 0.22s ease"
                    }}
                  />
                  {active && (
                    <span
                      className="absolute"
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: 999,
                        background: C.brass,
                        bottom: 0,
                        left: "50%",
                        marginLeft: -2,
                        boxShadow: "0 0 8px rgba(201,162,39,0.75)"
                      }}
                    />
                  )}
                  {item.badge && (
                    <div
                      className="absolute flex items-center justify-center rounded-full font-bold"
                      style={{
                        top: -2,
                        right: 2,
                        minWidth: 18,
                        height: 18,
                        backgroundColor: item.id === "finance" ? C.red : C.brass,
                        color: item.id === "finance" ? "#fff" : "#14171F",
                        fontSize: 12,
                        padding: "0 4px",
                        boxShadow: "0 0 0 2px rgba(24,28,38,0.9)"
                      }}
                    >
                      {item.badge}
                    </div>
                  )}
                </div>
                <span
                  className="whitespace-nowrap"
                  style={{
                    color: active ? C.textPrimary : C.textTertiary,
                    fontSize: 12,
                    fontWeight: active ? 700 : 500
                  }}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ОСНОВНОЙ КОНТЕНТ */}
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-5">
        {/* ШАПКА: заголовок */}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
                  style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.32)" }}
                >
                  KEY MANAGEMENT SYSTEM · {metrics.periodLabel}
                </span>
                <button
                  type="button"
                  onClick={requestPhaseChange}
                  title="Смена фазы меняет норму маржи"
                  className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 kpress"
                  style={{
                    backgroundColor: businessPhase === "consolidation" ? C.brassSoft : C.greenSoft,
                    color: businessPhase === "consolidation" ? C.brass : C.green,
                    border: `1px solid ${businessPhase === "consolidation" ? C.brass : C.green}`
                  }}
                >
                  {businessPhase === "consolidation" ? <ShieldCheck size={13} /> : <Sprout size={13} />}
                  <span>{businessPhase === "consolidation" ? "Фаза: Закрепление (Норма маржи ≥ 31%)" : "Фаза: Рост (Норма маржи ≥ 30%)"}</span>
                </button>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-bold"
                  title="Все данные в дашборде демонстрационные: нет интеграции с CRM и банком"
                  style={{ backgroundColor: C.amberSoft, color: C.amber, border: `1px solid ${C.amber}` }}
                >
                  ДЕМО · данные не из CRM и банка
                </span>
                {selectedChannel !== "all" && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>
                    Фильтр канала: {metrics.channelBreakdown[0]?.name} · OPEX и кредит распределены по доле рекламного бюджета ({Math.round(metrics.channelShare * 100)}%)
                  </span>
                )}
              </div>

              <h1 className="text-base sm:text-xl font-bold tracking-tight mt-2 leading-snug" style={{ color: C.textPrimary }}>
                {activeNav === "overview" && "Картина бизнеса: Финансы, Маркетинг и Конверсии"}
                {activeNav === "finance" && "I. Финансы: Водопад P&L, Касса и Реестр сделок ДДУ"}
                {activeNav === "marketing" && "II. Маркетинг: Трафик и окупаемость каналов (CPL, CPQL, ROMI)"}
                {activeNav === "conversions" && "III. Конверсии: Воронка и полевая Карусель КЭВ"}
                {activeNav === "kanban" && "Канбан управленческих решений (Замкнутый цикл РНП)"}
              </h1>
            </div>

        {/* STICKY-ПАНЕЛЬ ФИЛЬТРОВ: период, канал, помощник, новая сделка */}
        <div
          className="sticky top-[60px] lg:top-0 z-20 p-2 rounded-2xl backdrop-blur-md"
          style={{ backgroundColor: "rgba(11,14,20,0.9)", border: `1px solid ${C.border}` }}
        >
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 p-1 rounded-2xl text-xs font-bold flex-1 sm:flex-initial justify-center"
                style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}
              >
                {[
                  { id: "month", label: `${MONTHS_RU[getToday().getMonth()]} (MTD)`, enabled: true },
                  { id: "quarter", label: "Квартал (QTD)", enabled: false },
                  { id: "year", label: "Год (YTD)", enabled: false }
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => p.enabled && setFinPeriod(p.id)}
                    disabled={!p.enabled}
                    title={p.enabled ? undefined : "Нет истории: период станет доступен, когда появятся данные за прошлые месяцы"}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl kpress text-center ${p.enabled ? "" : "hidden sm:block"}`}
                    style={{
                      backgroundColor: finPeriod === p.id ? C.brass : "transparent",
                      color: finPeriod === p.id ? "#14171F" : C.textSecondary,
                      opacity: p.enabled ? 1 : 0.45,
                      cursor: p.enabled ? "pointer" : "not-allowed"
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <select
                value={selectedChannel}
                onChange={(e) => setSelectedChannel(e.target.value)}
                aria-label="Фильтр рекламного канала"
                className="px-3 py-2 rounded-2xl text-xs font-bold outline-none cursor-pointer flex-1 sm:flex-initial"
                style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
              >
                <option value="all">Все каналы трафика (100%)</option>
                <option value="yandex_search">Яндекс Поиск (K15)</option>
                <option value="yandex_rsya">Яндекс РСЯ (Квизы)</option>
                <option value="tg_ads">Telegram Бот K15</option>
                <option value="vk_leads">VK Лид-формы</option>
              </select>

              <button
                onClick={() => setAiOpen(!aiOpen)}
                className="hidden sm:flex px-3.5 py-2 rounded-2xl text-xs font-bold items-center gap-1.5 kpress"
                style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.38)" }}
              >
                <Sparkles size={14} />
                <span>Помощник</span>
              </button>

              <button
                onClick={() => setShowNewDealModal(true)}
                className="hidden sm:inline-flex px-4 py-2 rounded-2xl text-xs font-bold kpress kcta"
              >
                + Сделка ДДУ
              </button>
            </div>
        </div>

        {/* БАННЕР РЕЖИМА «ЧТО ЕСЛИ»: ручные значения не являются фактом */}
        {Object.keys(customFacts).length > 0 && (
          <div
            role="status"
            className="p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            style={{ backgroundColor: C.blueSoft, border: `1px solid ${C.blue}` }}
          >
            <div className="text-xs" style={{ color: C.textPrimary }}>
              <strong style={{ color: C.blue }}>Режим «Что если».</strong>{" "}
              Вручную заменены метрики: {Object.keys(customFacts).length}. Это сценарий, а не факт, и он пропадёт после перезагрузки.
            </div>
            <button
              type="button"
              onClick={handleResetWhatIf}
              className="px-3.5 py-2 rounded-xl text-xs font-bold kpress shrink-0"
              style={{ backgroundColor: C.surface, color: C.textPrimary, border: `1px solid ${C.blue}` }}
            >
              Вернуться к фактам
            </button>
          </div>
        )}

        {/* БЛОК «СВОДКА-ПОМОЩНИК» (шаблонные ответы по расчётам, не нейросеть) */}
        {aiOpen && (
          <div
            className="p-4 sm:p-5 rounded-3xl kcard space-y-3"
            style={{ backgroundColor: C.surface, border: `1px solid ${C.brass}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={17} style={{ color: C.brass }} />
                <h3 className="text-sm font-bold" style={{ color: C.brass }}>Сводка-помощник (ответы по расчётам дашборда)</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleSpeakText(aiCustomAnswer || liveAiSummary)}
                  className="text-xs font-bold px-2.5 py-1 rounded-xl flex items-center gap-1 kpress"
                  style={{ backgroundColor: isSpeaking ? C.brass : C.surfaceRaised, color: isSpeaking ? "#14171F" : C.brass }}
                >
                  {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{isSpeaking ? "Стоп" : "Озвучить"}</span>
                </button>
                <button
                  onClick={() => setAiOpen(false)}
                  className="text-xs font-bold px-2.5 py-1 rounded-xl kpress"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
                >
                  Закрыть
                </button>
              </div>
            </div>
            <p
              aria-live="polite"
              className="text-xs leading-relaxed p-3.5 rounded-2xl"
              style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
            >
              {aiCustomAnswer || liveAiSummary}
            </p>
            <p className="text-xs" style={{ color: C.textTertiary }}>
              Готовые ответы по тем же расчётам, что и дашборд. Это не нейросеть: на другие вопросы отвечает общим шаблоном.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Где мы теряем маржу и дебиторку?",
                "Что по лидам и CPQL за период?",
                "Где узкое место воронки?"
              ].map((preset, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleAskAi(preset)}
                  className="px-2.5 py-1 rounded-xl text-xs font-semibold kpress"
                  style={{ backgroundColor: C.brassSoft, color: C.brass }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAskAi(aiQuery);
                }}
                placeholder="Задайте вопрос голосом или текстом..."
                className="flex-1 px-3.5 py-2.5 rounded-2xl text-xs outline-none"
                style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
              />
              <button
                type="button"
                onClick={() => toggleDictation("ai")}
                aria-label="Голосовой ввод вопроса"
                className="p-2.5 rounded-2xl kpress flex items-center justify-center"
                style={{
                  backgroundColor: voiceTarget === "ai" ? C.redSoft : C.surfaceRaised,
                  color: voiceTarget === "ai" ? C.red : C.brass,
                  border: `1px solid ${voiceTarget === "ai" ? C.red : C.border}`
                }}
              >
                {voiceTarget === "ai" ? <MicOff size={15} /> : <Mic size={15} />}
              </button>
              <button
                onClick={() => handleAskAi(aiQuery)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress kcta"
              >
                Спросить
              </button>
            </div>
          </div>
        )}

        {/* ЭКРАН 0: СВОДКА */}
        {activeNav === "overview" && (
          <div className="space-y-5">
            <div>
              <div className="text-xs" style={{ color: C.textTertiary }}>{overviewContext}</div>
              <h2 className="text-base sm:text-xl font-bold leading-snug mt-1" style={{ color: C.textPrimary }}>{overviewHeadline}</h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {overviewHeroCards.map((k, idx) => {
                const Icon = k.icon;
                const col = k.status === "positive" ? C.green : k.status === "warning" ? C.amber : C.red;
                const bg = k.status === "positive" ? C.greenSoft : k.status === "warning" ? C.amberSoft : C.redSoft;
                const StIcon = k.status === "positive" ? CheckCircle2 : k.status === "warning" ? AlertTriangle : XCircle;
                const word = k.word || (k.status === "positive" ? "В плане" : k.status === "warning" ? "Риск" : "Отставание");
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveNav(k.nav)}
                    className="p-4 rounded-3xl text-left kpress kcard k-interactive-card flex flex-col justify-between"
                    style={{
                      background: `linear-gradient(145deg, ${C.surface}, ${C.surfaceRaised})`,
                      border: `1px solid ${k.status === "danger" ? C.red : C.border}`
                    }}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-xs uppercase tracking-wider font-bold" style={{ color: C.textTertiary }}>
                        {k.label}
                      </span>
                      <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: bg, color: col }}>
                        <Icon size={14} />
                      </div>
                    </div>

                    <div className="text-lg sm:text-2xl font-bold tabular-nums my-2 tracking-tight" style={{ color: col }}>
                      {k.val}
                    </div>

                    <div className="space-y-1 w-full">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold tabular-nums" style={{ backgroundColor: bg, color: col }}>
                        <StIcon size={12} /> {word}
                      </span>
                      <div className="text-xs font-semibold tabular-nums" style={{ color: C.textPrimary }}>{k.badge}</div>
                      <div className="text-xs leading-snug" style={{ color: C.textSecondary }}>{k.sub}</div>
                      {k.row && renderDyn(k.row)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ДЕНЬГИ НА N ДНЕЙ */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Деньги на {CONFIG.forecastDays} дней</h3>
                  <p className="text-xs mt-0.5" style={{ color: C.textSecondary }}>
                    Платежи с известной датой и ожидаемые поступления. Остаток на счетах из банка не подключён
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.amberSoft, color: C.amber, border: `1px solid ${C.amber}` }}>ДЕМО</span>
                  {selectedChannel !== "all" && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>
                      Канал: влияет (OPEX, кредит и налог не показаны)
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                  <div className="text-xs font-bold" style={{ color: C.textTertiary }}>К выплате брокерам</div>
                  <div className="text-lg font-bold tabular-nums mt-1" style={{ color: C.textPrimary }}>{fmtRub(cashForecast.totalOut)}</div>
                  <div className="text-xs mt-0.5" style={{ color: cashForecast.dueNowOut > 0 ? C.red : C.textSecondary }}>
                    срок уже наступил: {fmtRub(cashForecast.dueNowOut)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                  <div className="text-xs font-bold" style={{ color: C.textTertiary }}>Ожидаемые поступления</div>
                  <div className="text-lg font-bold tabular-nums mt-1" style={{ color: C.textPrimary }}>{fmtRub(cashForecast.expectedIn)}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>
                    из {fmtRub(cashForecast.expectedList.reduce((a, e) => a + e.amount, 0))} неоплаченных актов, по вероятности. Даты оплаты неизвестны
                  </div>
                </div>
                <div className="p-3 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                  <div className="text-xs font-bold" style={{ color: C.textTertiary }}>Выплаты по неоплаченным актам</div>
                  <div className="text-lg font-bold tabular-nums mt-1" style={{ color: cashForecast.actUnpaidOut > 0 ? C.red : C.textPrimary }}>{fmtRub(cashForecast.actUnpaidOut)}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>
                    срок выплаты наступил, а застройщик не заплатил: это кассовый разрыв
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold block" style={{ color: C.textSecondary }} htmlFor="manual-balance">
                  Остаток на счетах сегодня, ₽ (вводится вручную, не из банка)
                </label>
                <input
                  id="manual-balance"
                  type="number"
                  inputMode="numeric"
                  value={manualBalance}
                  onChange={(e) => setManualBalance(e.target.value)}
                  placeholder="Например, 1 200 000"
                  className="w-full sm:w-64 p-2.5 rounded-xl text-xs outline-none tabular-nums"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                />
                {cashForecast.balance !== null && (
                  <div className="text-xs font-semibold" style={{ color: cashForecast.gapDate ? C.red : C.green }}>
                    {cashForecast.gapDate
                      ? `Возможный разрыв: ${fmtDM(cashForecast.gapDate)}. С учётом только платежей с датой (без поступлений) к ${fmtDM(addDays(cashForecast.today, CONFIG.forecastDays))} останется ${fmtRub(cashForecast.endBalance)}`
                      : `Разрыва не видно: после платежей с датой (без поступлений) к ${fmtDM(addDays(cashForecast.today, CONFIG.forecastDays))} останется ${fmtRub(cashForecast.endBalance)}`}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-bold mb-1.5" style={{ color: C.textSecondary }}>Платежи по дням</div>
                <svg viewBox="0 0 300 60" className="w-full h-16" role="img" aria-label="Платежи по дням на ближайшие 14 дней">
                  {cashForecast.days.map((d) => {
                    const maxOut = Math.max(...cashForecast.days.map(x => x.out), 1);
                    const h = (d.out / maxOut) * 52;
                    const w = 300 / cashForecast.days.length;
                    return (
                      <rect
                        key={d.i}
                        x={d.i * w + 3}
                        y={58 - h}
                        width={w - 6}
                        height={Math.max(h, d.out > 0 ? 2 : 0)}
                        rx="3"
                        fill={d.i === 0 && d.out > 0 ? C.red : C.amber}
                        opacity={d.out > 0 ? 1 : 0.15}
                      />
                    );
                  })}
                  <line x1="0" y1="58.5" x2="300" y2="58.5" stroke={C.border} strokeWidth="1" />
                </svg>
                <div className="flex justify-between text-xs tabular-nums" style={{ color: C.textTertiary }}>
                  <span>сегодня, {fmtDM(cashForecast.today)}</span>
                  <span>{fmtDM(addDays(cashForecast.today, 7))}</span>
                  <span>{fmtDM(addDays(cashForecast.today, CONFIG.forecastDays))}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold mb-1.5" style={{ color: C.textSecondary }}>Что платить и когда</div>
                {cashForecast.items.length === 0 ? (
                  <div className="text-xs" style={{ color: C.textSecondary }}>Платежей с известной датой на ближайшие {CONFIG.forecastDays} дней нет</div>
                ) : (
                  <div className="space-y-1.5">
                    {cashForecast.items.slice(0, 8).map(it => (
                      <div key={it.key} className="flex items-start justify-between gap-3 text-xs">
                        <span style={{ color: it.late ? C.red : C.textSecondary }}>
                          <strong className="tabular-nums" style={{ color: it.late ? C.red : C.textPrimary }}>{it.late ? "Сейчас" : fmtDM(it.date)}</strong>
                          {" "}{it.label}
                          {it.late ? ` (срок был ${fmtDM(it.dueDate)})` : ""}
                          {it.actUnpaid ? ", акт не оплачен" : ""}
                        </span>
                        <strong className="tabular-nums shrink-0" style={{ color: C.textPrimary }}>{fmtRub(it.amount)}</strong>
                      </div>
                    ))}
                    {cashForecast.items.length > 8 && (
                      <div className="text-xs" style={{ color: C.textTertiary }}>и ещё {cashForecast.items.length - 8}</div>
                    )}
                  </div>
                )}
              </div>

              {cashForecast.undated.length > 0 && (
                <div className="p-3 rounded-2xl text-xs" style={{ backgroundColor: C.amberSoft, color: C.textSecondary, border: `1px solid ${C.amber}` }}>
                  <strong style={{ color: C.amber }}>Не в расчёте, нет даты платежа:</strong>{" "}
                  {cashForecast.undated.map(u => `${u.label} ${fmtRub(u.amount)}`).join(" · ")}. Дни платежей задаются в CONFIG (opexPayDay, creditPayDay).
                </div>
              )}
              <div className="text-xs" style={{ color: C.textTertiary }}>
                Вероятности оплаты акта (допущение): до {CONFIG.collect[0].maxDays} дн. — {Math.round(CONFIG.collect[0].p * 100)}%, до {CONFIG.collect[1].maxDays} дн. — {Math.round(CONFIG.collect[1].p * 100)}%, дольше — {Math.round(CONFIG.collect[2].p * 100)}%
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* ЧТО ТРЕБУЕТ ВНИМАНИЯ */}
              <div className="p-4 sm:p-5 rounded-3xl kcard space-y-3" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
                <h3 className="text-base font-bold inline-flex items-center gap-1.5" style={{ color: C.textPrimary }}>
                  <AlertTriangle size={15} style={{ color: C.amber }} /> Что требует внимания
                </h3>
                {attentionItems.length === 0 && (
                  <div className="text-xs" style={{ color: C.textSecondary }}>Отклонений от плана нет</div>
                )}
                {attentionItems.map(it => (
                  <div key={it.key} className="p-3.5 rounded-2xl space-y-2" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: C.textPrimary }}>{it.title}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full text-right" style={{ backgroundColor: it.chipBg, color: it.chipCol }}>{it.chip}</span>
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>{it.detail}</div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {it.task ? (
                        <button
                          type="button"
                          onClick={() => setActiveNav("kanban")}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold kpress"
                          style={{ backgroundColor: C.greenSoft, color: C.green }}
                        >
                          Задача: {TASK_COL_LABEL[it.task.col] || it.task.col} · открыть Канбан →
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => (it.kind === "deal" ? createTaskForDeal(it.deal) : createTaskFromMetric(it.metric))}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold kpress"
                          style={{ backgroundColor: C.brassSoft, color: C.brass }}
                        >
                          + Поставить задачу
                        </button>
                      )}
                      {it.kind === "deal" && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNav("finance");
                            setDealFilter("overdue");
                          }}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold kpress"
                          style={{ backgroundColor: C.surface, color: C.textPrimary, border: `1px solid ${C.border}` }}
                        >
                          В реестре ДДУ →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* ТРЕНД */}
              <div className="p-4 sm:p-5 rounded-3xl kcard space-y-3" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Накопленная выручка по дням</h3>
                  <p className="text-xs mt-0.5" style={{ color: C.textSecondary }}>
                    Комиссия по подписанным ДДУ нарастающим итогом против линейного плана. {histPrev && typeof histPrev.f1 === "number" ? `Прошлый месяц целиком: ${fmtRub(histPrev.f1)}` : "Линии прошлого месяца нет: нет истории"}
                  </p>
                </div>
                <svg viewBox={`0 0 ${TW} ${TH}`} className="w-full" role="img" aria-label={`Накопленная выручка: факт ${fmtRub(trend.fact[trend.fact.length - 1] || 0)}, линейный план к сегодняшнему дню ${fmtRub(Math.round(trend.planToDate))}`}>
                  <line x1={TP} y1={TH - 14} x2={TW - TP} y2={TH - 14} stroke={C.border} strokeWidth="1" />
                  <path d={planPath} fill="none" stroke={C.textTertiary} strokeWidth="2" strokeDasharray="5 4" />
                  <path d={factPath} fill="none" stroke={C.brass} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                  {trend.fact.length > 0 && (
                    <circle cx={tx(trend.fact.length)} cy={ty(trend.fact[trend.fact.length - 1])} r="3.5" fill={C.brass} />
                  )}
                </svg>
                <div className="flex justify-between text-xs tabular-nums" style={{ color: C.textTertiary }}>
                  <span>1 {MONTHS_SHORT_RU[todayD.getMonth()]}</span>
                  <span>{trend.daysInMonth} {MONTHS_SHORT_RU[todayD.getMonth()]}</span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: C.textSecondary }}>
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block w-4 h-0.5" style={{ backgroundColor: C.brass }} /> Факт к {todayD.getDate()} {MONTHS_SHORT_RU[todayD.getMonth()]}: <strong style={{ color: C.textPrimary }}>{fmtRub(trend.fact[trend.fact.length - 1] || 0)}</strong></span>
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: C.textTertiary }} /> План к этой дате: <strong style={{ color: C.textPrimary }}>{fmtRub(Math.round(trend.planToDate))}</strong></span>
                </div>
              </div>
            </div>

            {/* ТРИ СТРОКИ-СВОДКИ */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {summaryRows.map(g => (
                <button
                  key={g.nav}
                  type="button"
                  onClick={() => setActiveNav(g.nav)}
                  className="p-4 rounded-3xl text-left kpress kcard k-interactive-card space-y-1.5"
                  style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={{ color: C.textPrimary }}>{g.title}</span>
                    <ChevronRight size={14} style={{ color: C.brass }} />
                  </div>
                  <div className="text-xs font-semibold tabular-nums" style={{ color: statusColor(g.worst.planPct) }}>
                    {g.okCount} из {g.rows.length} в плане
                  </div>
                  <div className="text-xs" style={{ color: C.textSecondary }}>
                    {statusLevel(g.worst.planPct) === "ok"
                      ? "Все показатели в плане"
                      : `Слабое место: ${g.worst.name} (${g.worst.planPct}% плана)`}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ЭКРАН 1: ФИНАНСЫ */}
        {activeNav === "finance" && (
          <div className="space-y-5">
            {renderPlanFactTable("Детальная финансовая матрица РНП", "ОПиУ (по подписанным ДДУ) и ДДС (по оплаченным актам)", financeRows, "Финансы")}

            {/* ВОДОПАД P&L: плавающие столбцы, план у статей с нормой, разбор по клику */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>
                    Водопад P&L: от комиссии по ДДУ до чистой прибыли
                  </h3>
                  <p className="text-xs" style={{ color: C.textSecondary }}>
                    Куда уходит каждый рубль комиссии за {metrics.periodLabel}. Нажмите на статью, чтобы увидеть состав. План есть только у статей с нормой
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold tabular-nums self-start" style={{ backgroundColor: metrics.netProfit >= 0 ? C.greenSoft : C.redSoft, color: metrics.netProfit >= 0 ? C.green : C.red }}>
                  Чистая рентабельность: {metrics.profitabilityPct.toFixed(1)}%
                </span>
              </div>

              <div className="space-y-1.5" role="list">
                {wfSteps.map(st => {
                  const open = wfOpen === st.id;
                  const isTotal = st.type === "total";
                  const barCol = st.id === "net" ? (st.val >= 0 ? C.green : C.red) : isTotal ? C.brass : st.id === "ad" ? C.blue : C.textTertiary;
                  const pCol = st.planPct !== null ? statusColor(st.planPct) : C.textTertiary;
                  return (
                    <div key={st.id} role="listitem" className="rounded-2xl" style={{ backgroundColor: isTotal ? "rgba(255,255,255,0.03)" : "transparent", border: `1px solid ${open ? C.border : "transparent"}` }}>
                      <button
                        type="button"
                        onClick={() => setWfOpen(open ? null : st.id)}
                        aria-expanded={open}
                        className="w-full text-left p-2.5 space-y-1.5 kpress"
                      >
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-bold" style={{ color: isTotal ? C.textPrimary : C.textSecondary }}>{st.label}</span>
                          <span className="tabular-nums font-bold" style={{ color: st.id === "net" ? barCol : C.textPrimary }}>
                            {st.type === "cost" ? "−" : st.id === "net" ? "=" : ""} {fmtRub(st.val)}
                            <span className="font-normal" style={{ color: C.textTertiary }}> · {st.shareOfGross}%</span>
                          </span>
                        </div>
                        <div className="relative h-3 rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.06)" }}>
                          <div className="absolute top-0 bottom-0 rounded-full transition-all duration-500" style={{ left: `${st.left}%`, width: `${st.width}%`, backgroundColor: barCol }} />
                          {st.planTick !== null && (
                            <div className="absolute -top-1 -bottom-1" title={`План ${fmtRub(st.plan)}`} style={{ left: `${st.planTick}%`, width: 2, backgroundColor: C.textPrimary }} />
                          )}
                        </div>
                        <div className="text-xs tabular-nums" style={{ color: st.planPct !== null ? pCol : C.textTertiary }}>
                          {st.planPct !== null
                            ? `План ${fmtRub(st.plan)} · ${statusWord(st.planPct)} (${st.planPct}%)`
                            : "Плана в данных нет"}
                        </div>
                      </button>
                      {open && (
                        <div className="px-3 pb-3 pt-1 text-xs space-y-2" style={{ color: C.textSecondary }}>
                          {wfDetail(st.id)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4 СЧЁТА В ТОЧКА БАНКЕ (UX-009) */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>
                  Контур кассовой безопасности: 4 счёта в Точка Банке
                </h3>
                <span className="text-xs font-semibold" style={{ color: C.textTertiary }}>
                  ДЕМО · Остатки по счетам появятся после подключения банка. Суммы ниже — расчёт, не выписка
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    name: "1. Операционный счёт ИП",
                    tag: "Расчёт",
                    sum: fmtRub(metrics.cashGrossReceived - metrics.paidPayoutsAmount - metrics.adSpendTotal - metrics.opexTotal),
                    desc: "Поступления за период − выплаченное брокерам − реклама − OPEX. Это не остаток на счёте",
                    color: C.brass
                  },
                  {
                    name: "2. Депозит (неснижаемый Floor)",
                    tag: "Нет данных",
                    sum: "—",
                    desc: `Подушка безопасности под 17% годовых. Норма ≥ ${fmtRub(CONFIG.depositFloor)}. Остаток появится после подключения банка`,
                    color: C.green
                  },
                  {
                    name: "3. Налог УСН (оценка)",
                    tag: "Расчёт",
                    sum: fmtRub(metrics.taxUsn),
                    desc: `${pctLabel(CONFIG.usnRate)} × (поступления ${fmtRub(metrics.taxIncome)} − расходы ${fmtRub(metrics.taxExpenses)})${CONFIG.usnRateConfirmed ? "" : " · ставка не подтверждена"}`,
                    color: C.blue
                  },
                  {
                    name: "4. К выплате брокерам (срок наступил)",
                    tag: "Расчёт",
                    sum: fmtRub(metrics.payouts.dueAmount),
                    desc: `Выплат: ${metrics.payouts.dueCount} · ещё запланировано ${fmtRub(metrics.payouts.plannedAmount)} (${metrics.payouts.plannedCount})${metrics.payouts.dueActUnpaidAmount > 0 ? ` · из них по неоплаченным актам ${fmtRub(metrics.payouts.dueActUnpaidAmount)}` : ""}`,
                    color: C.textSecondary
                  }
                ].map((acc, i) => (
                  <div key={i} className="p-4 rounded-2xl space-y-2 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold" style={{ color: acc.color }}>{acc.name}</div>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: "rgba(255,255,255,0.06)", color: C.textSecondary }}>
                        {acc.tag}
                      </span>
                    </div>
                    <div className="text-xl font-bold tracking-tight" style={{ color: C.textPrimary }}>{acc.sum}</div>
                    <div className="text-xs" style={{ color: C.textTertiary }}>{acc.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* РЕЕСТР СДЕЛОК ДДУ С МАСКИРОВАНИЕМ ПДН И УПРАВЛЕНИЕМ ОПЛАТОЙ (UX-102, UX-604) */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>
                      Реестр зарегистрированных сделок ДДУ ({metrics.registryDeals.length} шт.)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setMaskPII(!maskPII)}
                      className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 kpress"
                      style={{
                        backgroundColor: maskPII ? C.greenSoft : C.surfaceRaised,
                        color: maskPII ? C.green : C.textSecondary,
                        border: `1px solid ${maskPII ? "rgba(79,169,125,0.35)" : C.border}`
                      }}
                      title="Защита персональных данных по 152-ФЗ"
                    >
                      {maskPII ? <ShieldCheck size={12} /> : <EyeOff size={12} />}
                      <span>{maskPII ? "152-ФЗ: ФИО скрыты" : "ФИО открыты"}</span>
                    </button>
                  </div>
                  <p className="text-xs mt-1" style={{ color: C.textSecondary }}>
                    Отмечайте поступление оплаты по актам от застройщиков: ДДС и дебиторка пересчитываются мгновенно
                    {metrics.carryOverCount > 0 ? `. В списке также неоплаченные акты прошлых месяцев: ${metrics.carryOverCount}` : ""}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: C.textTertiary }}>
                    В браузере ФИО хранятся только в маске. Полные имена демо-сделок берутся из кода, а у добавленных вручную после перезагрузки остаётся маска
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewDealModal(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold kpress kcta self-start sm:self-auto"
                >
                  + Добавить ДДУ
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "all", label: `Все (${metrics.registryDeals.length})` },
                    { id: "pending", label: `Ждут оплаты (${metrics.openDeals.length})` },
                    { id: "overdue", label: `Просрочка >${CONFIG.overdueDays} дн (${metrics.overdueDeals.length})` },
                    { id: "paid", label: `Оплачены (${metrics.registryDeals.filter(d => d.status === "paid").length})` }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDealFilter(f.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold kpress"
                      style={{
                        backgroundColor: dealFilter === f.id ? C.brass : C.surfaceRaised,
                        color: dealFilter === f.id ? "#14171F" : C.textSecondary,
                        border: `1px solid ${dealFilter === f.id ? C.brass : C.border}`
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold" style={{ color: C.textTertiary }}>Ждут оплаты:</span>
                  {agingBuckets.map(b => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setDealAge(dealAge === b.id ? "all" : b.id)}
                      aria-pressed={dealAge === b.id}
                      className="px-3 py-1.5 rounded-full text-xs font-bold kpress tabular-nums"
                      style={{
                        backgroundColor: dealAge === b.id ? (b.id === "16+" ? C.red : C.brass) : C.surfaceRaised,
                        color: dealAge === b.id ? "#14171F" : b.id === "16+" && b.count > 0 ? C.red : C.textSecondary,
                        border: `1px solid ${dealAge === b.id ? (b.id === "16+" ? C.red : C.brass) : b.id === "16+" && b.count > 0 ? C.red : C.border}`
                      }}
                    >
                      {b.label}: {b.count}{b.count > 0 ? ` · ${fmtRub(b.sum)}` : ""}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.textTertiary }} />
                    <input
                      type="search"
                      value={dealSearch}
                      onChange={(e) => setDealSearch(e.target.value)}
                      aria-label="Поиск по реестру сделок"
                      placeholder={maskPII ? "Поиск: ID, ЖК, брокер" : "Поиск: ID, клиент, ЖК, брокер"}
                      className="w-full py-2 pl-9 pr-3 rounded-xl text-xs outline-none"
                      style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                    />
                  </div>
                  <select
                    value={dealSort}
                    onChange={(e) => setDealSort(e.target.value)}
                    aria-label="Сортировка реестра"
                    className="py-2 px-3 rounded-xl text-xs outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    <option value="overdue">Сначала долго ждущие оплаты</option>
                    <option value="date">Дата ДДУ: новые сверху</option>
                    <option value="amount">Комиссия: большие сверху</option>
                    <option value="payout">Срок выплаты брокеру: ближайшие</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setDealGroup(!dealGroup)}
                    aria-pressed={dealGroup}
                    className="px-3 py-2 rounded-xl text-xs font-bold kpress"
                    style={{
                      backgroundColor: dealGroup ? C.blueSoft : C.surfaceRaised,
                      color: dealGroup ? C.blue : C.textSecondary,
                      border: `1px solid ${dealGroup ? C.blue : C.border}`
                    }}
                  >
                    Группировать по ЖК
                  </button>
                  <span className="text-xs tabular-nums" style={{ color: C.textTertiary }}>
                    Показано {visibleDeals.length} из {metrics.registryDeals.length}
                  </span>
                </div>
              </div>

              {visibleDeals.length === 0 ? (
                <div className="p-8 rounded-2xl text-center space-y-3" style={{ backgroundColor: C.surfaceRaised, border: `1px dashed ${C.border}` }}>
                  <div className="text-sm font-bold" style={{ color: C.textPrimary }}>
                    {metrics.registryDeals.length === 0 ? "В реестре за этот период пока нет сделок" : "По выбранным условиям сделок нет"}
                  </div>
                  <div className="text-xs" style={{ color: C.textSecondary }}>
                    {metrics.registryDeals.length === 0 ? "Добавьте первую сделку ДДУ, и ДДС с дебиторкой пересчитаются." : "Измените фильтры или поиск."}
                  </div>
                  {metrics.registryDeals.length === 0 ? (
                    <button type="button" onClick={() => setShowNewDealModal(true)} className="px-4 py-2 rounded-full text-xs font-bold kpress kcta">
                      + Добавить ДДУ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={resetDealFilters}
                      className="px-4 py-2 rounded-full text-xs font-bold kpress"
                      style={{ backgroundColor: C.brassSoft, color: C.brass }}
                    >
                      Сбросить фильтры
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Мобильные карточки сделок ДДУ */}
                  <div className="md:hidden space-y-2.5">
                    {dealGroups.map(g => (
                      <React.Fragment key={g.key}>
                        {g.project && (
                          <div className="px-1 pt-2 text-xs font-bold tabular-nums" style={{ color: C.brass }}>
                            {g.project} · {g.deals.length} сд. · комиссия {fmtRub(g.deals.reduce((a, d) => a + d.grossComm, 0))} · ждут оплаты {fmtRub(g.deals.filter(d => d.status === "pending").reduce((a, d) => a + d.grossComm, 0))}
                          </div>
                        )}
                        {g.deals.map(renderDealCard)}
                      </React.Fragment>
                    ))}
                    <div className="p-3 rounded-2xl text-xs tabular-nums space-y-0.5" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}`, color: C.textSecondary }}>
                      <div><strong style={{ color: C.textPrimary }}>Итого: {registryTotals.count} сд.</strong></div>
                      <div>Комиссия: <strong style={{ color: C.textPrimary }}>{fmtRub(registryTotals.gross)}</strong> · Выплаты брокерам: <strong style={{ color: C.textPrimary }}>{fmtRub(registryTotals.payout)}</strong></div>
                      <div>Ждут оплаты: <strong style={{ color: registryTotals.unpaid > 0 ? C.amber : C.textPrimary }}>{fmtRub(registryTotals.unpaid)}</strong></div>
                    </div>
                  </div>

                  {/* ПК-таблица реестра сделок ДДУ */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs tabular-nums">
                      <thead>
                        <tr style={{ color: C.textTertiary, borderBottom: `1px solid ${C.hairline}` }}>
                          <th className="py-3 px-3">ID / Дата ДДУ</th>
                          <th className="py-3 px-3">Клиент (152-ФЗ) / ЖК</th>
                          <th className="py-3 px-3">Брокер (Ставка)</th>
                          <th className="py-3 px-3 text-right">Цена квартиры</th>
                          <th className="py-3 px-3 text-right">Gross Комиссия</th>
                          <th className="py-3 px-3 text-right">Выплата брокеру</th>
                          <th className="py-3 px-3">Срок выплаты</th>
                          <th className="py-3 px-3">Статус выплаты</th>
                          <th className="py-3 px-3 text-right">Дней</th>
                          <th className="py-3 px-3 text-center">Статус акта</th>
                          <th className="py-3 px-3 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dealGroups.map(g => (
                          <React.Fragment key={g.key}>
                            {g.project && (
                              <tr style={{ backgroundColor: "rgba(201,162,39,0.06)" }}>
                                <td colSpan={11} className="py-2 px-3 font-bold" style={{ color: C.brass }}>
                                  {g.project} · {g.deals.length} сд. · комиссия {fmtRub(g.deals.reduce((a, d) => a + d.grossComm, 0))} · ждут оплаты {fmtRub(g.deals.filter(d => d.status === "pending").reduce((a, d) => a + d.grossComm, 0))}
                                </td>
                              </tr>
                            )}
                            {g.deals.map(renderDealRow)}
                          </React.Fragment>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ borderTop: `1px solid ${C.border}`, backgroundColor: "rgba(255,255,255,0.03)" }}>
                          <td colSpan={4} className="py-3 px-3 font-bold" style={{ color: C.textPrimary }}>Итого: {registryTotals.count} сделок</td>
                          <td className="py-3 px-3 text-right font-bold" style={{ color: C.textPrimary }}>{fmtRub(registryTotals.gross)}</td>
                          <td className="py-3 px-3 text-right font-bold" style={{ color: C.textPrimary }}>{fmtRub(registryTotals.payout)}</td>
                          <td colSpan={5} className="py-3 px-3 text-right" style={{ color: C.textSecondary }}>
                            Ждут оплаты: <strong style={{ color: registryTotals.unpaid > 0 ? C.amber : C.textPrimary }}>{fmtRub(registryTotals.unpaid)}</strong>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ЭКРАН 2: МАРКЕТИНГ */}
        {activeNav === "marketing" && (
          <div className="space-y-5">
            {renderPlanFactTable("Детальная матрица маркетинга РНП", "Контроль стоимости привлечения лидов (меньше — лучше)", marketingRows, "Маркетинг")}

            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Детализация по рекламным каналам (Marketing Engine)</h3>
              <div className="space-y-2.5 md:hidden">
                {metrics.channelBreakdown.map(ch => (
                  <div key={ch.id} className="p-4 rounded-2xl space-y-2 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex justify-between font-bold text-xs">
                      <span style={{ color: C.textPrimary }}>{ch.name}</span>
                      <span style={{ color: ch.chProfit > 0 ? C.green : C.red }}>ROMI {ch.chRomi}%</span>
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      Расход: {fmtRub(ch.spend)} · Клики: {ch.clicks} (CTR {ch.chCtr}%) · CPC: {ch.chCpc} ₽
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      CPL: {fmtRub(ch.chCpl)} · CPQL: <strong style={{ color: ch.chCpql <= 3000 ? C.green : ch.chCpql <= 5000 ? C.amber : C.red }}>{fmtRub(ch.chCpql)}</strong> · ДДУ: {ch.dealsCount} шт
                    </div>
                    {ch.lowSample && (
                      <div className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: C.amber }}>
                        <AlertTriangle size={13} /> Мало данных (n={ch.qual} квал.) — не делать резких выводов
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr style={{ color: C.textTertiary, borderBottom: `1px solid ${C.hairline}` }}>
                      <th className="py-3 px-3">Канал</th>
                      <th className="py-3 px-3 text-right">Расход</th>
                      <th className="py-3 px-3 text-right">Клики (CTR)</th>
                      <th className="py-3 px-3 text-right">CPC</th>
                      <th className="py-3 px-3 text-right">CPL</th>
                      <th className="py-3 px-3 text-right">CPQL</th>
                      <th className="py-3 px-3 text-right">ДДУ</th>
                      <th className="py-3 px-3 text-right">ROMI / Вклад</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.channelBreakdown.map(ch => (
                      <tr key={ch.id} style={{ borderBottom: `1px solid ${C.hairline}` }}>
                        <td className="py-3.5 px-3 font-bold" style={{ color: C.textPrimary }}>
                          <div>{ch.name}</div>
                          {ch.lowSample && (
                            <span className="text-xs font-semibold" style={{ color: C.brass }}>
                              Мало данных (n={ch.qual})
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textPrimary }}>{fmtRub(ch.spend)}</td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textSecondary }}>{ch.clicks} ({ch.chCtr}%)</td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textSecondary }}>{ch.chCpc} ₽</td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textPrimary }}>{fmtRub(ch.chCpl)}</td>
                        <td
                          className="py-3.5 px-3 text-right font-bold"
                          style={{ color: ch.chCpql <= 3000 ? C.green : ch.chCpql <= 5000 ? C.amber : C.red }}
                        >
                          {fmtRub(ch.chCpql)}
                        </td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textPrimary }}>{ch.dealsCount} шт</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: ch.chProfit > 0 ? C.green : C.red }}>
                          {fmtRub(ch.chProfit)} ({ch.chRomi}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ЭКРАН 3: КОНВЕРСИИ */}
        {activeNav === "conversions" && (
          <div className="space-y-5">
            {/* ВОРОНКА ПРОДАЖ: шаги, конверсии к плану, узкое место, разрез по клику */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Воронка продаж за {metrics.periodLabel}</h3>
                  <p className="text-xs" style={{ color: C.textSecondary }}>
                    Нажмите на переход между шагами, чтобы увидеть разрез по каналам
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold tabular-nums self-start" style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}>
                  Сквозная конверсия Лид → ДДУ: {metrics.totalLeadToDealCr.toFixed(1)}%
                </span>
              </div>

              <div className="space-y-1.5">
                {funnelStages.map((st, i) => {
                  const step = i > 0 ? funnelStepRows[i - 1] : null;
                  const open = step && funnelOpen === step.id;
                  const isWeak = step && funnelHasBottleneck && funnelWeakest.id === step.id;
                  const width = metrics.totalLeads > 0 ? Math.max((st.count / metrics.totalLeads) * 100, 6) : 6;
                  return (
                    <React.Fragment key={st.id}>
                      {step && (
                        <div className="rounded-2xl" style={{ border: `1px solid ${isWeak ? C.red : open ? C.border : "transparent"}`, backgroundColor: isWeak ? "rgba(224,86,86,0.06)" : "transparent" }}>
                          <button
                            type="button"
                            onClick={() => setFunnelOpen(open ? null : step.id)}
                            aria-expanded={open}
                            className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 flex-wrap kpress"
                          >
                            <span className="text-xs tabular-nums" style={{ color: C.textSecondary }}>
                              Переход: <strong style={{ color: statusColor(step.planPct) }}>{step.factText}</strong> · план {step.planText}
                            </span>
                            <span className="inline-flex items-center gap-1.5 flex-wrap">
                              {isWeak && (
                                <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.redSoft, color: C.red }}>Узкое место</span>
                              )}
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1" style={{ backgroundColor: statusBg(step.planPct), color: statusColor(step.planPct) }}>
                                <StatusIcon pct={step.planPct} size={11} /> {statusWord(step.planPct)}
                              </span>
                            </span>
                          </button>
                          {open && (
                            <div className="px-3 pb-3 space-y-2">
                              <div className="text-xs font-bold" style={{ color: C.textTertiary }}>{step.name}: разрез</div>
                              {(() => {
                                const an = buildMetricAnatomy(step);
                                return an.slice ? <SliceTable slice={an.slice} /> : <div className="text-xs" style={{ color: C.textSecondary }}>Разреза в данных нет</div>;
                              })()}
                              <button
                                type="button"
                                onClick={() => { setEditFactVal(String(step.factVal)); setDetailModal(step); }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold kpress"
                                style={{ backgroundColor: C.brassSoft, color: C.brass }}
                              >
                                Открыть разбор метрики →
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-3 px-1">
                        <div className="relative h-9 rounded-xl overflow-hidden flex-1" style={{ backgroundColor: "rgba(255,255,255,0.05)" }}>
                          <div className="absolute inset-y-0 left-0 rounded-xl transition-all duration-500" style={{ width: `${width}%`, background: `linear-gradient(90deg, ${C.brass}, rgba(201,162,39,0.55))` }} />
                          <span className="absolute inset-y-0 left-3 flex items-center text-xs font-bold" style={{ color: "#14171F" }}>{st.label}</span>
                        </div>
                        <span className="w-12 text-right text-base font-bold tabular-nums" style={{ color: C.textPrimary }}>{st.count}</span>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="text-xs" style={{ color: funnelHasBottleneck ? C.red : C.textSecondary }}>
                {funnelHasBottleneck
                  ? `Узкое место: «${funnelWeakest.name}», ${funnelWeakest.factText} при плане ${funnelWeakest.planText} (${funnelWeakest.planPct}% плана)`
                  : funnelWeakest
                    ? `Узких мест нет. Самый слабый переход относительно плана: «${funnelWeakest.name}», ${funnelWeakest.planPct}% плана`
                    : "Данных для воронки нет"}
              </div>
            </div>

            {renderPlanFactTable("Детальная матрица конверсий РНП", "Полевая дисциплина и КЭВ", conversionRows, "Конверсии")}

            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Конверсии и дисциплина полевых брокеров{selectedChannel !== "all" && <>{" "}<span className="px-2 py-0.5 rounded-full text-xs font-bold align-middle" style={{ backgroundColor: "rgba(255,255,255,0.06)", color: C.textSecondary }}>SLA и КЭВ: канал не влияет</span></>}</h3>
              <div className="space-y-2.5 md:hidden">
                {metrics.brokerStats.map(b => (
                  <div key={b.id} className="p-4 rounded-2xl space-y-2 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex justify-between font-bold text-xs">
                      <span style={{ color: C.textPrimary }}>{b.name} ({b.grade})</span>
                      <span style={{ color: b.carouselPct >= NORMS.carouselPct.plan ? C.green : C.red }}>КЭВ {b.carouselPct}%</span>
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      SLA: <strong style={{ color: b.slaMin <= NORMS.slaMin.plan ? C.green : C.red }}>{b.slaMin} мин</strong> · Доходимость: {b.showUpCr}% · ДДУ: {b.dealCount} шт (ставка {b.effectivePct}%)
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      Начислено брокеру: <strong style={{ color: C.textPrimary }}>{fmtRub(b.payoutTotal)}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr style={{ color: C.textTertiary, borderBottom: `1px solid ${C.hairline}` }}>
                      <th className="py-3 px-3">Брокер (Грейд)</th>
                      <th className="py-3 px-3 text-right">SLA звонка</th>
                      <th className="py-3 px-3 text-right">Доходимость</th>
                      <th className="py-3 px-3 text-right">★ Индекс Карусели</th>
                      <th className="py-3 px-3 text-right">Закрыто ДДУ (Ставка %)</th>
                      <th className="py-3 px-3 text-right">Выплата брокеру</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.brokerStats.map(b => (
                      <tr key={b.id} style={{ borderBottom: `1px solid ${C.hairline}` }}>
                        <td className="py-3.5 px-3 font-bold" style={{ color: C.textPrimary }}>{b.name} ({b.grade})</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: b.slaMin <= NORMS.slaMin.plan ? C.green : C.red }}>{b.slaMin} мин</td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textPrimary }}>{b.showUpCr}%</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: b.carouselPct >= NORMS.carouselPct.plan ? C.green : C.red }}>{b.carouselPct}%</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: C.textPrimary }}>{b.dealCount} шт ({b.effectivePct}%)</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: C.textSecondary }}>{fmtRub(b.payoutTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ЭКРАН 4: КАНБАН С ЗАМКНУТЫМ ЦИКЛОМ РНП «БЫЛО → СТАЛО» (UX-104, UX-509, UX-510) */}
        {activeNav === "kanban" && (
          <div className="space-y-5">
            <div className="p-4 sm:p-5 rounded-3xl kcard flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold" style={{ color: C.textPrimary }}>Канбан решений РНП</h2>
                  {[
                    { k: "loss", label: "Потери (оценка)", col: C.red, bg: C.redSoft },
                    { k: "frozen", label: "Заморожено в дебиторке", col: C.amber, bg: C.amberSoft },
                    { k: "cost", label: "Затраты, перерасход", col: C.textSecondary, bg: "rgba(255,255,255,0.06)" }
                  ].filter(x => lossTotals[x.k] > 0).map(x => (
                    <span key={x.k} className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums" style={{ backgroundColor: x.bg, color: x.col }}>
                      {x.label}: {fmtRub(lossTotals[x.k])}
                    </span>
                  ))}
                  {kanbanOverdueCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums" style={{ backgroundColor: C.redSoft, color: C.red }}>
                      Задач просрочено: {kanbanOverdueCount}
                    </span>
                  )}
                </div>
                <p className="text-xs mt-1" style={{ color: C.textSecondary }}>
                  Замкнутый цикл управления (Danaher): каждая задача помнит исходную цифру метрики («Было → Сейчас») и показывает выход на план
                </p>
              </div>
              <button
                onClick={() => setShowNewTaskModal(true)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress kcta self-start sm:self-auto"
              >
                + Поставить задачу
              </button>
            </div>

            <div className="flex md:hidden gap-1 p-1 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
              {[
                { id: "todo", label: `К исполнению (${kanbanTasks.filter(t => t.col === "todo").length})` },
                { id: "in_progress", label: `В работе (${kanbanTasks.filter(t => t.col === "in_progress").length})` },
                { id: "completed", label: `Готово (${kanbanTasks.filter(t => t.col === "completed").length})` }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setKanbanMobileTab(tab.id)}
                  className="flex-1 py-2 text-xs font-bold rounded-xl kpress text-center"
                  style={{
                    backgroundColor: kanbanMobileTab === tab.id ? C.brass : "transparent",
                    color: kanbanMobileTab === tab.id ? "#14171F" : C.textSecondary
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { id: "todo", title: "К исполнению", prev: null, next: "in_progress" },
                { id: "in_progress", title: "В работе", prev: "todo", next: "completed" },
                { id: "completed", title: "Готово", prev: "in_progress", next: null }
              ].map(col => {
                const colTasks = kanbanTasks.filter(t => t.col === col.id);
                return (
                  <div
                    key={col.id}
                    className={`p-4 rounded-3xl kcard space-y-3 ${kanbanMobileTab !== col.id ? "hidden md:block" : "block"}`}
                    style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}
                  >
                    <div className="flex items-center justify-between pb-2" style={{ borderBottom: `1px solid ${C.hairline}` }}>
                      <span className="font-bold text-xs uppercase tracking-wider" style={{ color: C.textSecondary }}>{col.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>{colTasks.length}</span>
                    </div>
                    <div className="space-y-2.5">
                      {colTasks.map(t => {
                        const prCol = t.priority === "critical" ? C.red : t.priority === "high" ? C.brass : C.blue;
                        const prBg = t.priority === "critical" ? C.redSoft : t.priority === "high" ? C.brassSoft : C.blueSoft;
                        const prLabel = t.priority === "critical" ? "Критично" : t.priority === "high" ? "Высокий" : "Средний";
                        const linkedMetric = t.metricId ? allMetricsById[t.metricId] : null;
                        const baseline = t.baseline || null;
                        // «Было» и «Сейчас» сравнимы только в одном контексте: тот же месяц и тот же канал
                        const sameCtx = Boolean(baseline) && baseline.periodKey === metrics.monthKey && baseline.channelId === selectedChannel;
                        const isResolvedOnPlan = Boolean(linkedMetric) && sameCtx && !linkedMetric.isManual && statusLevel(linkedMetric.planPct) === "ok";

                        return (
                          <div key={t.id} className="p-3.5 rounded-2xl space-y-2.5" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${isResolvedOnPlan && col.id !== "completed" ? C.green : C.border}` }}>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold uppercase" style={{ backgroundColor: prBg, color: prCol }}>
                                {prLabel}
                              </span>
                              {linkedMetric ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailModal(linkedMetric);
                                    setEditFactVal(String(linkedMetric.factVal));
                                  }}
                                  className="text-xs font-bold underline decoration-dotted kpress"
                                  style={{ color: C.brass }}
                                >
                                  {linkedMetric.name} ↗
                                </button>
                              ) : (
                                <span className="text-xs font-semibold" style={{ color: C.textTertiary }}>
                                  {t.metric || "РНП"}
                                </span>
                              )}
                            </div>

                            <div className="text-xs font-bold leading-snug" style={{ color: C.textPrimary }}>{t.title}</div>

                            {/* БЛОК «БЫЛО → СЕЙЧАС»: число и контекст (период, канал) */}
                            {linkedMetric && (
                              <div className="p-2.5 rounded-xl space-y-1.5 text-xs tabular-nums" style={{ backgroundColor: "rgba(255,255,255,0.03)", border: `1px solid ${C.hairline}` }}>
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span style={{ color: C.textTertiary }}>Было: </span>
                                    <strong style={{ color: C.textSecondary }}>{baseline?.text || t.baselineText || "—"}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: C.textTertiary }}>Сейчас: </span>
                                    <strong style={{ color: sameCtx && !linkedMetric.isManual ? statusColor(linkedMetric.planPct) : C.textSecondary }}>{linkedMetric.factText}</strong>
                                    <span className="ml-1" style={{ color: C.textTertiary }}>({linkedMetric.planPct}%)</span>
                                  </div>
                                </div>
                                <div style={{ color: C.textTertiary }}>
                                  База: {baseline ? `${baseline.periodLabel} · ${baseline.channelName}` : "период и канал не сохранены"}
                                </div>
                                {!sameCtx && (
                                  <div className="inline-flex items-start gap-1" style={{ color: C.amber }}>
                                    <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                    <span>
                                      {baseline
                                        ? `Сейчас показан другой контекст (${metrics.periodLabel} · ${currentChannelName}). Верните период и канал базы, чтобы сравнить`
                                        : "Сравнение недоступно: при создании задачи не сохранили период и канал"}
                                    </span>
                                  </div>
                                )}
                                {linkedMetric.isManual && (
                                  <div style={{ color: C.blue }}>«Сейчас» взято из сценария «Что если», это не факт</div>
                                )}
                              </div>
                            )}

                            {isResolvedOnPlan && col.id !== "completed" && (
                              <div className="px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between" style={{ backgroundColor: C.greenSoft, color: C.green }}>
                                <span>✓ Метрика вышла на план!</span>
                                <button
                                  onClick={() => setKanbanTasks(kanbanTasks.map(x => x.id === t.id ? { ...x, col: "completed" } : x))}
                                  className="underline font-extrabold ml-2"
                                >
                                  Закрыть задачу
                                </button>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: col.id === "completed" ? C.green : C.red }}>
                              <span><strong>{LOSS_KIND_LABEL[getLossKind(t)]}:</strong> {t.loss}</span>
                            </div>

                            <div className="flex items-center justify-between text-xs pt-1" style={{ color: C.textSecondary }}>
                              <span className="inline-flex items-center gap-1"><User size={12} /> {t.owner || "CEO / РОП"}</span>
                              {(() => {
                                const di = taskDueInfo(t, getToday());
                                const dueCol = di.state === "late" ? C.red : di.state === "today" ? C.amber : C.textSecondary;
                                return (
                                  <span className="inline-flex items-center gap-1" style={{ color: dueCol, fontWeight: di.state === "late" || di.state === "today" ? 700 : 400 }}>
                                    <Calendar size={12} /> Срок: {di.label}{di.state === "late" ? ` · просрочено на ${di.days} дн.` : ""}
                                  </span>
                                );
                              })()}
                            </div>

                            <div className="flex items-center justify-between gap-1 pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
                              <button
                                onClick={() => handleDeleteTask(t.id)}
                                title="Удалить задачу"
                                aria-label="Удалить задачу"
                                className="p-1.5 rounded-xl kpress"
                                style={{ backgroundColor: C.surface, color: C.textTertiary }}
                              >
                                <Trash2 size={13} />
                              </button>

                              <div className="flex items-center gap-1.5">
                                {col.prev && (
                                  <button
                                    onClick={() => setKanbanTasks(kanbanTasks.map(x => x.id === t.id ? { ...x, col: col.prev } : x))}
                                    className="px-2.5 py-1 rounded-xl text-xs font-bold kpress flex items-center gap-0.5"
                                    style={{ backgroundColor: C.surface, color: C.textSecondary, border: `1px solid ${C.border}` }}
                                  >
                                    <ChevronLeft size={12} />
                                    <span>Назад</span>
                                  </button>
                                )}
                                {col.next && (
                                  <button
                                    onClick={() => setKanbanTasks(kanbanTasks.map(x => x.id === t.id ? { ...x, col: col.next } : x))}
                                    className="px-3 py-1 rounded-xl text-xs font-bold kpress flex items-center gap-0.5"
                                    style={{ backgroundColor: C.brassSoft, color: C.brass }}
                                  >
                                    <span>{col.next === "completed" ? "✓ Готово" : "В работу"}</span>
                                    <ChevronRight size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {colTasks.length === 0 && (
                        <div className="py-8 text-center text-xs" style={{ color: C.textTertiary }}>Нет задач в этой колонке</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* БОКОВАЯ ПАНЕЛЬ МЕТРИКИ: справа на десктопе, нижняя шторка на телефоне */}
      {detailRow && (() => {
        const row = detailRow;
        const an = buildMetricAnatomy(row);
        const rowTasks = kanbanTasks.filter(t => t.metricId === row.id && t.col !== "completed");
        const sCol = statusColor(row.planPct);
        const closePanel = () => setDetailModal(null);
        const sectionTitle = (text) => (
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: C.textTertiary }}>{text}</div>
        );
        return (
          <div onClick={closePanel} className="fixed inset-0 z-50 bg-black/55">
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="detail-title"
              tabIndex={-1}
              className="k-panel absolute bottom-0 left-0 right-0 max-h-[88vh] overflow-y-auto rounded-t-3xl p-5 space-y-5 shadow-2xl lg:top-0 lg:left-auto lg:w-[480px] lg:max-h-none lg:rounded-none lg:rounded-l-3xl"
              style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
            >
              <div className="w-10 h-1 rounded-full mx-auto lg:hidden" style={{ backgroundColor: C.border }} />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                    {row.direction === "lower" ? "Меньше — лучше" : "Больше — лучше"}
                  </span>
                  <h3 id="detail-title" className="text-base sm:text-lg font-bold mt-1.5 leading-snug" style={{ color: C.textPrimary }}>{row.name}</h3>
                  <p className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{row.sub}</p>
                </div>
                <button
                  type="button"
                  onClick={closePanel}
                  aria-label="Закрыть панель"
                  className="w-10 h-10 rounded-full flex items-center justify-center kpress shrink-0"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* ФАКТ / ПЛАН / ЦЕЛЬ */}
              <div className="space-y-2">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider" style={{ color: C.textTertiary }}>Факт</div>
                    <div className="text-3xl font-bold tabular-nums tracking-tight" style={{ color: row.factVal < 0 ? C.red : C.textPrimary }}>{row.factText}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1" style={{ backgroundColor: statusBg(row.planPct), color: sCol }}>
                    <StatusIcon pct={row.planPct} size={12} /> {statusWord(row.planPct)}
                  </span>
                </div>
                <MetricScale row={row} />
                <div className="flex items-center justify-between gap-2 text-xs tabular-nums flex-wrap">
                  <span style={{ color: C.textSecondary }}>План: <strong style={{ color: C.textPrimary }}>{row.planText}</strong> ({row.planPct === null ? "—" : row.planPct + "%"})</span>
                  <span style={{ color: C.textSecondary }}>Цель: <strong style={{ color: C.brass }}>{row.goalText}</strong> ({row.goalPct === null ? "—" : row.goalPct + "%"})</span>
                </div>
                <div className="text-xs font-semibold tabular-nums" style={{ color: row.deltaGood ? C.green : sCol }}>
                  Отклонение от плана: {row.deltaText}{row.deltaPctText ? ` · ${row.deltaPctText}` : ""}
                </div>
                {row.isManual && (
                  <div className="text-xs" style={{ color: C.blue }}>Показано значение сценария «Что если», это не факт</div>
                )}
              </div>

              {/* СОСТАВ РАСЧЁТА */}
              {an.components.length > 0 && (
                <div className="space-y-2">
                  {sectionTitle("Состав расчёта")}
                  <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${C.border}` }}>
                    {an.components.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs tabular-nums"
                        style={{
                          backgroundColor: c.strong ? "rgba(201,162,39,0.08)" : C.surfaceRaised,
                          borderTop: i === 0 ? "none" : `1px solid ${C.hairline}`
                        }}
                      >
                        <span style={{ color: C.textSecondary }}>{c.label}</span>
                        <strong style={{ color: c.strong ? C.brass : C.textPrimary }}>{c.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* РАЗРЕЗ */}
              <div className="space-y-2">
                {sectionTitle(an.slice ? `Разрез · ${an.slice.title}` : "Разрез")}
                {an.slice ? (
                  <div className="space-y-1.5">
                    <div className="rounded-2xl overflow-x-auto" style={{ border: `1px solid ${C.border}` }}>
                      <table className="w-full text-xs tabular-nums border-collapse">
                        <thead>
                          <tr style={{ backgroundColor: "rgba(255,255,255,0.03)", color: C.textTertiary }}>
                            {an.slice.headers.map((h, i) => (
                              <th key={i} className={`py-2 px-3 font-bold ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {an.slice.rows.map((r, ri) => (
                            <tr key={ri} style={{ borderTop: `1px solid ${C.hairline}` }}>
                              {r.cells.map((cell, ci) => (
                                <td
                                  key={ci}
                                  className={`py-2 px-3 ${ci === 0 ? "text-left" : "text-right"} ${ci === r.cells.length - 1 ? "font-bold" : ""}`}
                                  style={{ color: ci === r.cells.length - 1 && r.bad ? C.red : ci === 0 ? C.textPrimary : C.textSecondary }}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {an.slice.note && <div className="text-xs" style={{ color: C.textTertiary }}>{an.slice.note}</div>}
                  </div>
                ) : (
                  <div className="text-xs" style={{ color: C.textSecondary }}>{an.sliceNote || "Разреза по этой метрике в данных нет."}</div>
                )}
              </div>

              {/* ФОРМУЛА */}
              <div className="space-y-2">
                {sectionTitle("Формула")}
                <div className="p-3 rounded-2xl text-xs leading-relaxed" style={{ backgroundColor: C.surfaceRaised, color: C.brass, border: `1px solid ${C.border}` }}>
                  {an.formula}
                </div>
              </div>

              {/* ТРЕНД */}
              {(() => {
                const series = historySeries(row.id);
                const histPts = series && series.length > 0 ? [...series.map(x => x.value), row.factVal] : null;
                const daily = dailyCumulative(row.id);
                return (
                  <div className="space-y-2">
                    {sectionTitle("Тренд")}
                    {histPts ? (
                      <div className="space-y-1.5">
                        <Sparkline values={histPts} color={C.brass} label={`Динамика по месяцам: ${histPts.map(v => row.fmt(v)).join(", ")}`} />
                        <div className="space-y-0.5 text-xs tabular-nums">
                          {series.map(x => (
                            <div key={x.key} className="flex justify-between" style={{ color: C.textSecondary }}>
                              <span>{monthShort(x.key)}</span><strong style={{ color: C.textPrimary }}>{row.fmt(x.value)}</strong>
                            </div>
                          ))}
                          <div className="flex justify-between" style={{ color: C.textSecondary }}>
                            <span>Сейчас (MTD)</span><strong style={{ color: C.brass }}>{row.factText}</strong>
                          </div>
                        </div>
                        {renderDyn(row)}
                      </div>
                    ) : (
                      <div className="text-xs" style={{ color: C.textSecondary }}>
                        {selectedChannel !== "all"
                          ? "История хранится по всем каналам. Выберите «Все каналы», чтобы увидеть динамику."
                          : "Нет истории: прошлых месяцев в данных нет. Сравнение «к прошлому периоду» появится, когда будут месячные значения."}
                      </div>
                    )}
                    {daily && (
                      <div className="space-y-1">
                        <div className="text-xs font-semibold" style={{ color: C.textSecondary }}>Накопленно по дням этого месяца (по дате ДДУ)</div>
                        <Sparkline values={daily} color={C.blue} label={`Накопленно по дням: от ${fmtRub(daily[0])} до ${fmtRub(daily[daily.length - 1])}`} />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ЗАДАЧИ */}
              <div className="space-y-2">
                {sectionTitle("Задачи")}
                {rowTasks.length === 0 ? (
                  <div className="text-xs" style={{ color: C.textSecondary }}>Открытых задач по метрике нет</div>
                ) : (
                  <div className="space-y-1.5">
                    {rowTasks.map(t => {
                      const di = taskDueInfo(t, getToday());
                      return (
                        <div key={t.id} className="p-3 rounded-2xl text-xs space-y-0.5" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                          <div className="font-bold" style={{ color: C.textPrimary }}>{t.title}</div>
                          <div style={{ color: di.state === "late" ? C.red : C.textSecondary }}>
                            {t.owner || "CEO / РОП"} · срок {di.label}{di.state === "late" ? `, просрочено на ${di.days} дн.` : ""} · {t.col === "in_progress" ? "В работе" : "К исполнению"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="flex gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => { createTaskFromMetric(row); closePanel(); }}
                    className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress kcta"
                  >
                    + Поставить задачу в Канбан
                  </button>
                  {rowTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { closePanel(); setActiveNav("kanban"); }}
                      className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress"
                      style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                    >
                      Открыть Канбан →
                    </button>
                  )}
                </div>
              </div>

              {/* СЦЕНАРИЙ «ЧТО ЕСЛИ» */}
              {row.manualAllowed ? (
                <div className="p-3.5 rounded-2xl space-y-2" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                  <label className="text-xs font-bold block" style={{ color: C.textSecondary }} htmlFor="whatif-input">
                    Сценарий «Что если» (значение не станет фактом):
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="whatif-input"
                      type="number"
                      step="any"
                      value={editFactVal}
                      onChange={(e) => setEditFactVal(e.target.value)}
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-xs font-bold outline-none"
                      style={{ backgroundColor: C.bg, color: C.textPrimary, border: `1px solid ${C.border}` }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const num = parseFloat(editFactVal);
                        const metricIdForUndo = row.id;
                        const metricNameForUndo = row.name;
                        if (!Number.isNaN(num)) {
                          setCustomFacts({ ...customFacts, [row.id]: num });
                          appendAudit("CEO / РОП", `Сценарий «Что если»: метрика «${row.name}» ${row.factVal} → ${num} (не факт)`);
                          triggerToast(`Метрика «${row.name}» показана в режиме «Что если»`, "Вернуться к факту", () => {
                            setCustomFacts(({ [metricIdForUndo]: _removed, ...rest }) => rest);
                            appendAudit("CEO / РОП", `Метрика «${metricNameForUndo}» вернулась к расчётному факту`);
                          });
                        }
                        closePanel();
                      }}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold kpress kcta flex items-center gap-1 shrink-0"
                    >
                      <Check size={14} />
                      <span>Показать</span>
                    </button>
                  </div>
                  {row.isManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomFacts(({ [row.id]: _removed, ...rest }) => rest);
                        appendAudit("CEO / РОП", `Метрика «${row.name}» вернулась к расчётному факту`);
                        closePanel();
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold kpress"
                      style={{ backgroundColor: C.blueSoft, color: C.blue, border: `1px solid ${C.blue}` }}
                    >
                      Сбросить эту метрику к факту
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl text-xs space-y-1" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}`, color: C.textSecondary }}>
                  <div className="font-bold" style={{ color: C.brass }}>Вычисляемая метрика</div>
                  <p>Считается из реестра сделок и отметок об оплате, вручную не меняется. Чтобы изменить факт, добавьте сделку ДДУ или отметьте акт оплаченным в реестре.</p>
                </div>
              )}

              <button
                type="button"
                onClick={closePanel}
                className="w-full py-3 rounded-2xl text-xs font-bold kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}
              >
                Закрыть
              </button>
            </div>
          </div>
        );
      })()}

      {/* МОДАЛЬНОЕ ОКНО СОЗДАНИЯ ЗАДАЧИ В КАНБАН (UX-104) */}
      {showNewTaskModal && (
        <div
          onClick={() => setShowNewTaskModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="newtask-title"
            tabIndex={-1}
            className="w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex justify-between items-center">
              <h3 id="newtask-title" className="text-base font-bold" style={{ color: C.textPrimary }}>Новое управленческое решение (Канбан)</h3>
              <button
                onClick={() => setShowNewTaskModal(false)}
                aria-label="Закрыть окно"
                className="w-9 h-9 rounded-full flex items-center justify-center kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateCustomTask} className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold" style={{ color: C.textSecondary }}>Формулировка задачи (текстом или голосом):</label>
                  <button
                    type="button"
                    onClick={() => toggleDictation("task")}
                    className="px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 kpress"
                    style={{
                      backgroundColor: voiceTarget === "task" ? C.redSoft : C.brassSoft,
                      color: voiceTarget === "task" ? C.red : C.brass
                    }}
                  >
                    {voiceTarget === "task" ? <MicOff size={12} /> : <Mic size={12} />}
                    <span>{voiceTarget === "task" ? "Слушаю..." : "Надиктовать"}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Например: Провести разбор звонков с Еленой К."
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                  className="w-full p-3 rounded-2xl outline-none"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Связанная метрика РНП:</label>
                  <select
                    value={newTaskForm.metric}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, metric: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none cursor-pointer"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    <option value="Индекс Карусели КЭВ">Индекс Карусели КЭВ</option>
                    <option value="SLA первого звонка">SLA первого звонка</option>
                    <option value="Цена квалифицированного лида (CPQL)">Цена квал-лида (CPQL)</option>
                    <option value="Поступившая выручка (Cash In / ДДС)">Поступившая выручка (ДДС)</option>
                    <option value="Конверсия Показ → Твёрдая бронь">Конверсия Показ → Бронь</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Приоритет:</label>
                  <select
                    value={newTaskForm.priority}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, priority: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none cursor-pointer"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    <option value="critical">Критичный</option>
                    <option value="high">Высокий</option>
                    <option value="medium">Средний</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Ответственный:</label>
                  <select
                    value={newTaskForm.owner}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, owner: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    {ownerOptions.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Срок:</label>
                  <input
                    type="date"
                    value={newTaskForm.due}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, due: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Сумма, ₽:</label>
                  <input
                    type="number"
                    step="1000"
                    value={newTaskForm.lossRub}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, lossRub: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Что за сумма:</label>
                <select
                  value={newTaskForm.lossKind}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, lossKind: e.target.value })}
                  className="w-full p-3 rounded-2xl outline-none"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                >
                  <option value="loss">Потери (оценка упущенного)</option>
                  <option value="frozen">Замороженные деньги (дебиторка)</option>
                  <option value="cost">Затраты, перерасход</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl font-bold kpress kcta mt-2"
              >
                Создать задачу в Канбане
              </button>
            </form>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО ДОБАВЛЕНИЯ СДЕЛКИ ДДУ С ПРЕВЬЮ РАСЧЁТА (UX-103) */}
      {showNewDealModal && (
        <div
          onClick={() => setShowNewDealModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="newdeal-title"
            tabIndex={-1}
            className="w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex justify-between items-center gap-2">
              <h3 id="newdeal-title" className="text-base font-bold" style={{ color: C.textPrimary }}>Новая сделка ДДУ</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleDictation("deal")}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 kpress"
                  style={{
                    backgroundColor: voiceTarget === "deal" ? C.redSoft : C.brassSoft,
                    color: voiceTarget === "deal" ? C.red : C.brass
                  }}
                >
                  {voiceTarget === "deal" ? <MicOff size={12} /> : <Mic size={12} />}
                  <span>{voiceTarget === "deal" ? "Слушаю..." : "Голосом"}</span>
                </button>
                <button
                  onClick={() => setShowNewDealModal(false)}
                  aria-label="Закрыть окно"
                  className="w-9 h-9 rounded-full flex items-center justify-center kpress"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <form onSubmit={handleAddNewDeal} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>ФИО Клиента:</label>
                <input
                  type="text"
                  required
                  placeholder="например, Алексей Соколов"
                  value={newDealForm.client}
                  onChange={(e) => setNewDealForm({ ...newDealForm, client: e.target.value })}
                  className="w-full p-3 rounded-2xl outline-none"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Объект ЖК:</label>
                  <select
                    value={newDealForm.project}
                    onChange={(e) => {
                      const prj = e.target.value;
                      const defaultComm = prj.includes("Джокер") ? "3.5" : prj.includes("Центральный") ? "3.0" : "2.8";
                      setNewDealForm({ ...newDealForm, project: prj, commPct: defaultComm });
                    }}
                    className="w-full p-3 rounded-2xl outline-none cursor-pointer"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    <option value="Клубный дом K15">Клубный дом K15 (2.8%)</option>
                    <option value="ЖК Центральный">ЖК Центральный (3.0%)</option>
                    <option value="ЖК у Парка">ЖК у Парка (2.8%)</option>
                    <option value="ЖК Джокер">ЖК Джокер (3.5%)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Рекламный канал:</label>
                  <select
                    value={newDealForm.channelId}
                    onChange={(e) => setNewDealForm({ ...newDealForm, channelId: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none cursor-pointer"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  >
                    <option value="yandex_search">Яндекс Поиск (K15)</option>
                    <option value="yandex_rsya">Яндекс РСЯ (Квизы)</option>
                    <option value="tg_ads">Telegram Бот K15</option>
                    <option value="vk_leads">VK Лид-формы</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Полевой брокер (авто-ставка по грейду):</label>
                <select
                  value={newDealForm.brokerName}
                  onChange={(e) => setNewDealForm({ ...newDealForm, brokerName: e.target.value })}
                  className="w-full p-3 rounded-2xl outline-none cursor-pointer"
                  style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                >
                  <option value="Алексей М.">Алексей М. (Эксперт · 35%)</option>
                  <option value="Елена К.">Елена К. (Агент KEY · 30%)</option>
                  <option value="Дмитрий В.">Дмитрий В. (Брокер · 35%)</option>
                  <option value="Максим Р.">Максим Р. (Стажёр · 30%)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Цена квартиры, ₽:</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1000000"
                    required
                    value={newDealForm.price}
                    onChange={(e) => setNewDealForm({ ...newDealForm, price: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Комиссия застройщика, %:</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0.5"
                    max="10"
                    required
                    value={newDealForm.commPct}
                    onChange={(e) => setNewDealForm({ ...newDealForm, commPct: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
              </div>

              {/* ЖИВОЕ ПРЕВЬЮ РАСЧЁТА СДЕЛКИ ДО СОХРАНЕНИЯ (UX-103) */}
              <div className="p-3.5 rounded-2xl space-y-1.5 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.brass}` }}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: C.brass }}>
                  Превью юнит-экономики сделки:
                </div>
                <div className="flex justify-between">
                  <span style={{ color: C.textSecondary }}>Валовая комиссия (Gross):</span>
                  <strong style={{ color: C.textPrimary }}>{fmtRub(newDealPreview.gross)}</strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: C.textSecondary }}>Выплата брокеру ({newDealPreview.brokerRate}%):</span>
                  <strong style={{ color: C.textSecondary }}>−{fmtRub(newDealPreview.brokerPayout)}</strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: C.textSecondary }}>Агрегатор {pctLabel(CONFIG.aggregatorRate)}:</span>
                  <strong style={{ color: C.textSecondary }}>−{fmtRub(newDealPreview.aggregator)}</strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: C.textSecondary }}>УСН, оценка ({pctLabel(CONFIG.usnRate)}):</span>
                  <strong style={{ color: C.textSecondary }}>−{fmtRub(newDealPreview.usnEstimate)}</strong>
                </div>
                <div className="flex justify-between pt-1" style={{ borderTop: `1px solid ${C.hairline}` }}>
                  <span className="font-bold" style={{ color: C.textPrimary }}>Чистый вклад в KEY:</span>
                  <strong style={{ color: C.green }}>+{fmtRub(newDealPreview.netContribution)}</strong>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl font-bold kpress kcta mt-2"
              >
                Подтвердить и сохранить сделку ДДУ
              </button>
            </form>
          </div>
        </div>
      )}

      {/* МЕНЮ ДЕЙСТВИЙ ПО СДЕЛКЕ («⋯») */}
      {openMenu && (() => {
        const d = deals.find(x => x.id === openMenu.id);
        if (!d) return null;
        const itemStyle = { color: C.textPrimary };
        return (
          <div
            role="menu"
            aria-label={`Действия по сделке ${d.id}`}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-50 w-72 p-1.5 rounded-2xl shadow-2xl"
            style={{ top: openMenu.top, bottom: openMenu.bottom, right: openMenu.right, backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            {d.status === "pending" && !d.payoutPaid && (
              <button
                type="button"
                role="menuitem"
                autoFocus
                onClick={() => { setOpenMenu(null); handleMarkPayoutPaid(d.id); }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/5"
                style={itemStyle}
              >
                Отметить выплату брокеру выплаченной
              </button>
            )}
            {d.status === "pending" && (
              <button
                type="button"
                role="menuitem"
                autoFocus={d.payoutPaid}
                onClick={() => { setOpenMenu(null); createTaskForDeal(d); }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/5"
                style={itemStyle}
              >
                Поставить задачу «Дожать оплату» в Канбан
              </button>
            )}
            <div className="my-1" style={{ borderTop: `1px solid ${C.hairline}` }} />
            <button
              type="button"
              role="menuitem"
              autoFocus={d.status !== "pending"}
              onClick={() => { setOpenMenu(null); requestDeleteDeal(d.id); }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 hover:bg-white/5"
              style={{ color: C.red }}
            >
              <Trash2 size={13} /> Удалить сделку…
            </button>
          </div>
        );
      })()}

      {/* ПОДТВЕРЖДЕНИЕ ОПАСНЫХ ДЕЙСТВИЙ (удаление сделки, сброс данных) */}
      {confirmDialog && (
        <div
          onClick={() => setConfirmDialog(null)}
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            tabIndex={-1}
            className="w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <h3 id="confirm-title" className="text-base font-bold" style={{ color: C.textPrimary }}>{confirmDialog.title}</h3>
            <p id="confirm-message" className="text-xs leading-relaxed" style={{ color: C.textSecondary }}>{confirmDialog.message}</p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  const run = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  if (run) run();
                }}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress"
                style={{ backgroundColor: confirmDialog.danger ? C.redSoft : C.brassSoft, color: confirmDialog.danger ? C.red : C.brass, border: `1px solid ${confirmDialog.danger ? C.red : C.brass}` }}
              >
                {confirmDialog.confirmLabel || "Подтвердить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО ЖУРНАЛА ИЗМЕНЕНИЙ И СБРОСА ДАННЫХ (AUDIT LOG — UX-511, UX-310) */}
      {showAuditModal && (
        <div
          onClick={() => setShowAuditModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-title"
            tabIndex={-1}
            className="w-full sm:max-w-lg p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={18} style={{ color: C.brass }} />
                <div>
                  <h3 id="audit-title" className="text-base font-bold" style={{ color: C.textPrimary }}>Журнал изменений (Audit Log)</h3>
                  <p className="text-xs" style={{ color: C.textSecondary }}>Все операции автоматически сохраняются в памяти браузера</p>
                </div>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                aria-label="Закрыть журнал"
                className="w-9 h-9 rounded-full flex items-center justify-center kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {auditLog.map((entry) => (
                <div key={entry.id} className="p-3 rounded-2xl text-xs space-y-1" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                  <div className="flex items-center justify-between text-xs" style={{ color: C.textTertiary }}>
                    <span className="font-bold" style={{ color: C.brass }}>{entry.actor}</span>
                    <span>{entry.time}</span>
                  </div>
                  <div style={{ color: C.textPrimary }}>{entry.action}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
              <button
                type="button"
                onClick={requestResetDemoData}
                className="px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 kpress"
                style={{ backgroundColor: C.redSoft, color: C.red, border: `1px solid rgba(226,87,76,0.35)` }}
              >
                <RotateCcw size={14} />
                <span>Сбросить к эталону Октября</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}