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
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  History,
  ShieldCheck,
  RotateCcw
} from "lucide-react";

/* =====================================================================
   KEY OS · CFO & RNP COCKPIT (ПАЛИТРА KEY OS v46.8 + ПОЛНЫЙ АУДИТ P0–P3)
   Финальный релиз (Этап 3.3):
   - UX-510: Замкнутый цикл РНП («Было → Сейчас» в карточках Канбана + индикация выхода на план)
   - UX-511: Журнал изменений (Audit Log: кто, когда и какую метрику/сделку изменил)
   - UX-604: Маскирование персональных данных клиентов (152-ФЗ) в реестре ДДУ
   - UX-310: Автосохранение сделок, задач, кастомных фактов и журнала в localStorage + сброс к эталону
   ===================================================================== */

const C = {
  bg: "#0F1219",
  appBg: "#0B0E14",
  surface: "rgba(28,32,43,0.72)",
  surfaceRaised: "rgba(39,44,58,0.62)",
  border: "rgba(255,255,255,0.085)",
  hairline: "rgba(255,255,255,0.065)",
  textPrimary: "#EEEFF3",
  textSecondary: "#9AA2B8",
  textTertiary: "#7E87A0",
  brass: "#C9A227",
  brassSoft: "rgba(201,162,39,0.16)",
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

const INITIAL_DEALS = [
  { id: "DEAL-101", date: "2026-10-03", client: "Иван Смирнов", project: "Клубный дом K15", brokerName: "Алексей М.", channelId: "yandex_search", effectivePct: 35, price: 14200000, grossComm: 397600, brokerPayout: 139160, status: "paid", daysWaiting: 5 },
  { id: "DEAL-102", date: "2026-10-06", client: "Мария Ковалёва", project: "ЖК Центральный", brokerName: "Елена К.", channelId: "yandex_rsya", effectivePct: 30, price: 11500000, grossComm: 345000, brokerPayout: 103500, status: "pending", daysWaiting: 17 },
  { id: "DEAL-103", date: "2026-10-09", client: "Артур Попов", project: "Клубный дом K15", brokerName: "Дмитрий В.", channelId: "yandex_search", effectivePct: 35, price: 16800000, grossComm: 470400, brokerPayout: 164640, status: "paid", daysWaiting: 6 },
  { id: "DEAL-104", date: "2026-10-12", client: "Ольга Власова", project: "ЖК у Парка", brokerName: "Максим Р.", channelId: "tg_ads", effectivePct: 30, price: 10500000, grossComm: 294000, brokerPayout: 88200, status: "paid", daysWaiting: 4 },
  { id: "DEAL-105", date: "2026-10-15", client: "Сергей Новиков", project: "ЖК Джокер", brokerName: "Алексей М.", channelId: "yandex_search", effectivePct: 35, price: 12000000, grossComm: 420000, brokerPayout: 147000, status: "paid", daysWaiting: 7 },
  { id: "DEAL-106", date: "2026-10-18", client: "Анна Титова", project: "Клубный дом K15", brokerName: "Дмитрий В.", channelId: "yandex_search", effectivePct: 35, price: 13200000, grossComm: 369600, brokerPayout: 129360, status: "paid", daysWaiting: 5 },
  { id: "DEAL-107", date: "2026-10-20", client: "Павел Дорохов", project: "ЖК Центральный", brokerName: "Елена К.", channelId: "yandex_rsya", effectivePct: 30, price: 11000000, grossComm: 330000, brokerPayout: 99000, status: "paid", daysWaiting: 3 },
  { id: "DEAL-108", date: "2026-10-22", client: "Виктор Громов", project: "Клубный дом K15", brokerName: "Алексей М.", channelId: "tg_ads", effectivePct: 35, price: 13500000, grossComm: 378000, brokerPayout: 132300, status: "pending", daysWaiting: 2 }
];

const INITIAL_TASKS = [
  { id: "t1", metricId: "c2", baselineText: "2.8 мин", col: "todo", title: "Поднять скорость звонка брокера Елены К. до SLA ≤ 3 мин", metric: "SLA первого звонка", owner: "РОП / Елена К.", due: "27.10", lossRub: 175000, loss: "Упущено 2 показа = -175 000 ₽", priority: "high" },
  { id: "t2", metricId: "f4", baselineText: "2 281 600 ₽", dealId: "DEAL-102", col: "in_progress", title: "Дожать оплату просроченного акта ДДУ DEAL-102 (17 дней ожидания)", metric: "Поступившая выручка (ДДС)", owner: "Координатор", due: "25.10", lossRub: 345000, loss: "Заморожено в дебиторке 345 000 ₽", priority: "critical" },
  { id: "t3", metricId: "m1", baselineText: "3 643 ₽", col: "todo", title: "Проверить креативы VK Лид-формы (CPQL 11 750 ₽ на малой выборке n=4)", metric: "Цена квал-лида (CPQL)", owner: "Директолог", due: "28.10", lossRub: 29000, loss: "Перерасход 29 000 ₽", priority: "medium" }
];

const INITIAL_AUDIT = [
  { id: "a1", time: "24.10 · 09:15", actor: "Система (Точка Банк)", action: "Синхронизирована банковская выписка: 6 оплаченных актов ДДУ на 2 281 600 ₽" },
  { id: "a2", time: "24.10 · 09:20", actor: "Event Core", action: "Обнаружена просрочка акта DEAL-102 (17 дней ожидания > нормы 15 дн.)" }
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
  id,
  name,
  sub,
  goalVal,
  planVal,
  factVal,
  formatFn,
  direction = "higher",
  isKey = false,
  manualAllowed = false
}) {
  const safeFact = Number(factVal) || 0;
  const safePlan = Number(planVal) || 1;
  const safeGoal = Number(goalVal) || 1;

  let planPct = 0;
  let goalPct = 0;

  if (direction === "higher") {
    planPct = Math.round((safeFact / safePlan) * 100);
    goalPct = Math.round((safeFact / safeGoal) * 100);
  } else {
    planPct = safeFact > 0 ? Math.round((safePlan / safeFact) * 100) : 0;
    goalPct = safeFact > 0 ? Math.round((safeGoal / safeFact) * 100) : 0;
  }

  return {
    id,
    name,
    sub,
    direction,
    manualAllowed,
    goalVal: safeGoal,
    planVal: safePlan,
    factVal: safeFact,
    goalText: formatFn(safeGoal),
    planText: formatFn(safePlan),
    factText: formatFn(safeFact),
    goalPct,
    planPct,
    isKey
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
  const [maskPII, setMaskPII] = useState(() => loadSavedState("maskPII", true));
  const [showAuditModal, setShowAuditModal] = useState(false);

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
  const [customFacts, setCustomFacts] = useState(() => loadSavedState("customFacts", {}));
  const [showNewDealModal, setShowNewDealModal] = useState(false);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [kanbanMobileTab, setKanbanMobileTab] = useState("todo");

  // Сведённый реестр сделок ДДУ, задач Канбана и Журнал аудита с сохранением в localStorage (UX-310, UX-511)
  const [deals, setDeals] = useState(() => loadSavedState("deals", INITIAL_DEALS));
  const [kanbanTasks, setKanbanTasks] = useState(() => loadSavedState("kanbanTasks", INITIAL_TASKS));
  const [auditLog, setAuditLog] = useState(() => loadSavedState("auditLog", INITIAL_AUDIT));

  const appendAudit = (actor, action) => {
    const now = new Date();
    const stamp = `24.10 · ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setAuditLog((prev) => [{ id: "a_" + Date.now(), time: stamp, actor, action }, ...prev.slice(0, 49)]);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ deals, kanbanTasks, customFacts, maskPII, auditLog })
      );
    } catch {}
  }, [deals, kanbanTasks, customFacts, maskPII, auditLog]);

  const handleResetDemoData = () => {
    setDeals(INITIAL_DEALS);
    setKanbanTasks(INITIAL_TASKS);
    setCustomFacts({});
    setAuditLog(INITIAL_AUDIT);
    if (typeof window !== "undefined") {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch {}
    }
    triggerToast("Демо-данные восстановлены к эталону Октября 2026");
  };

  // Закрытие всех модальных окон по клавише Esc и блокировка скролла фона (UX-309, UX-506)
  useEffect(() => {
    const anyModalOpen = Boolean(detailModal || showNewDealModal || showNewTaskModal || showAuditModal);
    if (typeof document !== "undefined") {
      document.body.style.overflow = anyModalOpen ? "hidden" : "";
    }
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setDetailModal(null);
        setShowNewDealModal(false);
        setShowNewTaskModal(false);
        setShowAuditModal(false);
        setFabOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") document.body.style.overflow = "";
    };
  }, [detailModal, showNewDealModal, showNewTaskModal, showAuditModal]);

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
    due: "28.10",
    lossRub: "150000",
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
    const finMult = finPeriod === "month" ? 1 : finPeriod === "quarter" ? 3 : 12;
    const periodLabel = finPeriod === "month" ? "Октябрь 2026 (MTD)" : finPeriod === "quarter" ? "IV Квартал (QTD)" : "2026 Год (YTD)";

    const baseChannels = [
      { id: "yandex_search", name: "Яндекс Поиск (K15)", spend: 210000, clicks: 4200, chCtr: 8.4, chCpc: 50, leads: 96, qual: 58, showings: 22, bookings: 6 },
      { id: "yandex_rsya", name: "Яндекс РСЯ (Квизы)", spend: 140000, clicks: 7700, chCtr: 2.1, chCpc: 18, leads: 82, qual: 42, showings: 14, bookings: 3 },
      { id: "tg_ads", name: "Telegram Бот K15", spend: 73000, clicks: 1320, chCtr: 5.2, chCpc: 55, leads: 38, qual: 25, showings: 10, bookings: 3 },
      { id: "vk_leads", name: "VK Лид-формы", spend: 47000, clicks: 1880, chCtr: 1.4, chCpc: 25, leads: 24, qual: 4, showings: 1, bookings: 0 }
    ];

    const allChannelsScaled = baseChannels.map(ch => {
      const chDeals = deals.filter(d => d.channelId === ch.id);
      const chGross = chDeals.reduce((sum, d) => sum + d.grossComm, 0) * finMult;
      const chBrokerPayout = chDeals.reduce((sum, d) => sum + d.brokerPayout, 0) * finMult;
      const spend = ch.spend * finMult;
      const leads = ch.leads * finMult;
      const qual = ch.qual * finMult;
      const showings = ch.showings * finMult;
      const bookings = ch.bookings * finMult;
      const dealsCount = chDeals.length * finMult;

      const chCpl = leads > 0 ? Math.round(spend / leads) : 0;
      const chCpql = qual > 0 ? Math.round(spend / qual) : 0;
      const chTaxAndAggr = chGross * 0.084;
      const chProfit = Math.round(chGross - chBrokerPayout - chTaxAndAggr - spend);
      const chRomi = spend > 0 ? Math.round((chProfit / spend) * 100) : 0;

      return {
        ...ch,
        spend,
        clicks: ch.clicks * finMult,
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
      ? deals
      : deals.filter(d => d.channelId === selectedChannel);

    const totalSignedGross = activeDeals.reduce((acc, d) => acc + d.grossComm, 0) * finMult;
    const cashGrossReceived = activeDeals.filter(d => d.status === "paid").reduce((acc, d) => acc + d.grossComm, 0) * finMult;
    const accountsReceivable = activeDeals.filter(d => d.status === "pending").reduce((acc, d) => acc + d.grossComm, 0) * finMult;
    const overdueReceivable = activeDeals.filter(d => d.status === "pending" && d.daysWaiting > 15).reduce((acc, d) => acc + d.grossComm, 0) * finMult;

    const brokerPayoutsTotal = activeDeals.reduce((acc, d) => acc + d.brokerPayout, 0) * finMult;
    const taxUsn = Math.round(totalSignedGross * 0.06);
    const aggregatorFee = Math.round(totalSignedGross * 0.024);

    const adSpendTotal = filteredChannels.reduce((acc, c) => acc + c.spend, 0);
    const totalCompanySpend = allChannelsScaled.reduce((acc, c) => acc + c.spend, 0);
    const channelShare = selectedChannel === "all" ? 1 : (adSpendTotal / (totalCompanySpend || 1));

    const opexTotal = Math.round(135000 * finMult * channelShare);
    const creditPayment = Math.round(74300 * finMult * channelShare);

    const netProfit = Math.round(
      totalSignedGross - brokerPayoutsTotal - taxUsn - aggregatorFee - adSpendTotal - opexTotal - creditPayment
    );
    const profitabilityPct = totalSignedGross > 0 ? (netProfit / totalSignedGross) * 100 : 0;

    const totalLeads = filteredChannels.reduce((acc, c) => acc + c.leads, 0);
    const qualLeads = filteredChannels.reduce((acc, c) => acc + c.qual, 0);
    const totalShowings = filteredChannels.reduce((acc, c) => acc + c.showings, 0);
    const totalBookings = filteredChannels.reduce((acc, c) => acc + c.bookings, 0);
    const closedDealsCount = activeDeals.length * finMult;

    const cpl = totalLeads > 0 ? Math.round(adSpendTotal / totalLeads) : 0;
    const cpql = qualLeads > 0 ? Math.round(adSpendTotal / qualLeads) : 0;

    const crQualPct = totalLeads > 0 ? (qualLeads / totalLeads) * 100 : 0;
    const crShowPct = qualLeads > 0 ? (totalShowings / qualLeads) * 100 : 0;
    const crBookPct = totalShowings > 0 ? (totalBookings / totalShowings) * 100 : 0;
    const crDealFromBookPct = totalBookings > 0 ? (closedDealsCount / totalBookings) * 100 : 0;
    const totalLeadToDealCr = totalLeads > 0 ? (closedDealsCount / totalLeads) * 100 : 0;

    const baseBrokers = [
      { id: "b1", name: "Алексей М.", grade: "Эксперт", slaMin: 2.1, qualGiven: 38 * finMult, appointed: 15 * finMult, showUpCr: 87, carouselOk: 14 * finMult, carouselPct: 93, bookings: 5 * finMult, effectivePct: 35 },
      { id: "b2", name: "Елена К.", grade: "Агент KEY", slaMin: 4.8, qualGiven: 31 * finMult, appointed: 10 * finMult, showUpCr: 71, carouselOk: 7 * finMult, carouselPct: 70, bookings: 3 * finMult, effectivePct: 30 },
      { id: "b3", name: "Дмитрий В.", grade: "Брокер", slaMin: 1.8, qualGiven: 34 * finMult, appointed: 13 * finMult, showUpCr: 90, carouselOk: 11 * finMult, carouselPct: 85, bookings: 3 * finMult, effectivePct: 35 },
      { id: "b4", name: "Максим Р.", grade: "Стажёр", slaMin: 2.5, qualGiven: 26 * finMult, appointed: 9 * finMult, showUpCr: 82, carouselOk: 7 * finMult, carouselPct: 78, bookings: 1 * finMult, effectivePct: 30 }
    ];

    const brokerStats = baseBrokers.map(b => {
      const bDeals = activeDeals.filter(d => d.brokerName === b.name);
      return {
        ...b,
        dealCount: bDeals.length * finMult,
        payoutTotal: bDeals.reduce((sum, d) => sum + d.brokerPayout, 0) * finMult
      };
    });

    const totalCarouselOk = brokerStats.reduce((acc, b) => acc + b.carouselOk, 0);
    const totalConducted = brokerStats.reduce((acc, b) => acc + b.appointed, 0);
    const carouselIndexPct = totalConducted > 0 ? Math.round((totalCarouselOk / totalConducted) * 100) : 0;
    const avgSlaMin = Number(
      (brokerStats.reduce((acc, b) => acc + b.slaMin, 0) / brokerStats.length).toFixed(1)
    );

    return {
      finMult,
      periodLabel,
      channelShare,
      activeDeals,
      totalSignedGross,
      cashGrossReceived,
      accountsReceivable,
      overdueReceivable,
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
      channelBreakdown: filteredChannels,
      brokerStats,
      overdueDeals: deals.filter(d => d.status === "pending" && d.daysWaiting > 15)
    };
  }, [finPeriod, selectedChannel, deals]);

  const newDealPreview = useMemo(() => {
    const priceNum = Number(newDealForm.price) || 0;
    const commPctNum = Number(newDealForm.commPct) || 0;
    const gross = Math.round(priceNum * (commPctNum / 100));
    const brokerRate = newDealForm.brokerName.includes("Елена") || newDealForm.brokerName.includes("Максим") ? 30 : 35;
    const brokerPayout = Math.round(gross * (brokerRate / 100));
    const taxAndAggr = Math.round(gross * 0.084);
    const netContribution = gross - brokerPayout - taxAndAggr;
    return { gross, brokerRate, brokerPayout, taxAndAggr, netContribution };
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
        `Ответ по финансам (${metrics.periodLabel}): Валовая выручка ${fmtRub(metrics.totalSignedGross)}, чистая прибыль ${fmtRub(metrics.netProfit)} (маржа ${metrics.profitabilityPct.toFixed(1)}%). В дебиторке застройщиков ожидает оплаты ${fmtRub(metrics.accountsReceivable)}, из них просрочено (>15 дн) — ${fmtRub(metrics.overdueReceivable)}.`
      );
    } else if (low.includes("лид") || low.includes("маркет") || low.includes("рекл") || low.includes("cpql")) {
      setAiCustomAnswer(
        `Ответ по маркетингу (${metrics.periodLabel}): Всего ${metrics.totalLeads} сырых лидов (CPL ${fmtRub(metrics.cpl)}) и ${metrics.qualLeads} квал-лидов (CPQL ${fmtRub(metrics.cpql)} при норме ≤ 3 000 ₽). Лучший ROMI у Яндекс Поиска (+297%), по VK Лид-формам выборка пока мала (n=4 квала).`
      );
    } else {
      setAiCustomAnswer(
        `Анализ запроса «${q}»: главное ограничение потока по Голдратту — SLA первого контакта у Елены К. (4.8 мин против нормы ≤ 3 мин) и конверсия Показ → Бронь (${metrics.crBookPct.toFixed(1)}% при цели 30%).`
      );
    }
    setAiQuery("");
  };

  const financeRows = useMemo(() => {
    const m = metrics.finMult * metrics.channelShare;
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
        sub: "После выплаты брокерам, УСН 6%, агрегатора, рекламы, OPEX и кредита",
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
        sub: "Фактически оплаченные застройщиками акты в Точка Банке",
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
    const m = metrics.finMult * metrics.channelShare;
    return [
      buildMetricRow({
        id: "m1",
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
        name: "SLA первого звонка брокера",
        sub: "Среднее время реакции на новый лид (меньше — лучше)",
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
      .filter(r => r.planPct < 100)
      .sort((a, b) => a.planPct - b.planPct)
      .slice(0, 3);
  }, [financeRows, marketingRows, conversionRows]);

  // Постановка задачи из метрики с сохранением baselineText («Было», UX-510)
  const createTaskFromMetric = (metricRow) => {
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
      col: "todo",
      title: `Дожать метрику: ${metricRow.name} (норма ${metricRow.planText})`,
      metric: metricRow.name,
      owner: "CEO / РОП",
      due: "29.10",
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
    const prevDeals = [...deals];
    const prevTasks = [...kanbanTasks];
    setDeals(deals.map(d => d.id === dealId ? { ...d, status: "paid", daysWaiting: 0 } : d));
    setKanbanTasks(prev =>
      prev.map(t => t.dealId === dealId ? { ...t, col: "completed", lossRub: 0, loss: `Акт оплачен (${fmtRub(target.grossComm)})` } : t)
    );
    appendAudit("CEO / Финансы", `Акт ДДУ ${dealId} отмечен оплаченным (+${fmtRub(target.grossComm)} в ДДС)`);
    triggerToast(`Акт ${dealId} (${fmtRub(target.grossComm)}) оплачен! ДДС обновлён.`, "Отменить", () => {
      setDeals(prevDeals);
      setKanbanTasks(prevTasks);
    });
  };

  const handleDeleteDeal = (dealId) => {
    const deletedDeal = deals.find(d => d.id === dealId);
    if (!deletedDeal) return;
    setDeals(deals.filter(d => d.id !== dealId));
    appendAudit("CEO / Финансы", `Удалена сделка ${dealId} (${fmtRub(deletedDeal.grossComm)})`);
    triggerToast(`Сделка ${dealId} удалена из реестра`, "Вернуть сделку", () => {
      setDeals(prev => [deletedDeal, ...prev]);
    });
  };

  const handleDeleteTask = (taskId) => {
    const deletedTask = kanbanTasks.find(t => t.id === taskId);
    if (!deletedTask) return;
    setKanbanTasks(kanbanTasks.filter(t => t.id !== taskId));
    appendAudit("CEO / РОП", `Удалена задача из Канбана: «${deletedTask.title}»`);
    triggerToast("Задача удалена из Канбана", "Вернуть задачу", () => {
      setKanbanTasks(prev => [deletedTask, ...prev]);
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
    const nd = {
      id: "DEAL-" + (101 + deals.length),
      date: "2026-10-24",
      client: cleanClient,
      project: newDealForm.project,
      brokerName: newDealForm.brokerName,
      channelId: newDealForm.channelId,
      effectivePct: newDealPreview.brokerRate,
      price: p,
      grossComm: newDealPreview.gross,
      brokerPayout: newDealPreview.brokerPayout,
      status: "pending",
      daysWaiting: 1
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
    const linkedMetric = [...financeRows, ...marketingRows, ...conversionRows].find(
      (r) => r.name.includes(newTaskForm.metric) || newTaskForm.metric.includes(r.name)
    );
    const nt = {
      id: "t_" + Date.now(),
      metricId: linkedMetric?.id || null,
      baselineText: linkedMetric?.factText || null,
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
    setNewTaskForm({ title: "", metric: "Индекс Карусели КЭВ", owner: "CEO / РОП", due: "28.10", lossRub: "150000", priority: "high" });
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
    const filteredRows = rows.filter(r => !onlyDeviations || r.planPct < 95);
    return (
      <div className="rounded-3xl overflow-hidden kcard" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderBottom: `1px solid ${C.hairline}` }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.28)" }}>
                {accentBadge}
              </span>
              <h2 className="text-sm sm:text-base font-bold tracking-tight" style={{ color: C.textPrimary }}>{title}</h2>
            </div>
            <p className="text-[11px] sm:text-xs mt-1" style={{ color: C.textSecondary }}>{subtitle}</p>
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
              <span>{onlyDeviations ? "Показаны отставания (<95%)" : "Фильтр: только <95% плана"}</span>
            </button>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: C.green }}>
            ✓ Все показатели в этом контуре выполняются на ≥ 95% от плана!
          </div>
        ) : (
          <>
            {/* МОБИЛЬНЫЙ ВИД: КАРТОЧКИ KEY OS */}
            <div className="md:hidden p-3.5 space-y-2.5">
              {filteredRows.map(row => {
                const gCol = row.goalPct >= 95 ? C.green : row.goalPct >= 85 ? C.brass : C.red;
                const pCol = row.planPct >= 95 ? C.green : row.planPct >= 85 ? C.brass : C.red;
                const pBg = row.planPct >= 95 ? C.greenSoft : row.planPct >= 85 ? C.brassSoft : C.redSoft;
                const hasOpenTask = kanbanTasks.some(t => t.metricId === row.id && t.col !== "completed");
                return (
                  <div
                    key={row.id}
                    onClick={() => {
                      setDetailModal(row);
                      setEditFactVal(String(row.factVal));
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
                          {row.name}
                        </div>
                        <div className="text-[11px] mt-0.5 leading-snug" style={{ color: C.textTertiary }}>{row.sub}</div>
                      </div>
                      {(row.planPct < 100 || hasOpenTask) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            createTaskFromMetric(row);
                          }}
                          className="px-2.5 h-7 rounded-full shrink-0 flex items-center justify-center font-bold text-[10px] kpress"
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

                    <div className="flex items-baseline justify-between pt-1">
                      <div>
                        <div className="text-[9px] uppercase font-bold tracking-wider" style={{ color: C.textTertiary }}>ФАКТ</div>
                        <div
                          className="text-xl font-bold tabular-nums mt-0.5 tracking-tight"
                          style={{ color: row.factVal < 0 ? C.red : C.textPrimary }}
                        >
                          {row.factText}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums inline-flex items-center gap-1" style={{ backgroundColor: pBg, color: pCol }}>
                          {row.planPct >= 95 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                          {row.planPct}% плана
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span style={{ color: C.textSecondary }}>План: <strong style={{ color: C.textPrimary }}>{row.planText}</strong></span>
                        <span style={{ color: C.textSecondary }}>Цель: <strong style={{ color: C.brass }}>{row.goalText}</strong> ({row.goalPct}%)</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.06)" }}>
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, row.goalPct))}%`, backgroundColor: gCol }} />
                      </div>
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
                    <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px]" style={{ color: C.textTertiary }}>Показатель</th>
                    <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] text-center w-56" style={{ backgroundColor: "rgba(201,162,39,0.10)", color: C.brass }}>
                      ЦЕЛЬ (Амбиция)
                    </th>
                    <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] text-right w-36" style={{ color: C.textTertiary }}>План (Норма)</th>
                    <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] text-right w-36" style={{ color: C.textTertiary }}>Факт</th>
                    <th className="py-3.5 px-5 font-bold uppercase tracking-wider text-[10px] text-right w-44" style={{ color: C.textTertiary }}>% Плана · Действие</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(row => {
                    const gCol = row.goalPct >= 95 ? C.green : row.goalPct >= 85 ? C.brass : C.red;
                    const pCol = row.planPct >= 95 ? C.green : row.planPct >= 85 ? C.brass : C.red;
                    const pBg = row.planPct >= 95 ? C.greenSoft : row.planPct >= 85 ? C.brassSoft : C.redSoft;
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
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-xs flex items-center gap-2" style={{ color: row.isKey ? C.brass : C.textPrimary }}>
                            <span>{row.name}</span>
                            {row.isKey && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                                КЛЮЧЕВОЙ РЫЧАГ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] mt-0.5" style={{ color: C.textTertiary }}>{row.sub}</div>
                        </td>

                        <td className="py-3 px-5 text-center" style={{ backgroundColor: "rgba(201,162,39,0.04)" }}>
                          <div className="font-bold text-xs" style={{ color: C.textPrimary }}>{row.goalText}</div>
                          <div className="text-[10px] font-semibold mt-0.5" style={{ color: gCol }}>{row.goalPct}% цели</div>
                          <div className="h-1.5 w-full rounded-full overflow-hidden mt-1" style={{ backgroundColor: "rgba(255,255,255,0.06)" }}>
                            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, row.goalPct))}%`, backgroundColor: gCol }} />
                          </div>
                        </td>

                        <td className="py-3.5 px-5 text-right font-medium" style={{ color: C.textSecondary }}>{row.planText}</td>

                        <td
                          className="py-3.5 px-5 text-right font-bold text-sm"
                          style={{ color: row.factVal < 0 ? C.red : C.textPrimary }}
                        >
                          {row.factText}
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <span className="px-2.5 py-1 rounded-full font-bold text-[11px] inline-flex items-center gap-0.5" style={{ backgroundColor: pBg, color: pCol }}>
                              {row.planPct >= 95 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                              {row.planPct}%
                            </span>
                            {(row.planPct < 100 || hasOpenTask) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  createTaskFromMetric(row);
                                }}
                                className="px-2.5 h-7 rounded-full flex items-center justify-center font-bold text-[10px] kpress"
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
      status: netProfitRow.factVal < 0 ? "danger" : netProfitRow.planPct >= 95 ? "positive" : "warning",
      nav: "finance",
      icon: Wallet
    },
    {
      label: "Поступивший кэш (ДДС)",
      val: cashInRow.factText,
      badge: `В пути (дебиторка): ${fmtRub(metrics.accountsReceivable)}`,
      sub: `План ДДС: ${cashInRow.planText} (${cashInRow.planPct}% плана)`,
      status: cashInRow.planPct >= 95 ? "positive" : cashInRow.planPct >= 80 ? "warning" : "danger",
      nav: "finance",
      icon: TrendingUp
    },
    {
      label: "Цена квал-лида (CPQL)",
      val: cpqlRow.factText,
      badge: `${metrics.qualLeads} квал. из ${metrics.totalLeads} лидов`,
      sub: `Норма ≤ ${cpqlRow.planText} · CPL ${marketingRows[1].factText}`,
      status: cpqlRow.planPct >= 95 ? "positive" : cpqlRow.planPct >= 80 ? "warning" : "danger",
      nav: "marketing",
      icon: Megaphone
    },
    {
      label: "★ Карусель КЭВ",
      val: carouselRow.factText,
      badge: `${metrics.closedDealsCount} ДДУ из ${metrics.totalBookings} броней (${metrics.crDealFromBookPct.toFixed(0)}%)`,
      sub: `План КЭВ ≥ ${carouselRow.planText} · Цель ${carouselRow.goalText}`,
      status: carouselRow.planPct >= 95 ? "positive" : carouselRow.planPct >= 85 ? "warning" : "danger",
      nav: "conversions",
      icon: Filter
    }
  ];

  const visibleDeals = useMemo(() => {
    return metrics.activeDeals.filter(d => {
      if (dealFilter === "pending") return d.status === "pending";
      if (dealFilter === "overdue") return d.status === "pending" && d.daysWaiting > 15;
      if (dealFilter === "paid") return d.status === "paid";
      return true;
    });
  }, [metrics.activeDeals, dealFilter]);

  const totalOpenLossRub = useMemo(() => {
    return kanbanTasks
      .filter(t => t.col !== "completed")
      .reduce((sum, t) => sum + (Number(t.lossRub) || 0), 0);
  }, [kanbanTasks]);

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
        <div className="fixed bottom-24 lg:bottom-8 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-2xl" style={{ backgroundColor: "#181C26", border: `1px solid ${C.brass}`, color: C.textPrimary }}>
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
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 kpress"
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
              <span>🎙 Задача голосом</span>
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
              <span>📋 Журнал изменений ({auditLog.length})</span>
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
              <span>{isSpeaking ? "⏹ Остановить брифинг" : "🔊 Озвучить сводку CEO"}</span>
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
            aria-label="ИИ-Трекер KEY OS"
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

          <div className="mt-6 px-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: C.textTertiary }}>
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
                      <div className="text-[10px] mt-0.5" style={{ color: C.textTertiary }}>{item.sub}</div>
                    </div>
                  </div>
                  {item.badge && (
                    <span
                      className="px-2 py-0.5 text-[10px] font-bold rounded-full"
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
                <div className="text-xs font-bold" style={{ color: C.textPrimary }}>ИИ-Трекер KEY OS</div>
                <div className="text-[10px]" style={{ color: C.textSecondary }}>Живая сводка по данным</div>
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
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
              {auditLog.length}
            </span>
          </button>

          <div className="px-2 flex items-center justify-between text-[11px]" style={{ color: C.textTertiary }}>
            <span>Данные: 24.10.2026</span>
            <span style={{ color: C.green }}>● Сведено</span>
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
                        minWidth: 16,
                        height: 16,
                        backgroundColor: item.id === "finance" ? C.red : C.brass,
                        color: item.id === "finance" ? "#fff" : "#14171F",
                        fontSize: 9,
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
                    fontSize: 10,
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
        {/* ВЕРХНЯЯ ПАНЕЛЬ УПРАВЛЕНИЯ */}
        <div
          className="p-4 sm:p-5 rounded-3xl kcard space-y-4"
          style={{
            background: "linear-gradient(145deg, rgba(201,162,39,0.14), rgba(22,27,37,0.94) 55%, rgba(91,141,239,0.08))",
            border: "1px solid rgba(201,162,39,0.28)"
          }}
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.32)" }}
                >
                  KEY MANAGEMENT SYSTEM · {metrics.periodLabel}
                </span>
                <button
                  onClick={() => {
                    const next = businessPhase === "growth" ? "consolidation" : "growth";
                    setBusinessPhase(next);
                    appendAudit("CEO", `Сменена фаза бизнеса на «${next === "consolidation" ? "Закрепление (маржа ≥ 31%)" : "Рост (маржа ≥ 30%)"}»`);
                    triggerToast(
                      next === "consolidation"
                        ? "Включён режим «Закрепление»: норма рентабельности повышена до ≥ 31%"
                        : "Включён режим «Рост»: фокус на масштабировании связок"
                    );
                  }}
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 kpress"
                  style={{
                    backgroundColor: businessPhase === "consolidation" ? C.brassSoft : C.greenSoft,
                    color: businessPhase === "consolidation" ? C.brass : C.green,
                    border: `1px solid ${businessPhase === "consolidation" ? C.brass : C.green}`
                  }}
                >
                  <span>{businessPhase === "consolidation" ? "🛡️ Фаза: Закрепление (Норма маржи ≥ 31%)" : "🌱 Фаза: Рост (Норма маржи ≥ 30%)"}</span>
                </button>
                {selectedChannel !== "all" && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>
                    Фильтр канала: {metrics.channelBreakdown[0]?.name} (доля трафика {Math.round(metrics.channelShare * 100)}%)
                  </span>
                )}
              </div>

              <h1 className="text-lg sm:text-2xl font-bold tracking-tight mt-2 leading-snug" style={{ color: C.textPrimary }}>
                {activeNav === "overview" && "Картина бизнеса: Финансы, Маркетинг и Конверсии"}
                {activeNav === "finance" && "I. Финансы: Водопад P&L, Касса и Реестр сделок ДДУ"}
                {activeNav === "marketing" && "II. Маркетинг: Трафик и окупаемость каналов (CPL, CPQL, ROMI)"}
                {activeNav === "conversions" && "III. Конверсии: Воронка и полевая Карусель КЭВ"}
                {activeNav === "kanban" && "Канбан управленческих решений (Замкнутый цикл РНП)"}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 p-1 rounded-2xl text-xs font-bold flex-1 sm:flex-initial justify-center"
                style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}
              >
                {[
                  { id: "month", label: "Октябрь (MTD)" },
                  { id: "quarter", label: "Квартал (QTD)" },
                  { id: "year", label: "Год (YTD)" }
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => setFinPeriod(p.id)}
                    className="flex-1 sm:flex-initial px-3 py-1.5 rounded-xl kpress text-center"
                    style={{
                      backgroundColor: finPeriod === p.id ? C.brass : "transparent",
                      color: finPeriod === p.id ? "#14171F" : C.textSecondary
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
                type="button"
                onClick={() => toggleSpeakText(liveAiSummary)}
                className="px-3 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 kpress"
                style={{
                  backgroundColor: isSpeaking ? C.brass : C.surfaceRaised,
                  color: isSpeaking ? "#14171F" : C.textSecondary,
                  border: `1px solid ${isSpeaking ? C.brass : C.border}`
                }}
                title="Озвучить 30-секундный утренний брифинг CEO"
              >
                {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} style={{ color: C.brass }} />}
                <span className="hidden md:inline">{isSpeaking ? "Стоп" : "Брифинг"}</span>
              </button>

              <button
                onClick={() => setAiOpen(!aiOpen)}
                className="hidden sm:flex px-3.5 py-2 rounded-2xl text-xs font-bold items-center gap-1.5 kpress"
                style={{ backgroundColor: C.brassSoft, color: C.brass, border: "1px solid rgba(201,162,39,0.38)" }}
              >
                <Sparkles size={14} />
                <span>ИИ-Трекер</span>
              </button>

              <button
                onClick={() => setShowNewDealModal(true)}
                className="hidden sm:inline-flex px-4 py-2 rounded-2xl text-xs font-bold kpress kcta"
              >
                + Сделка ДДУ
              </button>
            </div>
          </div>
        </div>

        {/* БЛОК «ИИ-ТРЕКЕР KEY OS» */}
        {aiOpen && (
          <div
            className="p-4 sm:p-5 rounded-3xl kcard space-y-3"
            style={{ backgroundColor: C.surface, border: `1px solid ${C.brass}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={17} style={{ color: C.brass }} />
                <h3 className="text-sm font-bold" style={{ color: C.brass }}>ИИ-Трекер KEY OS (Синхронизировано с расчётным ядром)</h3>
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
                  ✕ Закрыть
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
            <div className="flex flex-wrap gap-1.5">
              {[
                "Где мы теряем маржу и дебиторку?",
                "Что по лидам и CPQL за период?",
                "Какое главное ограничение по Голдратту?"
              ].map((preset, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleAskAi(preset)}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-semibold kpress"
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
                aria-label="Голосовой ввод вопроса ИИ"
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

        {/* ЭКРАН 0: СВОДНЫЙ ПУЛЬТ */}
        {activeNav === "overview" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {overviewHeroCards.map((k, idx) => {
                const Icon = k.icon;
                const col = k.status === "positive" ? C.green : k.status === "warning" ? C.brass : C.red;
                const bg = k.status === "positive" ? C.greenSoft : k.status === "warning" ? C.brassSoft : C.redSoft;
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
                      <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: C.textTertiary }}>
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
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums" style={{ backgroundColor: bg, color: col }}>
                        {k.badge}
                      </span>
                      <div className="text-[10px] leading-snug" style={{ color: C.textSecondary }}>{k.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* ЛЕВАЯ КОЛОНКА СВОДКИ: СПИДОМЕТР + ТОП ОТКЛОНЕНИЯ */}
              <div className="space-y-5">
                <div className="p-5 rounded-3xl kcard flex flex-col justify-between space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                      ★ Ключевой операционный рычаг
                    </span>
                    <h3 className="text-base font-bold mt-2" style={{ color: C.textPrimary }}>Индекс Карусели КЭВ (1+2 ЖК)</h3>
                    <p className="text-xs mt-0.5" style={{ color: C.textSecondary }}>Показ 2–3 ЖК подряд с фото фиксацией в CRM</p>
                  </div>

                  <div className="relative flex flex-col items-center justify-center py-2">
                    <svg viewBox="0 0 200 110" className="w-44 h-24 overflow-visible">
                      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke={C.surfaceRaised} strokeWidth="16" strokeLinecap="round" />
                      <path
                        d="M 20 100 A 80 80 0 0 1 180 100"
                        fill="none"
                        stroke={metrics.carouselIndexPct >= 75 ? C.green : C.brass}
                        strokeWidth="16"
                        strokeLinecap="round"
                        strokeDasharray="251.2"
                        strokeDashoffset={251.2 * (1 - Math.min(100, metrics.carouselIndexPct) / 100)}
                        className="transition-all duration-700"
                      />
                    </svg>
                    <div className="absolute bottom-1 text-center">
                      <div className="text-2xl font-bold tabular-nums" style={{ color: C.textPrimary }}>{metrics.carouselIndexPct}%</div>
                      <div className="text-[10px] font-semibold" style={{ color: C.textTertiary }}>Цель: 85% · План: 75%</div>
                    </div>
                  </div>

                  <div className="pt-2 text-center" style={{ borderTop: `1px solid ${C.hairline}` }}>
                    <button onClick={() => setActiveNav("conversions")} className="text-xs font-bold flex items-center justify-center gap-1 mx-auto kpress" style={{ color: C.brass }}>
                      <span>Разбор 4 брокеров до винтика</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                {/* ФОКУС ОТКЛОНЕНИЙ И ПРОСРОЧЕННОЙ ДЕБИТОРКИ (UX-201) */}
                <div className="p-5 rounded-3xl kcard space-y-3" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: C.textPrimary }}>🚧 Точки внимания (Danaher)</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: C.redSoft, color: C.red }}>
                      {metrics.overdueDeals.length > 0 ? `${metrics.overdueDeals.length} просрочка ДДУ` : "Фокус недели"}
                    </span>
                  </div>

                  {metrics.overdueDeals.length > 0 && (
                    <div className="p-3.5 rounded-2xl space-y-2" style={{ backgroundColor: C.redSoft, border: `1px solid rgba(226,87,76,0.35)` }}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold" style={{ color: C.textPrimary }}>Просрочен акт ДДУ ({metrics.overdueDeals[0].id})</span>
                        <span className="text-xs font-bold tabular-nums" style={{ color: C.red }}>{fmtRub(metrics.overdueDeals[0].grossComm)}</span>
                      </div>
                      <p className="text-[11px]" style={{ color: C.textSecondary }}>
                        Клиент {formatClientPII(metrics.overdueDeals[0].client, maskPII)} ({metrics.overdueDeals[0].project}) · Ожидание {metrics.overdueDeals[0].daysWaiting} дн. (норма ≤ 15 дн.)
                      </p>
                      <button
                        onClick={() => {
                          setActiveNav("finance");
                          setDealFilter("overdue");
                        }}
                        className="w-full py-2 rounded-xl text-xs font-bold kpress"
                        style={{ backgroundColor: C.surface, color: C.textPrimary, border: `1px solid ${C.border}` }}
                      >
                        Открыть в реестре ДДУ →
                      </button>
                    </div>
                  )}

                  {topDeviations.map(dev => (
                    <div key={dev.id} className="p-3.5 rounded-2xl space-y-2" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: C.textPrimary }}>{dev.name}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                          {dev.planPct}% плана
                        </span>
                      </div>
                      <div className="text-[11px]" style={{ color: C.textSecondary }}>
                        Факт: <strong style={{ color: C.textPrimary }}>{dev.factText}</strong> при норме {dev.planText}
                      </div>
                      <button
                        onClick={() => createTaskFromMetric(dev)}
                        className="w-full py-1.5 rounded-xl text-[11px] font-bold kpress"
                        style={{ backgroundColor: C.brassSoft, color: C.brass }}
                      >
                        + Поставить задачу в Канбан
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 space-y-5">
                {renderPlanFactTable("I. Финансы (Деньги и P&L)", "Единый расчёт ОПиУ и ДДС без расхождений со сводкой", financeRows, "Финансы")}
                {renderPlanFactTable("II. Маркетинг (Трафик и лиды)", "Контроль цены квал-лида CPQL и рекламного бюджета", marketingRows, "Маркетинг")}
                {renderPlanFactTable("III. Конверсии (Воронка и КЭВ)", "Реальные конверсии переходов: Лид → Квал → Показ → Бронь → ДДУ", conversionRows, "Конверсии")}
              </div>
            </div>
          </div>
        )}

        {/* ЭКРАН 1: ФИНАНСЫ */}
        {activeNav === "finance" && (
          <div className="space-y-5">
            {renderPlanFactTable("Детальная финансовая матрица РНП", "ОПиУ (по подписанным ДДУ) и ДДС (по оплаченным актам)", financeRows, "Финансы")}

            {/* ВОДОПАД P&L (UX-203) */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>
                    Водопад P&L (От начисленной выручки ДДУ до Чистой прибыли)
                  </h3>
                  <p className="text-xs" style={{ color: C.textSecondary }}>
                    Прозрачная структура распределения каждого рубля комиссии агентства за {metrics.periodLabel}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold tabular-nums" style={{ backgroundColor: C.greenSoft, color: C.green }}>
                  Чистая рентабельность: {metrics.profitabilityPct.toFixed(1)}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 tabular-nums">
                {[
                  { step: "1. Выручка (Gross)", val: metrics.totalSignedGross, pct: "100%", col: C.brass, sign: "" },
                  { step: "2. Выплата брокерам", val: metrics.brokerPayoutsTotal, pct: `${Math.round((metrics.brokerPayoutsTotal / (metrics.totalSignedGross || 1)) * 100)}%`, col: C.textSecondary, sign: "−" },
                  { step: "3. УСН 6% + Агрегатор", val: metrics.taxUsn + metrics.aggregatorFee, pct: "8.4%", col: C.textSecondary, sign: "−" },
                  { step: "4. Маркетинг (Трафик)", val: metrics.adSpendTotal, pct: `${Math.round((metrics.adSpendTotal / (metrics.totalSignedGross || 1)) * 100)}%`, col: C.blue, sign: "−" },
                  { step: "5. OPEX штаба + Кредит", val: metrics.opexTotal + metrics.creditPayment, pct: `${Math.round(((metrics.opexTotal + metrics.creditPayment) / (metrics.totalSignedGross || 1)) * 100)}%`, col: C.textSecondary, sign: "−" },
                  { step: "6. Чистая прибыль", val: metrics.netProfit, pct: `${metrics.profitabilityPct.toFixed(1)}%`, col: metrics.netProfit >= 0 ? C.green : C.red, sign: "=" }
                ].map((w, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl flex flex-col justify-between" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${idx === 5 ? (metrics.netProfit >= 0 ? C.green : C.red) : C.border}` }}>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase" style={{ color: C.textTertiary }}>
                      <span>{w.step}</span>
                      <span>{w.pct}</span>
                    </div>
                    <div className="text-sm sm:text-base font-bold mt-2 tracking-tight" style={{ color: w.col }}>
                      {w.sign} {fmtRub(w.val)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4 СЧЁТА В ТОЧКА БАНКЕ (UX-009) */}
            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>
                  Контур кассовой безопасности: 4 счёта в Точка Банке
                </h3>
                <span className="text-[11px] font-semibold" style={{ color: C.textTertiary }}>
                  Выписка синхронизирована 24.10.2026 · Разделены «По выписке» и «Расчётно»
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    name: "1. Операционный счёт ИП",
                    tag: "По выписке",
                    sum: fmtRub(metrics.cashGrossReceived - metrics.brokerPayoutsTotal * 0.75 - metrics.adSpendTotal - metrics.opexTotal),
                    desc: "Свободный операционный кэш после текущих выплат",
                    color: C.brass
                  },
                  {
                    name: "2. Депозит (Неснижаемый Floor)",
                    tag: "По выписке",
                    sum: fmtRub(800000),
                    desc: "Подушка безопасности под 17% годовых (норма ≥ 800 000 ₽)",
                    color: C.green
                  },
                  {
                    name: "3. Налоговая копилка (УСН 6%)",
                    tag: "Расчётно от ДДС",
                    sum: fmtRub(metrics.cashGrossReceived * 0.06),
                    desc: `6% от поступивших денег (по ОПиУ начислено ${fmtRub(metrics.taxUsn)})`,
                    color: C.blue
                  },
                  {
                    name: "4. Резерв выплат брокерам",
                    tag: "Расчётно от дебиторки",
                    sum: fmtRub(
                      metrics.activeDeals
                        .filter(d => d.status === "pending")
                        .reduce((s, d) => s + d.brokerPayout, 0) * metrics.finMult
                    ),
                    desc: `Заморожено до оплаты актов застройщиками (${fmtRub(metrics.accountsReceivable)})`,
                    color: C.textSecondary
                  }
                ].map((acc, i) => (
                  <div key={i} className="p-4 rounded-2xl space-y-2 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold" style={{ color: acc.color }}>{acc.name}</div>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold" style={{ backgroundColor: "rgba(255,255,255,0.06)", color: C.textSecondary }}>
                        {acc.tag}
                      </span>
                    </div>
                    <div className="text-xl font-bold tracking-tight" style={{ color: C.textPrimary }}>{acc.sum}</div>
                    <div className="text-[11px]" style={{ color: C.textTertiary }}>{acc.desc}</div>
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
                      Реестр зарегистрированных сделок ДДУ ({metrics.activeDeals.length} шт.)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setMaskPII(!maskPII)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 kpress"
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
                    Отмечайте поступление оплаты по актам от застройщиков — ДДС и дебиторка пересчитываются мгновенно
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "all", label: `Все (${metrics.activeDeals.length})` },
                    { id: "pending", label: `Ждут оплаты (${metrics.activeDeals.filter(d => d.status === "pending").length})` },
                    { id: "overdue", label: `Просрочка >15 дн (${metrics.overdueDeals.length})` },
                    { id: "paid", label: `Оплачены (${metrics.activeDeals.filter(d => d.status === "paid").length})` }
                  ].map(f => (
                    <button
                      key={f.id}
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
                  <button
                    onClick={() => setShowNewDealModal(true)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold kpress kcta"
                  >
                    + Добавить ДДУ
                  </button>
                </div>
              </div>

              {/* Мобильные карточки сделок ДДУ */}
              <div className="md:hidden space-y-2.5">
                {visibleDeals.map(d => {
                  const isOverdue = d.status === "pending" && d.daysWaiting > 15;
                  return (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-2xl space-y-2 tabular-nums"
                      style={{
                        backgroundColor: C.surfaceRaised,
                        border: `1px solid ${isOverdue ? C.red : C.border}`
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs" style={{ color: C.textPrimary }}>
                          {d.id} · {formatClientPII(d.client, maskPII)} ({d.project})
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: d.status === "paid" ? C.greenSoft : isOverdue ? C.redSoft : C.brassSoft,
                            color: d.status === "paid" ? C.green : isOverdue ? C.red : C.brass
                          }}
                        >
                          {d.status === "paid" ? "✓ Оплачен в ДДС" : isOverdue ? `Просрочка ${d.daysWaiting} дн.` : `Ждёт ${d.daysWaiting} дн.`}
                        </span>
                      </div>
                      <div className="text-xs" style={{ color: C.textSecondary }}>
                        Брокер: <strong style={{ color: C.textPrimary }}>{d.brokerName}</strong> ({d.effectivePct}%) · Квартира: {fmtRub(d.price)}
                      </div>
                      <div className="flex items-center justify-between pt-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
                        <div>
                          <div className="text-[10px]" style={{ color: C.textTertiary }}>Комиссия Gross / Брокеру</div>
                          <div className="text-xs font-bold" style={{ color: C.textPrimary }}>
                            {fmtRub(d.grossComm)} <span style={{ color: C.textSecondary }}>/ {fmtRub(d.brokerPayout)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {d.status === "pending" && (
                            <button
                              onClick={() => handleMarkDealPaid(d.id)}
                              className="px-3 py-1.5 rounded-xl text-[11px] font-bold kpress"
                              style={{ backgroundColor: C.greenSoft, color: C.green, border: `1px solid ${C.green}` }}
                            >
                              ✓ Оплачено
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteDeal(d.id)}
                            aria-label={`Удалить сделку ${d.id}`}
                            className="p-1.5 rounded-xl kpress"
                            style={{ backgroundColor: C.surface, color: C.textTertiary }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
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
                      <th className="py-3 px-3 text-center">Статус акта</th>
                      <th className="py-3 px-3 text-right">Действие</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDeals.map(d => {
                      const isOverdue = d.status === "pending" && d.daysWaiting > 15;
                      return (
                        <tr key={d.id} style={{ borderBottom: `1px solid ${C.hairline}` }}>
                          <td className="py-3 px-3">
                            <div className="font-bold" style={{ color: C.textPrimary }}>{d.id}</div>
                            <div className="text-[10px]" style={{ color: C.textTertiary }}>{d.date}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold" style={{ color: C.textPrimary }}>{formatClientPII(d.client, maskPII)}</div>
                            <div className="text-[11px]" style={{ color: C.textSecondary }}>{d.project}</div>
                          </td>
                          <td className="py-3 px-3" style={{ color: C.textSecondary }}>
                            {d.brokerName} ({d.effectivePct}%)
                          </td>
                          <td className="py-3 px-3 text-right" style={{ color: C.textSecondary }}>{fmtRub(d.price)}</td>
                          <td className="py-3 px-3 text-right font-bold" style={{ color: C.textPrimary }}>{fmtRub(d.grossComm)}</td>
                          <td className="py-3 px-3 text-right" style={{ color: C.textSecondary }}>{fmtRub(d.brokerPayout)}</td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className="px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1"
                              style={{
                                backgroundColor: d.status === "paid" ? C.greenSoft : isOverdue ? C.redSoft : C.brassSoft,
                                color: d.status === "paid" ? C.green : isOverdue ? C.red : C.brass
                              }}
                            >
                              {d.status === "paid" ? <Check size={11} /> : <Clock size={11} />}
                              {d.status === "paid" ? "Оплачен (ДДС)" : isOverdue ? `Просрочка ${d.daysWaiting} дн.` : `В пути (${d.daysWaiting} дн.)`}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {d.status === "pending" && (
                                <button
                                  onClick={() => handleMarkDealPaid(d.id)}
                                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold kpress"
                                  style={{ backgroundColor: C.greenSoft, color: C.green, border: `1px solid rgba(79,169,125,0.35)` }}
                                >
                                  ✓ Оплачено
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteDeal(d.id)}
                                title="Удалить сделку"
                                className="p-1.5 rounded-xl kpress"
                                style={{ backgroundColor: C.surfaceRaised, color: C.textTertiary }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
                      CPL: {fmtRub(ch.chCpl)} · CPQL: <strong style={{ color: ch.chCpql <= 3000 ? C.green : ch.chCpql <= 5000 ? C.brass : C.red }}>{fmtRub(ch.chCpql)}</strong> · ДДУ: {ch.dealsCount} шт
                    </div>
                    {ch.lowSample && (
                      <div className="text-[10px] font-semibold" style={{ color: C.brass }}>
                        ⚠️ Мало данных (n={ch.qual} квал.) — не делать резких выводов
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
                            <span className="text-[10px] font-semibold" style={{ color: C.brass }}>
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
                          style={{ color: ch.chCpql <= 3000 ? C.green : ch.chCpql <= 5000 ? C.brass : C.red }}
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
            {renderPlanFactTable("Детальная матрица конверсий РНП", "Полевая дисциплина и КЭВ", conversionRows, "Конверсии")}

            <div className="p-4 sm:p-5 rounded-3xl kcard space-y-4" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
              <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Конверсии и дисциплина полевых брокеров</h3>
              <div className="space-y-2.5 md:hidden">
                {metrics.brokerStats.map(b => (
                  <div key={b.id} className="p-4 rounded-2xl space-y-2 tabular-nums" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                    <div className="flex justify-between font-bold text-xs">
                      <span style={{ color: C.textPrimary }}>{b.name} ({b.grade})</span>
                      <span style={{ color: b.carouselPct >= 75 ? C.green : C.red }}>КЭВ {b.carouselPct}%</span>
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      SLA: <strong style={{ color: b.slaMin <= 3 ? C.green : C.red }}>{b.slaMin} мин</strong> · Доходимость: {b.showUpCr}% · ДДУ: {b.dealCount} шт (ставка {b.effectivePct}%)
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
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: b.slaMin <= 3 ? C.green : C.red }}>{b.slaMin} мин</td>
                        <td className="py-3.5 px-3 text-right" style={{ color: C.textPrimary }}>{b.showUpCr}%</td>
                        <td className="py-3.5 px-3 text-right font-bold" style={{ color: b.carouselPct >= 75 ? C.green : C.red }}>{b.carouselPct}%</td>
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
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums" style={{ backgroundColor: C.redSoft, color: C.red }}>
                    Цена бездействия: {fmtRub(totalOpenLossRub)}
                  </span>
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
                  className="flex-1 py-2 text-[11px] font-bold rounded-xl kpress text-center"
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
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: C.brassSoft, color: C.brass }}>{colTasks.length}</span>
                    </div>
                    <div className="space-y-2.5">
                      {colTasks.map(t => {
                        const prCol = t.priority === "critical" ? C.red : t.priority === "high" ? C.brass : C.blue;
                        const prBg = t.priority === "critical" ? C.redSoft : t.priority === "high" ? C.brassSoft : C.blueSoft;
                        const prLabel = t.priority === "critical" ? "Критично" : t.priority === "high" ? "Высокий" : "Средний";
                        const linkedMetric = t.metricId ? allMetricsById[t.metricId] : null;
                        const isResolvedOnPlan = linkedMetric && linkedMetric.planPct >= 100;

                        return (
                          <div key={t.id} className="p-3.5 rounded-2xl space-y-2.5" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${isResolvedOnPlan && col.id !== "completed" ? C.green : C.border}` }}>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase" style={{ backgroundColor: prBg, color: prCol }}>
                                {prLabel}
                              </span>
                              {linkedMetric ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailModal(linkedMetric);
                                    setEditFactVal(String(linkedMetric.factVal));
                                  }}
                                  className="text-[10px] font-bold underline decoration-dotted kpress"
                                  style={{ color: C.brass }}
                                >
                                  {linkedMetric.name} ↗
                                </button>
                              ) : (
                                <span className="text-[10px] font-semibold" style={{ color: C.textTertiary }}>
                                  {t.metric || "РНП"}
                                </span>
                              )}
                            </div>

                            <div className="text-xs font-bold leading-snug" style={{ color: C.textPrimary }}>{t.title}</div>

                            {/* БЛОК «БЫЛО → СТАЛО» (UX-510) */}
                            {linkedMetric && (
                              <div className="p-2.5 rounded-xl flex items-center justify-between text-[11px] tabular-nums" style={{ backgroundColor: "rgba(255,255,255,0.03)", border: `1px solid ${C.hairline}` }}>
                                <div>
                                  <span style={{ color: C.textTertiary }}>Было: </span>
                                  <strong style={{ color: C.textSecondary }}>{t.baselineText || "—"}</strong>
                                </div>
                                <div>
                                  <span style={{ color: C.textTertiary }}>Сейчас: </span>
                                  <strong style={{ color: isResolvedOnPlan ? C.green : C.brass }}>{linkedMetric.factText}</strong>
                                  <span className="ml-1 text-[10px]" style={{ color: C.textTertiary }}>({linkedMetric.planPct}%)</span>
                                </div>
                              </div>
                            )}

                            {isResolvedOnPlan && col.id !== "completed" && (
                              <div className="px-2.5 py-1.5 rounded-xl text-[10px] font-bold flex items-center justify-between" style={{ backgroundColor: C.greenSoft, color: C.green }}>
                                <span>✓ Метрика вышла на план!</span>
                                <button
                                  onClick={() => setKanbanTasks(kanbanTasks.map(x => x.id === t.id ? { ...x, col: "completed" } : x))}
                                  className="underline font-extrabold ml-2"
                                >
                                  Закрыть задачу
                                </button>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: col.id === "completed" ? C.green : C.red }}>
                              <span>{t.loss}</span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] pt-1" style={{ color: C.textSecondary }}>
                              <span>👤 {t.owner || "CEO / РОП"}</span>
                              <span>📅 Срок: {t.due || "28.10"}</span>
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
                                    className="px-2.5 py-1 rounded-xl text-[10px] font-bold kpress flex items-center gap-0.5"
                                    style={{ backgroundColor: C.surface, color: C.textSecondary, border: `1px solid ${C.border}` }}
                                  >
                                    <ChevronLeft size={12} />
                                    <span>Назад</span>
                                  </button>
                                )}
                                {col.next && (
                                  <button
                                    onClick={() => setKanbanTasks(kanbanTasks.map(x => x.id === t.id ? { ...x, col: col.next } : x))}
                                    className="px-3 py-1 rounded-xl text-[10px] font-bold kpress flex items-center gap-0.5"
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

      {/* МОДАЛЬНОЕ ОКНО «РАЗБОР МЕТРИКИ ДО ВИНТИКА» (UX-101) */}
      {detailModal && (
        <div
          onClick={() => setDetailModal(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full sm:max-w-lg p-5 sm:p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="w-10 h-1 rounded-full mx-auto sm:hidden" style={{ backgroundColor: C.border }} />

            <div className="flex items-start justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: C.brassSoft, color: C.brass }}>
                  Разбор метрики до винтика · {detailModal.direction === "lower" ? "Меньше — лучше" : "Больше — лучше"}
                </span>
                <h3 className="text-base sm:text-lg font-bold mt-1.5" style={{ color: C.textPrimary }}>{detailModal.name}</h3>
                <p className="text-xs" style={{ color: C.textSecondary }}>{detailModal.sub}</p>
              </div>
              <button
                onClick={() => setDetailModal(null)}
                aria-label="Закрыть окно"
                className="w-9 h-9 rounded-full flex items-center justify-center kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-3 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: C.textTertiary }}>Цель ({detailModal.goalPct}%)</div>
                <div className="text-sm font-bold mt-0.5" style={{ color: C.brass }}>{detailModal.goalText}</div>
              </div>
              <div className="p-3 rounded-2xl" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: C.textTertiary }}>План ({detailModal.planPct}%)</div>
                <div className="text-sm font-bold mt-0.5" style={{ color: C.textPrimary }}>{detailModal.planText}</div>
              </div>
              <div
                className="p-3 rounded-2xl"
                style={{
                  backgroundColor: detailModal.planPct >= 95 ? C.greenSoft : detailModal.planPct >= 85 ? C.brassSoft : C.redSoft,
                  border: `1px solid ${detailModal.planPct >= 95 ? C.green : detailModal.planPct >= 85 ? C.brass : C.red}`
                }}
              >
                <div
                  className="text-[10px] uppercase font-bold"
                  style={{ color: detailModal.planPct >= 95 ? C.green : detailModal.planPct >= 85 ? C.brass : C.red }}
                >
                  Факт сейчас
                </div>
                <div className="text-sm font-bold mt-0.5" style={{ color: C.textPrimary }}>{detailModal.factText}</div>
              </div>
            </div>

            {detailModal.manualAllowed ? (
              <div className="p-3.5 rounded-2xl space-y-2" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
                <label className="text-xs font-bold block" style={{ color: C.textSecondary }}>
                  Ручная корректировка / Симуляция операционного факта:
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    value={editFactVal}
                    onChange={(e) => setEditFactVal(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl text-xs font-bold outline-none"
                    style={{ backgroundColor: C.bg, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                  <button
                    onClick={() => {
                      const num = parseFloat(editFactVal);
                      if (!Number.isNaN(num)) {
                        setCustomFacts({ ...customFacts, [detailModal.id]: num });
                        appendAudit("CEO / РОП", `Изменён факт метрики «${detailModal.name}»: ${detailModal.factVal} → ${num}`);
                        triggerToast(`Значение метрики «${detailModal.name}» обновлено`);
                      }
                      setDetailModal(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold kpress kcta flex items-center gap-1"
                  >
                    <Check size={14} />
                    <span>Применить</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl text-xs space-y-1.5" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}`, color: C.textSecondary }}>
                <div className="font-bold" style={{ color: C.brass }}>🔒 Вычисляемая финансовая метрика (Защита от ручного искажения)</div>
                <p>
                  Этот показатель рассчитывается автоматически из первичного **Реестра сделок ДДУ** и банковской выписки. Чтобы изменить факт — добавьте сделку ДДУ или отметьте акт оплаченным в реестре.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-bold" style={{ color: C.textSecondary }}>Формула расчёта в KEY Economic Engine:</div>
              <div className="p-3 rounded-2xl text-xs font-mono" style={{ backgroundColor: C.surfaceRaised, color: C.brass, border: `1px solid ${C.border}` }}>
                {detailModal.id === "f1" && "Σ (Зарегистрированные ДДУ из реестра сделок)"}
                {detailModal.id === "f2" && "Gross Комиссия - Выплата брокерам - УСН 6% - Агрегатор 2.4% - Реклама - OPEX - Кредит"}
                {detailModal.id === "m1" && "Рекламный расход / Квалифицированные лиды (бюджет ≥ 10 млн ₽)"}
                {detailModal.id === "c1" && "(Выезды с показом 2+ ЖК и фото в CRM / Всего проведенных показов) × 100%"}
                {detailModal.id === "c6" && "(Зарегистрированные сделки ДДУ / Поставленные твёрдые брони) × 100%"}
                {!["f1", "f2", "m1", "c1", "c6"].includes(detailModal.id) && "Автоматическая агрегация из Event Core и выписок Точка Банка"}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  createTaskFromMetric(detailModal);
                  setDetailModal(null);
                }}
                className="flex-1 py-3 rounded-2xl text-xs font-bold kpress kcta"
              >
                + Поставить задачу в Канбан
              </button>
              <button
                onClick={() => setDetailModal(null)}
                className="px-4 py-3 rounded-2xl text-xs font-bold kpress"
                style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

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
            className="w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Новое управленческое решение (Канбан)</h3>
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
                    className="px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 kpress"
                    style={{
                      backgroundColor: voiceTarget === "task" ? C.redSoft : C.brassSoft,
                      color: voiceTarget === "task" ? C.red : C.brass
                    }}
                  >
                    {voiceTarget === "task" ? <MicOff size={12} /> : <Mic size={12} />}
                    <span>{voiceTarget === "task" ? "Слушаю..." : "🎙 Надиктовать"}</span>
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
                    <option value="critical">🔴 Критичный</option>
                    <option value="high">🟡 Высокий</option>
                    <option value="medium">🔵 Средний</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Ответственный:</label>
                  <input
                    type="text"
                    value={newTaskForm.owner}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, owner: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Срок:</label>
                  <input
                    type="text"
                    value={newTaskForm.due}
                    onChange={(e) => setNewTaskForm({ ...newTaskForm, due: e.target.value })}
                    className="w-full p-3 rounded-2xl outline-none"
                    style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1" style={{ color: C.textSecondary }}>Потеря, ₽:</label>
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
            className="w-full sm:max-w-md p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex justify-between items-center gap-2">
              <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Новая сделка ДДУ</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleDictation("deal")}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 kpress"
                  style={{
                    backgroundColor: voiceTarget === "deal" ? C.redSoft : C.brassSoft,
                    color: voiceTarget === "deal" ? C.red : C.brass
                  }}
                >
                  {voiceTarget === "deal" ? <MicOff size={12} /> : <Mic size={12} />}
                  <span>{voiceTarget === "deal" ? "Слушаю..." : "🎙 Голосом"}</span>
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
                <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: C.brass }}>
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
                  <span style={{ color: C.textSecondary }}>УСН 6% + Агрегатор 2.4%:</span>
                  <strong style={{ color: C.textSecondary }}>−{fmtRub(newDealPreview.taxAndAggr)}</strong>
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
            className="w-full sm:max-w-lg p-6 rounded-t-3xl sm:rounded-3xl space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
            style={{ backgroundColor: "#161A24", border: `1px solid ${C.border}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={18} style={{ color: C.brass }} />
                <div>
                  <h3 className="text-base font-bold" style={{ color: C.textPrimary }}>Журнал изменений (Audit Log)</h3>
                  <p className="text-[11px]" style={{ color: C.textSecondary }}>Все операции автоматически сохраняются в памяти браузера</p>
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
                  <div className="flex items-center justify-between text-[10px]" style={{ color: C.textTertiary }}>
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
                onClick={handleResetDemoData}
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