import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneMissed,
  PhoneIncoming,
  PhoneOutgoing,
  Home,
  ListChecks,
  Target,
  Menu,
  MapPin,
  Clock,
  ChevronRight,
  ChevronLeft,
  X,
  Plus,
  Delete,
  Mic,
  MicOff,
  Volume2,
  Grid3x3,
  AlertTriangle,
  Check,
  Users,
  FileText,
  HelpCircle,
  Sparkles,
  Search,
  Bell,
  MessageCircle,
  Filter,
  CalendarDays,
  AlarmClock,
} from "lucide-react";

/* ------------------------- KEY Economic Engine v1.0 ------------------------- */
/**
 * KEY Economic Engine v1.0
 *
 * Headless "nervous system" for the KEY CRM prototype.
 * No UI, no external dependencies.
 *
 * Design goals:
 *  - Minimum manual input.
 *  - Current CRM data remains the source of truth.
 *  - Derived metrics are calculated from clients, deals, tasks, calls and properties.
 *  - Event ledger can be added incrementally without replacing the existing CRM.
 *  - Economic, funnel, productivity and constraint analytics use one common model.
 *
 * Drop this file next to the CRM JSX and import the functions you need.
 */

const KEY_ENGINE_VERSION = "1.2.0";
const KEY_DATA_MODEL = Object.freeze({
  entities: ["lead", "client", "opportunity", "deal", "activity", "task", "agent", "property", "marketing_spend", "expense", "event", "target"],
  requiredFacts: {
    client: ["id", "name", "source", "stageIndex", "nextAction"],
    leadContext: ["status", "receivedAt", "assignedAt", "slaDueAt", "assignedAgentId"],
    deal: ["id", "clientId", "stage", "commission", "agent"],
    activity: ["type", "clientId", "result", "at"],
  },
  derived: ["conversion", "pipeline", "weightedPipeline", "forecast", "CAC", "CPL", "CPQL", "costPerDeal", "ROAS", "contribution", "operatingProfit", "agentProductivity", "capacity", "constraintScore"],
});

const KEY_STAGES = [
  { id: "new_lead", label: "Новый лид", index: 0, probability: 0.05 },
  { id: "qualified", label: "Квалификация", index: 1, probability: 0.18 },
  { id: "kev", label: "КЭВ", index: 2, probability: 0.24 },
  { id: "selection", label: "Подбор", index: 3, probability: 0.32 },
  { id: "showing_scheduled", label: "Показ назначен", index: 4, probability: 0.42 },
  { id: "showing_completed", label: "Показ состоялся", index: 5, probability: 0.52 },
  { id: "negotiation", label: "Переговоры", index: 6, probability: 0.64 },
  { id: "booking", label: "Бронь", index: 7, probability: 0.82 },
  { id: "won", label: "Сделка", index: 8, probability: 1.00 },
  { id: "lost", label: "Закрыт / отказ", index: 9, probability: 0.00 },
];

const KEY_EVENT_TYPES = Object.freeze({
  LEAD_CREATED: "lead.created",
  LEAD_ASSIGNED: "lead.assigned",
  LEAD_REASSIGNED: "lead.reassigned",
  LEAD_SLA_BREACHED: "lead.sla_breached",
  CONTACT_MADE: "lead.contact_made",
  LEAD_QUALIFIED: "lead.qualified",
  STAGE_CHANGED: "opportunity.stage_changed",
  MEETING_BOOKED: "meeting.booked",
  MEETING_COMPLETED: "meeting.completed",
  SHOWING_BOOKED: "showing.booked",
  SHOWING_COMPLETED: "showing.completed",
  ACTIVITY_COMPLETED: "activity.completed",
  NEXT_ACTION_SET: "next_action.set",
  CALL_STARTED: "call.started",
  CALL_COMPLETED: "call.completed",
  CALL_MISSED: "call.missed",
  MESSAGE_SENT: "message.sent",
  BOOKING_CREATED: "booking.created",
  DEAL_WON: "deal.won",
  DEAL_LOST: "deal.lost",
  PAYMENT_RECEIVED: "payment.received",
  DOCUMENT_SIGNED: "document.signed",
  TASK_CREATED: "task.created",
  POST_SALE_CHECK: "post_sale.check",
  MORTGAGE_APPROVED: "transaction.mortgage_approved",
  NEGOTIATION_STARTED: "negotiation.started",
  SELECTION_CREATED: "selection.created",
  MARKETING_LEAD_CREATED: "marketing.lead_created",
  MARKETING_CONTACTED: "marketing.contacted",
  MARKETING_QUALIFIED: "marketing.qualified",
  MARKETING_DEAL_WON: "marketing.deal_won",
  MARKETING_DEAL_LOST: "marketing.deal_lost",

});

/* ==========================================================================
 * KEY OS · EVENT CORE 2.0
 * One client movement model for calls, showings, tasks and deal events.
 *
 * EVENT → UNDERSTANDING → STATE → NEXT EVENT → CONTROL
 *
 * Rules:
 * - The system records events, not "activity for activity's sake".
 * - AI extracts context when a transcript exists.
 * - Agent can correct AI; important decisions remain human.
 * - Every active client has a next event OR an explicit waiting state.
 * - The system detects stalled movement; it does not invent meaningless work.
 * ========================================================================== */

const KEY_CLIENT_STATES = Object.freeze({
  NEW: "new",
  ACTIVE: "active",
  WAITING_CLIENT: "waiting_client",
  WAITING_EXTERNAL: "waiting_external",
  STALLED: "stalled",
  CLOSED: "closed",
  WON: "won",
});

function keyNormalizeContextText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function keyAIContextSignals(context = "") {
  const t = keyNormalizeContextText(context).toLowerCase();
  const objectRejection = /(?:эта|эта\s+квартира|этот|этот\s+вариант|этот\s+объект).{0,40}(?:не\s+подходит|не\s+бер[её]м|не\s+нужен|отпадает|не\s+хотим)/i.test(t);
  const clientRejection = /(?:не\s+будем\s+покупать|не\s+хотим\s+покупать|покупка\s+не\s+актуальна|поиск\s+не\s+актуален|больше\s+не\s+ищем|отказываемся\s+от\s+покупки|передумали\s+покупать)/i.test(t);
  const think = /подум(?:ать|аем|ать)|надо\s+подумать|нужно\s+подумать|верн(?:усь|ёмся)|вернуться|позвон(?:им|ить)\s+завтра|созвон\s+завтра/i.test(t);
  const requirementChange = /(?:передумал(?:и)?|теперь\s+(?:важн|нужн)|изменил(?:и)?\s+(?:требован|бюджет)|друг(?:ой|ой\s+район)|нов(?:ые|ые\s+требован)|больше\s+комнат|меньше\s+бюджет)/i.test(t);
  const explicitDecision = /(?:покупаем|будем\s+брать|бер[её]м\s+эту|выбираем\s+эту|готов(?:ы|а)\s+брать|купим\s+за\s+(?:свои|наличные)|бер[её]м\s+за\s+(?:свои|наличные))/i.test(t);
  const mortgage = /ипотек|банк|одобр(?:ил|ено|ение)|кредит/i.test(t);
  const docs = /документ|документы|подпис(?:ываем|ать|ание)/i.test(t);
  const booking = /брон(?:ь|ировать|ируем)/i.test(t);
  const showing = /показ|посмотр(?:еть|им)|ещ[её]\s+\d|друг(?:ой|ие)\s+вариант/i.test(t);
  const selection = /подбор|подобрать|вариант(?:ы|ов)/i.test(t);
  return { t, objectRejection, clientRejection, think, requirementChange, explicitDecision, mortgage, docs, booking, showing, selection };
}

function keyInferNextEventFromContext(context = "") {
  const s = keyAIContextSignals(context);
  if (!s.t) return null;

  // Context beats keywords: a client may reject one object while still buying.
  if (s.clientRejection) return null;
  if (s.think) return { type: "call", required: true, reason: "client_thinks" };
  if (s.requirementChange || s.objectRejection) return { type: "selection", required: true, reason: "context_update" };
  if (s.explicitDecision) return { type: "decision", required: true, reason: "decision" };
  if (s.booking) return { type: "booking", required: true, reason: "booking" };
  if (s.docs && !s.mortgage) return { type: "documents", required: true, reason: "documents" };
  if (s.mortgage) return { type: "mortgage", required: true, reason: "mortgage" };
  if (s.showing) return { type: "showing", required: true, reason: "next_showing" };
  if (s.selection) return { type: "selection", required: true, reason: "selection" };
  return null;
}

function keyClientStateFromContext(context, currentState = KEY_CLIENT_STATES.ACTIVE) {
  const s = keyAIContextSignals(context);
  if (s.clientRejection) return KEY_CLIENT_STATES.CLOSED;
  if (s.objectRejection || s.requirementChange) return KEY_CLIENT_STATES.ACTIVE;
  if (s.think) return KEY_CLIENT_STATES.WAITING_CLIENT;
  if (s.mortgage && /жд[её]м|ожида|на\s+рассмотрении|пока\s+банк/i.test(s.t)) return KEY_CLIENT_STATES.WAITING_EXTERNAL;
  if (s.docs && /жд[её]м|ожида|задерж/i.test(s.t)) return KEY_CLIENT_STATES.WAITING_EXTERNAL;
  return currentState;
}

function keyEventDecision({ context = "", explicitNext = null, currentState = KEY_CLIENT_STATES.ACTIVE } = {}) {
  const normalized = keyNormalizeContextText(context);
  const inferred = explicitNext || keyInferNextEventFromContext(normalized);
  const state = keyClientStateFromContext(normalized, currentState);
  const stalled = state === KEY_CLIENT_STATES.ACTIVE && !inferred && !normalized;
  return { context: normalized, state, nextEvent: inferred, stalled };
}

/* ==========================================================================
 * KEY OS · CANONICAL EVENT STATE MACHINE 1.0
 *
 * Event is the source of truth.
 * stageIndex is a derived/UI compatibility field, not the decision engine.
 *
 * EVENT → UNDERSTANDING → STATE → NEXT EVENT → CONTROL
 *
 * The machine answers only:
 * 1. What happened?
 * 2. What client state follows?
 * 3. Did the client move?
 * 4. What is the next required event?
 * 5. Does a human need to intervene?
 *
 * It never invents client intent and never coaches the agent during contact.
 * ========================================================================== */

/* KEY OS 8 · CALL + SHOWING ARE ROUTED THROUGH EVENT CORE */

/* ==========================================================================
 * KEY OS · LEAD + QUALIFICATION CORE
 *
 * Qualification is an understanding event, not a form-completion gate.
 * The agent can add what was actually discovered; the system structures it.
 * It must not invent budget, district, rooms, etc.
 * ========================================================================== */

function keyNormalizeQualificationPayload(payload = {}) {
  const p = payload || {};
  return {
    occupation: keyNormalizeContextText(p.occupation),
    workplace: keyNormalizeContextText(p.workplace),
    homeOffice: keyNormalizeContextText(p.homeOffice),
    children: keyNormalizeContextText(p.children),
    schools: keyNormalizeContextText(p.schools),
    infrastructure: keyNormalizeContextText(p.infrastructure),
    rooms: keyNormalizeContextText(p.rooms),
    district: keyNormalizeContextText(p.district),
    whyDistrict: keyNormalizeContextText(p.whyDistrict),
    mustHave: keyNormalizeContextText(p.mustHave),
    dealbreakers: keyNormalizeContextText(p.dealbreakers),
    budget: keyNormalizeContextText(p.budget),
    timeframe: keyNormalizeContextText(p.timeframe),
    changed: keyNormalizeContextText(p.changed),
    raw: keyNormalizeContextText(p.raw || p.context),
  };
}

function processKEYLeadEvent({ client = null, payload = {}, context = "" } = {}) {
  const q = keyNormalizeQualificationPayload({ ...payload, context });
  const understood =
    !!(q.occupation || q.workplace || q.children || q.schools || q.rooms ||
       q.district || q.mustHave || q.dealbreakers || q.budget || q.timeframe || q.raw);

  return processKEYEvent({
    type: KEY_EVENT_TYPES.CONTACT_MADE,
    client,
    context: q.raw,
    payload: {
      qualification: q,
      understood,
    },
  });
}

function processKEYQualificationEvent({ client = null, payload = {}, context = "" } = {}) {
  const q = keyNormalizeQualificationPayload({ ...payload, context });

  const hasActionableNeed =
    !!(q.rooms || q.district || q.mustHave || q.dealbreakers || q.budget || q.timeframe);

  const result = processKEYEvent({
    type: KEY_EVENT_TYPES.LEAD_QUALIFIED,
    client,
    context: q.raw,
    payload: { qualification: q, hasActionableNeed },
  });

  return {
    ...result,
    qualification: q,
    // LEAD_QUALIFIED is always recorded. Selection starts only when the
    // accumulated context is already actionable; otherwise continuity is
    // handled by the normal next-contact policy.
    nextEvent: hasActionableNeed
      ? (result.nextEvent || { type: "selection", required: true, reason: "qualification_progress" })
      : null,
  };
}

function keyMergeClientNeeds(client, qualification = {}) {
  if (!client) return client;

  const oldNeeds = client.needs || {};
  const next = { ...oldNeeds };

  Object.entries(qualification).forEach(([key, value]) => {
    if (value) next[key] = value;
  });

  return {
    ...client,
    needs: next,
  };
}

/* ==========================================================================
 * KEY OS · LEAD ENGINE V1
 *
 * Lead Engine is embedded into the existing Client lifecycle instead of
 * introducing a second parallel CRM. The client remains the CRM source of
 * truth; leadContext carries acquisition context, routing and SLA facts.
 *
 * LEAD → CONTEXT → ROUTING → SLA → AGENT → QUALIFICATION → DEAL → MARKETING
 * ========================================================================== */

const KEY_LEAD_ENGINE_VERSION = "1.0.0";
const KEY_LEAD_SLA_MINUTES = 2;
const KEY_LEAD_STATUSES = Object.freeze({
  NEW: "new",
  CONTACTED: "contacted",
  QUALIFIED: "qualified",
  ESCALATED: "escalated",
});

function keyNormalizeLeadContext(value = {}) {
  const v = value || {};
  const calculator = v.calculator || {};
  return {
    source: keyNormalizeContextText(v.source || v.channel || ""),
    channel: keyNormalizeContextText(v.channel || v.source || ""),
    campaignId: keyNormalizeContextText(v.campaignId),
    campaignName: keyNormalizeContextText(v.campaignName),
    offerId: keyNormalizeContextText(v.offerId),
    offer: keyNormalizeContextText(v.offer || v.offerName),
    hook: keyNormalizeContextText(v.hook || v.message),
    landingId: keyNormalizeContextText(v.landingId),
    landing: keyNormalizeContextText(v.landing || v.landingName),
    propertyId: keyNormalizeContextText(v.propertyId),
    property: keyNormalizeContextText(v.property || v.complex || v.jk),
    interest: keyNormalizeContextText(v.interest),
    // Marketing attribution fields: preserved as structured data, not free text.
    utmSource: keyNormalizeContextText(v.utmSource || v.utm_source),
    utmMedium: keyNormalizeContextText(v.utmMedium || v.utm_medium),
    utmCampaign: keyNormalizeContextText(v.utmCampaign || v.utm_campaign || v.campaignName),
    utmContent: keyNormalizeContextText(v.utmContent || v.utm_content),
    utmTerm: keyNormalizeContextText(v.utmTerm || v.utm_term),
    yclid: keyNormalizeContextText(v.yclid),
    landingPage: keyNormalizeContextText(v.landingPage || v.landing_page || v.pageUrl),
    formService: keyNormalizeContextText(v.formService || v.form_service),
    formSubmissionId: keyNormalizeContextText(v.formSubmissionId || v.form_submission_id || v.externalSubmissionId),
    interestType: keyNormalizeContextText(v.interestType || v.interest_type),
    firstTouch: v.firstTouch && typeof v.firstTouch === "object" ? { ...v.firstTouch } : {},
    lastPaidTouch: v.lastPaidTouch && typeof v.lastPaidTouch === "object" ? { ...v.lastPaidTouch } : {},
    calculator: {
      used: Boolean(calculator.used),
      resultRequested: Boolean(calculator.resultRequested),
      price: calculator.price ?? null,
      downPayment: calculator.downPayment ?? null,
      term: calculator.term ?? null,
      mortgageProgram: keyNormalizeContextText(calculator.mortgageProgram),
    },
    landingParams: v.landingParams && typeof v.landingParams === "object" ? { ...v.landingParams } : {},
  };
}

function keyBuildLeadContext({
  data = {},
  now = new Date(),
  assignedAgent = null,
  existing = null,
} = {}) {
  const existingContext = keyNormalizeLeadContext(existing || {});
  const incoming = keyNormalizeLeadContext(data.marketingContext || data.leadContext || data);
  const merged = {
    ...existingContext,
    ...Object.fromEntries(Object.entries(incoming).filter(([k, v]) => {
      if (k === "calculator" || k === "landingParams") return false;
      return v !== "";
    })),
    calculator: {
      ...existingContext.calculator,
      ...incoming.calculator,
    },
    landingParams: {
      ...existingContext.landingParams,
      ...incoming.landingParams,
    },
    // First touch is write-once: later sessions must not overwrite acquisition origin.
    firstTouch: Object.keys(existingContext.firstTouch || {}).length
      ? existingContext.firstTouch
      : { ...(incoming.firstTouch || {}) },
    // Last paid touch updates only when new paid attribution is actually present.
    lastPaidTouch: (
      incoming.utmSource || incoming.utmMedium || incoming.utmCampaign || incoming.yclid
    ) ? {
      ...(existingContext.lastPaidTouch || {}),
      source: incoming.utmSource || incoming.lastPaidTouch?.source || "",
      medium: incoming.utmMedium || incoming.lastPaidTouch?.medium || "",
      campaign: incoming.utmCampaign || incoming.lastPaidTouch?.campaign || "",
      content: incoming.utmContent || incoming.lastPaidTouch?.content || "",
      term: incoming.utmTerm || incoming.lastPaidTouch?.term || "",
      yclid: incoming.yclid || incoming.lastPaidTouch?.yclid || "",
      landingPage: incoming.landingPage || incoming.lastPaidTouch?.landingPage || "",
      at: incoming.lastPaidTouch?.at || now.toISOString(),
    } : (existingContext.lastPaidTouch || {}),
  };

  const receivedAt = existing?.receivedAt || data.receivedAt || now.toISOString();
  const assignedAt = existing?.assignedAt || data.assignedAt || now.toISOString();
  const receivedMs = Date.parse(receivedAt);
  const assignedMs = Date.parse(assignedAt);
  const slaBaseMs = Number.isFinite(receivedMs) ? receivedMs : (Number.isFinite(assignedMs) ? assignedMs : now.getTime());
  const slaDueAt = existing?.slaDueAt || data.slaDueAt || new Date(slaBaseMs + KEY_LEAD_SLA_MINUTES * 60 * 1000).toISOString();
  const currentStatus = existing?.status || data.leadStatus || KEY_LEAD_STATUSES.NEW;

  return {
    version: KEY_LEAD_ENGINE_VERSION,
    status: currentStatus,
    receivedAt,
    assignedAt,
    slaDueAt,
    firstContactAt: existing?.firstContactAt || data.firstContactAt || null,
    qualifiedAt: existing?.qualifiedAt || data.qualifiedAt || null,
    slaBreachedAt: existing?.slaBreachedAt || data.slaBreachedAt || null,
    assignedAgentId: existing?.assignedAgentId || data.assignedAgentId || assignedAgent?.id || null,
    assignedAgentName: existing?.assignedAgentName || data.assignedAgentName || assignedAgent?.name || null,
    ...merged,
  };
}

function keyLeadLoadByAgent(clients = []) {
  const load = {};
  (clients || []).forEach((client) => {
    if (!client?.ownerId) return;
    const stage = Number(client.stageIndex ?? 0);
    const active = stage < FUNNEL_STAGES.length - 1 && client.workflowState !== KEY_CLIENT_STATES.CLOSED && client.workflowState !== KEY_CLIENT_STATES.WON;
    if (!active) return;
    load[client.ownerId] = (load[client.ownerId] || 0) + 1;
  });
  return load;
}

function keySelectLeadAssignee({ clients = [], agents = [], preferredAgentId = null, excludeAgentId = null } = {}) {
  const candidates = (agents || [])
    .filter((agent) => agent?.active !== false && agent?.role === "Агент" && agent?.id !== excludeAgentId)
    .map((agent) => ({ agent, capacity: toNumber(agent.capacity, KEY_DEFAULTS.capacity.maxActiveClientsPerAgent), load: 0 }))
    .filter((item) => item.agent);

  if (!candidates.length) return { agent: null, load: 0, atCapacity: false };

  const load = keyLeadLoadByAgent(clients);
  candidates.forEach((item) => { item.load = load[item.agent.id] || 0; });

  candidates.sort((a, b) => {
    const aAvailable = a.load < a.capacity ? 0 : 1;
    const bAvailable = b.load < b.capacity ? 0 : 1;
    if (aAvailable !== bAvailable) return aAvailable - bAvailable;
    if (a.load !== b.load) return a.load - b.load;
    if (preferredAgentId) {
      if (a.agent.id === preferredAgentId && b.agent.id !== preferredAgentId) return -1;
      if (b.agent.id === preferredAgentId && a.agent.id !== preferredAgentId) return 1;
    }
    return String(a.agent.name || "").localeCompare(String(b.agent.name || ""), "ru");
  });

  const picked = candidates[0];
  return {
    agent: picked.agent,
    load: picked.load,
    atCapacity: picked.load >= picked.capacity,
  };
}

// Pure lead-assignment decision: keep explicit selection, load routing, and fallback
// in one testable place; state writes and side effects remain in createClient.
function keyResolvePrototypeLeadAssignment({ clients = [], agents = [], requestedAgentId = null, preferredAgentId = null, fallbackAgent = null } = {}) {
  const explicitAgent = (agents || []).find((agent) =>
    agent.id === requestedAgentId && agent.active !== false && agent.role === "Агент"
  ) || null;
  const route = explicitAgent
    ? { agent: explicitAgent, load: 0, atCapacity: false }
    : keySelectLeadAssignee({ clients, agents, preferredAgentId });
  return {
    explicitAgent,
    route,
    assignedAgent: route.agent || fallbackAgent || null,
    reason: explicitAgent ? "explicit_assignment" : "lead_routing",
  };
}

// Pure first-task projection for a new lead. IDs and all state/event side effects
// stay with createClient so this extraction does not change lifecycle ordering.
function keyBuildPrototypeLeadFirstTask({
  client,
  nextAction,
  finalTime,
  finalDate,
  todayIso,
  assignedAgent,
  finalLeadContext,
  isShowing = false,
  taskId,
} = {}) {
  if (!client || !nextAction || !assignedAgent) return null;
  const startMinutes = timeToMinutes(finalTime || "10:00");
  return {
    id: taskId,
    title: nextAction.text,
    property: client.name,
    time: finalTime,
    clientId: client.id,
    ownerId: assignedAgent.id,
    ...(isShowing
      ? { endTime: minutesToTime(startMinutes + 60), day: finalDate === todayIso ? "today" : finalDate, date: finalDate, kind: "showing", clientName: client.name }
      : { day: finalDate === todayIso ? "today" : finalDate, date: finalDate, clientName: client.name, contactName: client.name, contactPhone: client.phone }),
    priority: "high",
    assignee: assignedAgent.name,
    done: false,
    overdue: false,
    desc: "Первый контакт создан Lead Engine после поступления лида.",
    leadSlaDueAt: finalLeadContext?.slaDueAt,
    leadEngine: true,
  };
}

function keyLeadSLAState(leadContext, nowMs = Date.now()) {
  if (!leadContext?.slaDueAt) return { status: "none", remainingSeconds: null, overdueSeconds: 0 };
  const dueMs = Date.parse(leadContext.slaDueAt);
  if (!Number.isFinite(dueMs)) return { status: "none", remainingSeconds: null, overdueSeconds: 0 };
  if (leadContext.firstContactAt) return { status: "met", remainingSeconds: 0, overdueSeconds: 0 };
  const diff = dueMs - nowMs;
  if (diff >= 0) return { status: "active", remainingSeconds: Math.ceil(diff / 1000), overdueSeconds: 0 };
  return { status: "breached", remainingSeconds: 0, overdueSeconds: Math.floor(Math.abs(diff) / 1000) };
}

function keyFormatLeadSLA(leadContext, nowMs = Date.now()) {
  const state = keyLeadSLAState(leadContext, nowMs);
  if (state.status === "met") return "SLA соблюдён";
  if (state.status === "breached") {
    const minutes = Math.floor(state.overdueSeconds / 60);
    const seconds = state.overdueSeconds % 60;
    return `SLA нарушен · ${minutes}:${String(seconds).padStart(2, "0")}`;
  }
  if (state.status === "active") {
    const minutes = Math.floor(state.remainingSeconds / 60);
    const seconds = state.remainingSeconds % 60;
    return `Связаться в течение ${minutes}:${String(seconds).padStart(2, "0")}`;
  }
  return "";
}

function keyLeadContextSummary(client = {}) {
  const lead = client.leadContext || client.marketingContext || {};
  return {
    source: lead.channel || lead.source || client.source || "—",
    campaign: lead.campaignName || lead.campaignId || "—",
    offer: lead.offer || "—",
    hook: lead.hook || "—",
    landing: lead.landing || lead.landingId || "—",
    property: lead.property || "—",
    interest: lead.interest || "—",
    interestType: lead.interestType || "—",
    utmSource: lead.utmSource || "—",
    utmMedium: lead.utmMedium || "—",
    utmCampaign: lead.utmCampaign || "—",
    utmContent: lead.utmContent || "—",
    utmTerm: lead.utmTerm || "—",
    yclid: lead.yclid || "—",
    landingPage: lead.landingPage || "—",
    formService: lead.formService || client.externalFormService || "—",
    formSubmissionId: lead.formSubmissionId || client.formSubmissionId || "—",
  };
}

function keyMarkLeadContacted(client, { at = new Date().toISOString() } = {}) {
  if (!client) return client;
  const lead = keyBuildLeadContext({ existing: client.leadContext, now: new Date(at) });
  const nextLead = { ...lead, status: KEY_LEAD_STATUSES.CONTACTED, firstContactAt: lead.firstContactAt || at };
  return {
    ...client,
    leadStatus: nextLead.status,
    leadFirstContactAt: nextLead.firstContactAt,
    leadContext: nextLead,
  };
}

function keyMarkLeadQualified(client, { at = new Date().toISOString() } = {}) {
  if (!client) return client;
  const lead = keyBuildLeadContext({ existing: client.leadContext, now: new Date(at) });
  const nextLead = { ...lead, status: KEY_LEAD_STATUSES.QUALIFIED, firstContactAt: lead.firstContactAt || at, qualifiedAt: lead.qualifiedAt || at };
  return {
    ...client,
    leadStatus: nextLead.status,
    leadFirstContactAt: nextLead.firstContactAt,
    qualifiedAt: client.qualifiedAt || nextLead.qualifiedAt,
    leadContext: nextLead,
  };
}

function normalizeKEYInboundLeadPayload(raw = {}) {
  const r = raw?.payload && typeof raw.payload === "object" ? { ...raw, ...raw.payload } : (raw || {});
  return {
    name: keyNormalizeContextText(r.name || r.fullName || r.full_name || r.clientName || r.contactName),
    phone: keyNormalizeContextText(r.phone || r.contactPhone || r.tel),
    source: keyNormalizeContextText(r.source || r.channel || r.utmSource || "marketing"),
    leadSource: keyNormalizeContextText(r.source || r.channel || r.utmSource || "marketing"),
    receivedAt: r.receivedAt || r.createdAt || new Date().toISOString(),
    marketingContext: {
      source: r.source || r.channel || r.utmSource || "marketing",
      channel: r.channel || r.source || "marketing",
      campaignId: r.campaignId || r.utmCampaignId || "",
      campaignName: r.campaignName || r.utmCampaign || "",
      offerId: r.offerId || "",
      offer: r.offer || r.offerName || "",
      hook: r.hook || r.message || r.adText || "",
      landingId: r.landingId || r.landingPageId || "",
      landing: r.landing || r.landingName || r.page || "",
      propertyId: r.propertyId || "",
      property: r.property || r.complex || r.jk || r.jkName || "",
      interest: r.interest || r.request || "",
      calculator: r.calculator || {
        used: Boolean(r.calculatorUsed),
        resultRequested: Boolean(r.calculationRequested || r.resultRequested),
        price: r.calculatorPrice ?? null,
        downPayment: r.downPayment ?? null,
        term: r.term ?? null,
        mortgageProgram: r.mortgageProgram || "",
      },
      // Accept both camelCase and standard URL parameter names from the external form.
      utmSource: r.utmSource || r.utm_source || "",
      utmMedium: r.utmMedium || r.utm_medium || "",
      utmCampaign: r.utmCampaign || r.utm_campaign || "",
      utmContent: r.utmContent || r.utm_content || "",
      utmTerm: r.utmTerm || r.utm_term || "",
      yclid: r.yclid || "",
      landingPage: r.landingPage || r.landing_page || r.pageUrl || "",
      formService: r.formService || r.form_service || "",
      formSubmissionId: r.formSubmissionId || r.form_submission_id || r.externalSubmissionId || "",
      interestType: r.interestType || r.interest_type || "",
      firstTouch: r.firstTouch && typeof r.firstTouch === "object" ? r.firstTouch : {
        at: r.firstTouchAt || r.receivedAt || r.createdAt || new Date().toISOString(),
        source: r.firstUtmSource || r.utmSource || r.utm_source || r.source || r.channel || "",
        medium: r.firstUtmMedium || r.utmMedium || r.utm_medium || "",
        campaign: r.firstUtmCampaign || r.utmCampaign || r.utm_campaign || r.campaignName || "",
        content: r.firstUtmContent || r.utmContent || r.utm_content || "",
        term: r.firstUtmTerm || r.utmTerm || r.utm_term || "",
        landingPage: r.firstLandingPage || r.landingPage || r.landing_page || r.pageUrl || "",
      },
      lastPaidTouch: r.lastPaidTouch && typeof r.lastPaidTouch === "object" ? r.lastPaidTouch : {},
      landingParams: r.landingParams && typeof r.landingParams === "object" ? r.landingParams : {
        utm_source: r.utm_source || r.utmSource || "",
        utm_medium: r.utm_medium || r.utmMedium || "",
        utm_campaign: r.utm_campaign || r.utmCampaign || "",
        utm_content: r.utm_content || r.utmContent || "",
        utm_term: r.utm_term || r.utmTerm || "",
        yclid: r.yclid || "",
      },
    },
    externalFormService: r.formService || r.form_service || "",
    formSubmissionId: r.formSubmissionId || r.form_submission_id || r.externalSubmissionId || "",
    nextAction: r.nextAction || null,
    assignedAgentId: r.assignedAgentId || r.ownerId || null,
    externalLeadId: r.externalLeadId || r.leadId || r.id || null,
  };
}

/* ==========================================================================
 * KEY OS · MARKETING FEEDBACK BRIDGE V1
 *
 * KEY OS owns the customer lifecycle. Marketing owns acquisition and offer
 * optimization. This bridge sends canonical outcome facts back without
 * exposing CRM internals to the marketing layer.
 *
 * Contract:
 *   window.dispatchEvent(new CustomEvent("key:marketing-event", {
 *     detail: { type, at, clientId, attribution, payload }
 *   }))
 *
 * Host/backend may subscribe to this event or use
 * window.KEYMarketingBridge.subscribe/ingest in a future transport adapter.
 * ========================================================================== */

const KEY_MARKETING_BRIDGE_VERSION = "1.0.0";

function keyMarketingAttribution(client = {}) {
  const lead = client?.leadContext || client?.marketingContext || {};
  return {
    source: lead.source || lead.channel || client?.source || null,
    channel: lead.channel || lead.source || null,
    campaignId: lead.campaignId || null,
    campaignName: lead.campaignName || null,
    offerId: lead.offerId || null,
    offer: lead.offer || null,
    hook: lead.hook || null,
    landingId: lead.landingId || null,
    landing: lead.landing || null,
    propertyId: lead.propertyId || null,
    property: lead.property || client?.property || null,
    interest: lead.interest || null,
    interestType: lead.interestType || null,
    utmSource: lead.utmSource || null,
    utmMedium: lead.utmMedium || null,
    utmCampaign: lead.utmCampaign || null,
    utmContent: lead.utmContent || null,
    utmTerm: lead.utmTerm || null,
    yclid: lead.yclid || null,
    landingPage: lead.landingPage || null,
    firstTouch: lead.firstTouch || null,
    lastPaidTouch: lead.lastPaidTouch || null,
    formService: lead.formService || client?.externalFormService || null,
    formSubmissionId: lead.formSubmissionId || client?.formSubmissionId || null,
  };
}

function keyBuildMarketingOutcome(client, type, payload = {}) {
  return {
    version: KEY_MARKETING_BRIDGE_VERSION,
    type,
    at: new Date().toISOString(),
    clientId: client?.id || null,
    leadStatus: client?.leadContext?.status || client?.leadStatus || null,
    attribution: keyMarketingAttribution(client),
    payload: { ...payload },
  };
}

function emitKEYMarketingOutcome(client, type, payload = {}) {
  if (typeof window === "undefined") return null;
  const event = keyBuildMarketingOutcome(client, type, payload);
  try {
    window.dispatchEvent(new CustomEvent("key:marketing-event", { detail: event }));
  } catch (_) {}
  try {
    if (typeof window.KEYMarketingBridge?.ingest === "function") {
      window.KEYMarketingBridge.ingest(event);
    }
  } catch (_) {}
  return event;
}

/* ==========================================================================
 * KEY OS · SELECTION + SHOWING CORE
 *
 * A showing is a learning event. Its result can change the client's context.
 * The system structures what the agent discovered; it does not coach the
 * agent during the showing and does not invent a decision.
 * ========================================================================== */

function keyNormalizeSelectionPayload(payload = {}) {
  return {
    objectIds: Array.isArray(payload.objectIds) ? payload.objectIds : [],
    objectNames: Array.isArray(payload.objectNames) ? payload.objectNames : [],
    reason: keyNormalizeContextText(payload.reason),
    context: keyNormalizeContextText(payload.context || payload.raw),
  };
}

function processKEYSelectionEvent({ client = null, payload = {}, context = "" } = {}) {
  const p = keyNormalizeSelectionPayload({ ...payload, context });
  const result = processKEYEvent({
    type: KEY_EVENT_TYPES.SELECTION_CREATED,
    client,
    context: p.context || p.reason,
    payload: p,
  });

  return {
    ...result,
    selection: p,
    nextEvent: {
      type: "showing",
      required: true,
      reason: "selection_ready",
      objectIds: p.objectIds,
    },
    nextAction: keyNextActionForEvent({
      type: "showing",
      required: true,
      reason: "selection_ready",
      objectIds: p.objectIds,
    }),
  };
}

function keyExtractShowingLearning(context = "") {
  const raw = keyNormalizeContextText(context);
  if (!raw) return {
    raw: "",
    liked: "",
    disliked: "",
    changed: "",
    concerns: "",
    decision: "",
  };

  const pick = (patterns) => {
    const m = raw.match(patterns);
    return m ? keyNormalizeContextText(m[1] || m[0]) : "";
  };

  return {
    raw,
    liked: pick(/(?:понравил(?:ось|ась)|нравится|понравилась?)\s*[:\-]?\s*(.+?)(?:\.|;|$)/i),
    disliked: pick(/(?:не понравил(?:ось|ась)|не нравится|не подходит)\s*[:\-]?\s*(.+?)(?:\.|;|$)/i),
    changed: pick(/(?:изменил(?:ось|и)|изменилось|теперь важно|новое условие)\s*[:\-]?\s*(.+?)(?:\.|;|$)/i),
    concerns: pick(/(?:сомнени[ея]|вопрос|опасени[ея]|беспокоит)\s*[:\-]?\s*(.+?)(?:\.|;|$)/i),
    decision: pick(/(?:решили|решение|берём|не берём|подумаем)\s*[:\-]?\s*(.+?)(?:\.|;|$)/i),
  };
}

function processKEYShowingEvent({ client = null, payload = {}, context = "" } = {}) {
  const learning = keyExtractShowingLearning(context);
  const combinedContext = [
    learning.liked && `Понравилось: ${learning.liked}`,
    learning.disliked && `Не подходит: ${learning.disliked}`,
    learning.changed && `Изменилось: ${learning.changed}`,
    learning.concerns && `Сомнения: ${learning.concerns}`,
    learning.decision && `Решение: ${learning.decision}`,
  ].filter(Boolean).join(" · ");

  const result = processKEYEvent({
    type: KEY_EVENT_TYPES.SHOWING_COMPLETED,
    client,
    context: combinedContext || learning.raw,
    mode: /надо подумать|нужно подумать|подумаем|подумаю/i.test(learning.raw) ? "think" : "",
    payload: {
      ...payload,
      learning,
    },
  });

  return {
    ...result,
    showing: learning,
    // If the showing generated new information, that information becomes the
    // new client context. We do not advance a sales stage merely because a
    // showing happened.
    contextChanged: !!(learning.liked || learning.disliked || learning.changed || learning.concerns),
  };
}

/* ==========================================================================
 * KEY OS · DECISION → BOOKING → DOCUMENTS → MORTGAGE → DEAL CORE
 *
 * A transaction is a chain of responsibilities, not a chain of UI screens.
 * Each important external commitment creates an event with an owner.
 * The agent remains responsible for client communication; specialist
 * functions own their domain work.
 * ========================================================================== */

const KEY_TRANSACTION_EVENTS = Object.freeze({
  DECISION_READY: "transaction.decision_ready",
  BOOKING_CREATED: KEY_EVENT_TYPES.BOOKING_CREATED,
  BOOKING_FAILED: "transaction.booking_failed",
  DOCUMENTS_REQUESTED: "transaction.documents_requested",
  DOCUMENTS_READY: "transaction.documents_ready",
  DOCUMENTS_DELAYED: "transaction.documents_delayed",
  MORTGAGE_REQUESTED: "transaction.mortgage_requested",
  MORTGAGE_APPROVED: "transaction.mortgage_approved",
  MORTGAGE_REJECTED: "transaction.mortgage_rejected",
  PAYMENT_PENDING: "transaction.payment_pending",
  PAYMENT_RECEIVED: KEY_EVENT_TYPES.PAYMENT_RECEIVED,
  SIGNING_SCHEDULED: "transaction.signing_scheduled",
  DEAL_WON: KEY_EVENT_TYPES.DEAL_WON,
});

function keyTransactionOwner(eventType) {
  const ownerByEvent = new Map([
    [KEY_TRANSACTION_EVENTS.DECISION_READY, "agent"],
    [KEY_TRANSACTION_EVENTS.BOOKING_CREATED, "agent"],
    [KEY_TRANSACTION_EVENTS.BOOKING_FAILED, "agent"],
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_REQUESTED, "responsible_function"],
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_READY, "responsible_function"],
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED, "responsible_function"],
    [KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED, "mortgage"],
    [KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED, "mortgage"],
    [KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED, "mortgage"],
    [KEY_TRANSACTION_EVENTS.PAYMENT_PENDING, "finance"],
    [KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED, "finance"],
    [KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED, "responsible_function"],
    [KEY_TRANSACTION_EVENTS.DEAL_WON, "agent"],
  ]);
  return ownerByEvent.get(eventType) || "agent";
}

function keyTransactionOutcome(context = "") {
  const raw = keyNormalizeContextText(context);

  if (/отказ.*ипотек|ипотек.*отказ|банк.*отказ|не одобр/i.test(raw)) return "mortgage_rejected";
  if (/ипотек.*одобр|банк.*одобр/i.test(raw)) return "mortgage_approved";
  if (/бронь.*не|бронировать.*не|бронь сорвал|бронь отмен/i.test(raw)) return "booking_failed";
  if (/документ.*задерж|документ.*не готов|задержк/i.test(raw)) return "documents_delayed";
  if (/документ(?:ы)?\s*(?:готов|готовы)|готов(?:ы)?\s*документ/i.test(raw)) return "documents_ready";
  if (/сделка\s*(?:заверш|закрыт)|договор\s*(?:подписан|подписали)|все\s*подписал/i.test(raw)) return "deal_won";
  if (/готов.*подпис|подписани[ея].*назнач/i.test(raw)) return "signing_scheduled";
  if (/оплат.*получ|деньги.*получ|оплата внес/i.test(raw)) return "payment_received";
  if (/готов.*брони|бронируем|бронь/i.test(raw)) return "booking";
  if (/готов.*покуп|бер[её]м|покупаем/i.test(raw)) return "decision_ready";

  return null;
}

function processKEYTransactionEvent({
  client = null,
  type,
  context = "",
  payload = {},
} = {}) {
  const outcome = keyTransactionOutcome(context);
  const currentState = client?.workflowState || KEY_CLIENT_STATES.ACTIVE;

  let state = currentState;
  let nextEvent = null;
  let stage = Number(client?.stageIndex ?? 0);
  let movement = "context_only";
  let owner = keyTransactionOwner(type);

  switch (type) {
    case KEY_TRANSACTION_EVENTS.DECISION_READY:
      stage = 6;
      movement = "forward";
      nextEvent = { type: "booking", required: true, reason: "decision_ready" };
      break;

    case KEY_TRANSACTION_EVENTS.BOOKING_CREATED:
      stage = 7;
      movement = "forward";
      nextEvent = { type: "documents", required: true, reason: "booking_created" };
      break;

    case KEY_TRANSACTION_EVENTS.BOOKING_FAILED:
      state = KEY_CLIENT_STATES.ACTIVE;
      movement = "return_to_selection";
      nextEvent = {
        type: "selection",
        required: true,
        reason: "booking_failed_client_not_lost",
      };
      break;

    case KEY_TRANSACTION_EVENTS.DOCUMENTS_REQUESTED:
      stage = 7;
      state = KEY_CLIENT_STATES.WAITING_EXTERNAL;
      movement = "waiting_external";
      nextEvent = null;
      break;

    case KEY_TRANSACTION_EVENTS.DOCUMENTS_READY:
      stage = 7;
      movement = "forward";
      nextEvent = { type: "signing", required: true, reason: "documents_ready" };
      break;

    case KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED:
      state = KEY_CLIENT_STATES.WAITING_EXTERNAL;
      movement = "waiting_external";
      nextEvent = null;
      break;

    case KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED:
      state = KEY_CLIENT_STATES.WAITING_EXTERNAL;
      movement = "waiting_external";
      nextEvent = null;
      break;

    case KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED:
      state = KEY_CLIENT_STATES.ACTIVE;
      movement = "forward";
      nextEvent = { type: "documents", required: true, reason: "mortgage_approved" };
      break;

    case KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED:
      state = KEY_CLIENT_STATES.ACTIVE;
      movement = "return_to_solution";
      nextEvent = {
        type: "selection",
        required: true,
        reason: "mortgage_rejected_client_not_lost",
      };
      break;

    case KEY_TRANSACTION_EVENTS.PAYMENT_PENDING:
      state = KEY_CLIENT_STATES.WAITING_EXTERNAL;
      movement = "waiting_external";
      nextEvent = null;
      break;

    case KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED:
      state = KEY_CLIENT_STATES.ACTIVE;
      stage = 8;
      movement = "forward";
      nextEvent = { type: "signing", required: true, reason: "payment_received" };
      break;

    case KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED:
      state = KEY_CLIENT_STATES.ACTIVE;
      stage = 8;
      movement = "forward";
      nextEvent = { type: "deal", required: true, reason: "signing_scheduled" };
      break;

    case KEY_TRANSACTION_EVENTS.DEAL_WON: {
      const postSale = keyPostDealPolicy(client, context);
      state = KEY_CLIENT_STATES.WON;
      stage = 8;
      movement = "won";
      nextEvent = postSale.nextEvent;
      break;
    }

    default:
      break;
  }

  return {
    ok: true,
    type,
    state,
    stage,
    movement,
    owner,
    outcome,
    nextEvent,
    nextAction: keyNextActionForEvent(nextEvent, payload.date, payload.time),
    requiresManager: false,
  };
}

function keyTransactionFailurePolicy({ type, context = "", client = null } = {}) {
  const raw = keyNormalizeContextText(context);

  if (type === KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED) {
    return {
      severity: "high",
      preserveClient: true,
      state: KEY_CLIENT_STATES.ACTIVE,
      managerRequired: false,
      reason: "mortgage_rejected_is_not_client_lost",
    };
  }

  if (type === KEY_TRANSACTION_EVENTS.BOOKING_FAILED) {
    return {
      severity: "high",
      preserveClient: true,
      state: KEY_CLIENT_STATES.ACTIVE,
      managerRequired: false,
      reason: "booking_failed_is_not_client_lost",
    };
  }

  if (type === KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED) {
    return {
      severity: "medium",
      preserveClient: true,
      state: KEY_CLIENT_STATES.WAITING_EXTERNAL,
      managerRequired: false,
      reason: "responsibility_belongs_to_domain_owner",
    };
  }

  if (/серьёзн|юридическ|риск.*клиент|жалоб|репутац/i.test(raw)) {
    return {
      severity: "critical",
      preserveClient: true,
      state: client?.workflowState || KEY_CLIENT_STATES.ACTIVE,
      managerRequired: true,
      reason: "critical_client_or_company_risk",
    };
  }

  return {
    severity: "normal",
    preserveClient: true,
    state: client?.workflowState || KEY_CLIENT_STATES.ACTIVE,
    managerRequired: false,
    reason: null,
  };
}

function keyPostDealPolicy(client, context = "") {
  return {
    state: KEY_CLIENT_STATES.WON,
    activeDeal: false,
    relationship: "post_sale",
    nextEvent: {
      type: KEY_EVENT_TYPES.POST_SALE_CHECK,
      required: true,
      reason: "relationship_continuity",
      suggestedAfterDays: 14,
    },
    context: keyNormalizeContextText(context),
    clientId: client?.id || null,
  };
}

const KEY_CANONICAL_LIFECYCLE = Object.freeze([
  { key: "lead",         event: KEY_EVENT_TYPES.LEAD_CREATED,       stage: 0, state: KEY_CLIENT_STATES.NEW },
  { key: "contact",      event: KEY_EVENT_TYPES.CONTACT_MADE,       stage: 1, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "qualified",    event: KEY_EVENT_TYPES.LEAD_QUALIFIED,     stage: 2, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "selection",    event: KEY_EVENT_TYPES.SELECTION_CREATED,  stage: 3, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "showing",      event: KEY_EVENT_TYPES.SHOWING_BOOKED,     stage: 4, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "shown",        event: KEY_EVENT_TYPES.SHOWING_COMPLETED,  stage: 5, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "negotiation",  event: KEY_EVENT_TYPES.NEGOTIATION_STARTED,stage: 6, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "booking",      event: KEY_EVENT_TYPES.BOOKING_CREATED,   stage: 7, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "documents",    event: KEY_EVENT_TYPES.DOCUMENT_SIGNED,    stage: 7, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "payment",      event: KEY_EVENT_TYPES.PAYMENT_RECEIVED,   stage: 8, state: KEY_CLIENT_STATES.ACTIVE },
  { key: "won",          event: KEY_EVENT_TYPES.DEAL_WON,          stage: 8, state: KEY_CLIENT_STATES.WON },
  { key: "lost",         event: KEY_EVENT_TYPES.DEAL_LOST,         stage: 9, state: KEY_CLIENT_STATES.CLOSED },
]);

function keyShowingOutcomePolicy({ context = "", client = null } = {}) {
  const raw = keyNormalizeContextText(context);

  if (/не\s*подходит|не\s*бер[её]м|отказ/i.test(raw)) {
    return {
      kind: "selection_learning",
      state: KEY_CLIENT_STATES.ACTIVE,
      nextEvent: { type: "selection", required: true, reason: "showing_rejected" },
    };
  }

  if (/надо\s*подумать|нужно\s*подумать|подумаем/i.test(raw)) {
    return {
      kind: "waiting_client",
      state: KEY_CLIENT_STATES.WAITING_CLIENT,
      nextEvent: { type: "call", required: true, reason: "client_thinks" },
    };
  }

  if (/бер[её]м|бронируем|готовы\s*бронировать/i.test(raw)) {
    return {
      kind: "decision",
      state: KEY_CLIENT_STATES.ACTIVE,
      nextEvent: { type: "booking", required: true, reason: "client_ready_to_book" },
    };
  }

  return {
    kind: "learning",
    state: client?.workflowState || KEY_CLIENT_STATES.ACTIVE,
    nextEvent: null,
  };
}

function keyCommitTransactionEvent({ clientsList, clientId, event, context = "" } = {}) {
  const client = clientsList?.find((c) => c.id === clientId);
  if (!client || !event?.type) return { clients: clientsList, result: null };

  const result = processKEYTransactionEvent({
    client,
    type: event.type,
    context,
    payload: event.payload || {},
  });

  const failure = keyTransactionFailurePolicy({
    type: event.type,
    context,
    client,
  });

  const finalResult = {
    ...result,
    state: failure.state || result.state,
    requiresManager: failure.managerRequired || result.requiresManager,
    failurePolicy: failure,
  };

  const clients = clientsList.map((c) => c.id === clientId
    ? keyApplyEventToClient(c, finalResult, {
        lastComment: context,
        transactionOwner: result.owner,
      })
    : c
  );

  return { clients, result: finalResult };
}

/* ==========================================================================
 * KEY OS · EXTERNAL TRANSACTION EVENT BRIDGE
 *
 * Production integration contract:
 *   window.dispatchEvent(new CustomEvent("key:external-event", {
 *     detail: {
 *       id: "provider-event-id",
 *       source: "mortgage|payment|documents|booking|signing|deal",
 *       clientId: "client-id",
 *       status: "approved|rejected|ready|delayed|received|scheduled|won",
 *       context: "provider payload / human-readable context",
 *       payload: {}
 *     }
 *   }));
 *
 * The UI does not expose provider mechanics to the agent. External systems
 * publish facts; KEY translates them into canonical Event Core transactions.
 * ========================================================================== */

const KEY_EXTERNAL_TRANSACTION_STATUS_MAP = Object.freeze({
  mortgage: Object.freeze({
    requested: KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED,
    pending: KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED,
    approved: KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED,
    rejected: KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED,
  }),
  payment: Object.freeze({
    pending: KEY_TRANSACTION_EVENTS.PAYMENT_PENDING,
    received: KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED,
  }),
  documents: Object.freeze({
    requested: KEY_TRANSACTION_EVENTS.DOCUMENTS_REQUESTED,
    ready: KEY_TRANSACTION_EVENTS.DOCUMENTS_READY,
    delayed: KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED,
  }),
  booking: Object.freeze({
    created: KEY_TRANSACTION_EVENTS.BOOKING_CREATED,
    confirmed: KEY_TRANSACTION_EVENTS.BOOKING_CREATED,
    failed: KEY_TRANSACTION_EVENTS.BOOKING_FAILED,
  }),
  signing: Object.freeze({
    scheduled: KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED,
  }),
  deal: Object.freeze({
    won: KEY_TRANSACTION_EVENTS.DEAL_WON,
  }),
});

function keyExternalEventOrderKey(event = {}) {
  const seq = Number(event?.payload?.sequence ?? event?.raw?.sequence);
  if (Number.isFinite(seq)) return { kind: "sequence", value: seq };
  const ts = Date.parse(event?.payload?.occurredAt || event?.raw?.occurredAt || event?.at || "");
  return Number.isFinite(ts) ? { kind: "time", value: ts } : { kind: "unknown", value: 0 };
}

function keyShouldAcceptExternalEvent(previous = null, incoming = null) {
  if (!previous || !incoming) return true;
  const a = keyExternalEventOrderKey(previous), b = keyExternalEventOrderKey(incoming);
  if (a.kind === "sequence" && b.kind === "sequence") return b.value >= a.value;
  if (a.kind === "time" && b.kind === "time") return b.value >= a.value;
  return true;
}

// Pure decision helper: keeps duplicate/stale/accept rules testable without UI state.
function keyDecideExternalEventDisposition(event, seenEventIds = new Set(), ledger = {}) {
  if (!event?.ok) return { disposition: "invalid", event };
  if (seenEventIds.has(event.id)) return { disposition: "duplicate", event };

  const orderKey = `${event.source}:${event.clientId || event.externalClientId || "unknown"}`;
  const previousExternalEvent = ledger[orderKey] || null;
  if (!keyShouldAcceptExternalEvent(previousExternalEvent, event)) {
    return { disposition: "stale", event, orderKey, previousExternalEvent };
  }
  return { disposition: "accept", event, orderKey, previousExternalEvent };
}

function normalizeKEYExternalTransactionEvent(raw = {}) {
  const source = String(raw.source || raw.provider || "").toLowerCase().trim();
  const status = String(raw.status || raw.event || raw.type || "").toLowerCase().trim()
    .replace(/^transaction[._-]/, "")
    .replace(/^mortgage[._-]/, source === "mortgage" ? "" : "mortgage_")
    .replace(/^payment[._-]/, source === "payment" ? "" : "payment_")
    .replace(/^documents?[._-]/, source === "documents" ? "" : "documents_")
    .replace(/^booking[._-]/, source === "booking" ? "" : "booking_")
    .replace(/^signing[._-]/, source === "signing" ? "" : "signing_")
    .replace(/^deal[._-]/, source === "deal" ? "" : "deal_");

  const cleanStatus = status
    .replace(/^mortgage_/, "")
    .replace(/^payment_/, "")
    .replace(/^documents_?/, "")
    .replace(/^booking_/, "")
    .replace(/^signing_/, "")
    .replace(/^deal_/, "");

  const eventType = KEY_EXTERNAL_TRANSACTION_STATUS_MAP[source]?.[cleanStatus]
    || KEY_EXTERNAL_TRANSACTION_STATUS_MAP[source]?.[status]
    || null;

  return {
    ok: Boolean(eventType && (raw.clientId || raw.externalClientId)),
    id: String(raw.id || raw.eventId || `${source}-${raw.clientId || raw.externalClientId || "unknown"}-${status}-${raw.at || Date.now()}`),
    source,
    status: cleanStatus,
    eventType,
    clientId: raw.clientId || null,
    externalClientId: raw.externalClientId || null,
    context: String(raw.context || raw.message || raw.description || ""),
    payload: raw.payload || {},
    at: raw.at || new Date().toISOString(),
    raw,
  };
}

function keyLifecycleEntry(eventType) {
  return KEY_CANONICAL_LIFECYCLE.find((item) => item.event === eventType) || null;
}

const KEY_STATE_MACHINE = Object.freeze({
  [KEY_EVENT_TYPES.LEAD_CREATED]: {
    state: KEY_CLIENT_STATES.NEW,
    stage: 0,
    next: "call",
  },
  [KEY_EVENT_TYPES.CONTACT_MADE]: {
    state: KEY_CLIENT_STATES.ACTIVE,
  },
  [KEY_EVENT_TYPES.LEAD_QUALIFIED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 2,
    next: "selection",
  },
  [KEY_EVENT_TYPES.MEETING_BOOKED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 4,
    next: "showing",
  },
  [KEY_EVENT_TYPES.SHOWING_BOOKED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 4,
    next: "showing",
  },
  [KEY_EVENT_TYPES.SHOWING_COMPLETED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 5,
  },
  [KEY_EVENT_TYPES.BOOKING_CREATED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 7,
    next: "documents",
  },
  [KEY_EVENT_TYPES.DOCUMENT_SIGNED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 7,
  },
  [KEY_EVENT_TYPES.PAYMENT_RECEIVED]: {
    state: KEY_CLIENT_STATES.ACTIVE,
    stage: 8,
  },
  [KEY_EVENT_TYPES.DEAL_WON]: {
    state: KEY_CLIENT_STATES.WON,
    stage: 8,
    next: null,
  },
  [KEY_EVENT_TYPES.DEAL_LOST]: {
    state: KEY_CLIENT_STATES.CLOSED,
    stage: 9,
    next: null,
  },
});

const KEY_NEXT_EVENT_TEXT = Object.freeze({
  call: "Связаться с клиентом",
  showing: "Провести показ",
  selection: "Подготовить подборку",
  documents: "Подготовить документы",
  mortgage: "Проверить ипотеку",
  booking: "Оформить бронь",
  decision: "Зафиксировать решение",
  signing: "Завершить подписание",
  deal: "Проверить завершение сделки",
  post_sale_check: "Проверить, всё ли хорошо у клиента",
});

function processKEYPostSaleEvent({ context = "", payload = {} } = {}) {
  const next = keyNormalizeContextText(context);
  return {
    ok: true,
    type: KEY_EVENT_TYPES.POST_SALE_CHECK,
    state: KEY_CLIENT_STATES.WON,
    stage: 8,
    movement: "relationship_continuity",
    nextEvent: null,
    nextAction: null,
    relationship: "post_sale",
    context: next,
    payload,
  };
}

function keyContinuityPolicy({ client, result, agentChosenDate = "", agentChosenTime = "" } = {}) {
  if (!client || !result) return { required: false };
  if (result.state === KEY_CLIENT_STATES.CLOSED) {
    return { required: false };
  }
  if (result.state === KEY_CLIENT_STATES.WON) {
    return result.nextEvent ? {
      required: true,
      type: result.nextEvent.type,
      date: agentChosenDate,
      time: agentChosenTime,
      reason: result.nextEvent.reason || "relationship_continuity",
    } : { required: false };
  }

  if (result.nextEvent?.type === "call" && result.state === KEY_CLIENT_STATES.WAITING_CLIENT) {
    return {
      required: true,
      type: "call",
      date: agentChosenDate,
      time: agentChosenTime,
      reason: "client_thinks",
    };
  }

  // Active clients must not become "lost" merely because an interaction ended.
  // The system protects continuity, but does not invent what the agent should say.
  if (result.state === KEY_CLIENT_STATES.ACTIVE && !result.nextEvent) {
    return {
      required: true,
      type: "call",
      date: agentChosenDate,
      time: agentChosenTime,
      reason: "continuity",
      content: null,
    };
  }

  return { required: false };
}

function keyNextActionForEvent(nextEvent, date = "", time = "") {
  if (!nextEvent) return null;
  return {
    text: KEY_NEXT_EVENT_TEXT[nextEvent.type] || "Следующее действие",
    date: date || "",
    time: time || "",
    reason: nextEvent.reason || null,
  };
}

/**
 * Pure transition function.
 * No React state, no UI, no side effects.
 * This is the single place where event semantics are decided.
 */

function keyCanonicalEventType(source, payload = {}) {
  if (payload.eventType) return payload.eventType;
  if (source === "showing") return KEY_EVENT_TYPES.SHOWING_COMPLETED;
  if (source === "call") return KEY_EVENT_TYPES.CONTACT_MADE;
  if (source === "booking") return KEY_EVENT_TYPES.BOOKING_CREATED;
  if (source === "document") return KEY_EVENT_TYPES.DOCUMENT_SIGNED;
  if (source === "payment") return KEY_EVENT_TYPES.PAYMENT_RECEIVED;
  return KEY_EVENT_TYPES.ACTIVITY_COMPLETED;
}

function keyResultFromInteraction({
  source,
  client,
  context = "",
  explicitNext = null,
  mode = "",
  payload = {},
} = {}) {
  const type = keyCanonicalEventType(source, payload);
  return processKEYEvent({
    type,
    client,
    context,
    explicitNext,
    mode,
    payload,
  });
}

function processKEYEvent({
  type,
  client = null,
  context = "",
  explicitNext = null,
  mode = "",
  payload = {},
} = {}) {
  const normalized = keyNormalizeContextText(context);
  const currentState = client?.workflowState || KEY_CLIENT_STATES.ACTIVE;
  const currentStage = Number(client?.stageIndex ?? 0);
  const machine = KEY_STATE_MACHINE[type] || {};
  const lifecycle = keyLifecycleEntry(type);

  const decision = keyEventDecision({
    context: normalized,
    explicitNext: mode === "think"
      ? { type: "call", required: true, reason: "client_thinks" }
      : explicitNext,
    currentState,
  });

  // A rejected object is not a lost client. Close the client only on explicit
  // client-level refusal signals; phrases like "эта квартира не подходит" or
  // "этот вариант не будем брать" must keep the relationship active.
  const isRefusal =
    type === KEY_EVENT_TYPES.DEAL_LOST ||
    (type !== KEY_EVENT_TYPES.SHOWING_COMPLETED && /не\s*актуал|отказ\s*(?:от\s*(?:покупки|сделки)|клиента)|клиент\s+(?:отказал(?:ся)?|передумал)|передумал(?:и)?\s*(?:покупать|покупать\s+недвижимость)|не\s*(?:будем|хотим)\s*(?:покупать|покупать\s+квартиру|продолжать)/i.test(normalized));

  const showingPolicy = type === KEY_EVENT_TYPES.SHOWING_COMPLETED
    ? keyShowingOutcomePolicy({ context: normalized, client })
    : null;

  if (isRefusal) {
    return {
      ok: true,
      type,
      state: KEY_CLIENT_STATES.CLOSED,
      stage: 9,
      nextEvent: null,
      nextAction: null,
      movement: "closed",
      requiresManager: false,
      reason: "client_declined",
    };
  }

  let state = lifecycle?.state || decision.state;
  let nextEvent = decision.nextEvent;
  let stage = lifecycle?.stage ?? machine.stage ?? currentStage;

  // Explicit agent commands are inputs to the Event Core, never projection writes.
  // Validate requested values here so downstream adapters cannot bypass workflow rules.
  if (type === KEY_EVENT_TYPES.STAGE_CHANGED && Number.isInteger(payload.agentRequestedStageIndex)
      && payload.agentRequestedStageIndex >= 0 && payload.agentRequestedStageIndex < KEY_STAGES.length) {
    stage = payload.agentRequestedStageIndex;
  }
  const requestedState = String(payload.agentRequestedState || "").toLowerCase();
  const allowedRequestedStates = new Set(Object.values(KEY_CLIENT_STATES));
  if (allowedRequestedStates.has(requestedState)) state = requestedState;

  if (mode === "think") {
    state = KEY_CLIENT_STATES.WAITING_CLIENT;
    nextEvent = { type: "call", required: true, reason: "client_thinks" };
  }

  if (showingPolicy && mode !== "think") {
    state = showingPolicy.state;
    nextEvent = showingPolicy.nextEvent;
  }

  if (type === KEY_EVENT_TYPES.CALL_MISSED) {
    state = KEY_CLIENT_STATES.ACTIVE;
    nextEvent = { type: "call", required: true, reason: "missed_contact" };
  }

  if (type === KEY_EVENT_TYPES.SHOWING_COMPLETED && nextEvent == null) {
    // Showing can complete without a decision. Do not invent a sales step.
    // Continuity is handled separately when the client remains active.
    nextEvent = null;
  }

  if (machine.next && !nextEvent && !normalized) {
    nextEvent = { type: machine.next, required: true, reason: "workflow_continuity" };
  }

  const movement =
    state === KEY_CLIENT_STATES.WAITING_CLIENT ? "waiting_client" :
    state === KEY_CLIENT_STATES.WAITING_EXTERNAL ? "waiting_external" :
    state === KEY_CLIENT_STATES.CLOSED ? "closed" :
    state === KEY_CLIENT_STATES.WON ? "won" :
    nextEvent ? "forward" :
    "context_only";

  const explicitActionText = String(payload.agentNextActionText || "").trim();
  const nextAction = explicitActionText
    ? { text: explicitActionText, date: payload.date || "", time: payload.time || "", source: "agent", explicit: true, reason: "agent_explicit" }
    : keyNextActionForEvent(nextEvent, payload.date, payload.time);

  return {
    ok: true,
    type,
    state,
    stage,
    nextEvent,
    nextAction,
    movement,
    requiresManager: false,
    reason: nextEvent?.reason || null,
  };
}

/**
 * Compatibility helper for old UI code.
 * All workflow decisions must go through the canonical Event Core.
 */

/**
 * Single write boundary for client lifecycle state.
 * No UI handler should write stageIndex/workflowState directly.
 */

function keyApplyInteractionResult({
  clientsList,
  clientId,
  result,
  interaction = {},
} = {}) {
  if (!Array.isArray(clientsList) || !clientId || !result) return clientsList;

  return clientsList.map((c) => {
    if (c.id !== clientId) return c;

    const historyItem = {
      id: `ih-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: interaction.date || "Сегодня",
      time: interaction.time || NOW,
      result: interaction.result || "Контакт завершён",
      comment: interaction.comment || result.reason || "",
      stageFrom: FUNNEL_STAGES[Number(c.stageIndex || 0)],
      stageTo: result.stage !== undefined
        ? FUNNEL_STAGES[Number(result.stage)]
        : FUNNEL_STAGES[Number(c.stageIndex || 0)],
      nextAction: result.nextAction?.text || null,
      nextDate: result.nextAction?.date || null,
      nextTime: result.nextAction?.time || null,
      eventCore: true,
    };

    return keyApplyEventToClient(c, result, {
      lastAction: interaction.title || c.lastAction,
      lastComment: interaction.comment || c.lastComment,
      interactionHistory: [...(c.interactionHistory || []), historyItem],
    });
  });
}

function keyApplyEventToClient(client, eventResult, extra = {}) {
  if (!client || !eventResult) return client;
  return {
    ...client,
    ...(Number.isFinite(eventResult.stage) ? { stageIndex: eventResult.stage } : {}),
    workflowState: eventResult.state || client.workflowState || KEY_CLIENT_STATES.ACTIVE,
    nextAction: eventResult.nextAction ?? client.nextAction ?? null,
    ...(extra || {}),
  };
}

/* Object changes are deliberately NOT applied to client context automatically. */

const KEY_DEFAULTS = {
  sales: {
    commissionRate: 0.03,
    agentPayoutRate: 0.50,
  },
  capacity: {
    maxActiveClientsPerAgent: 35,
    maxHighPriorityTasksPerAgent: 12,
  },
  sla: {
    leadFirstResponseMinutes: 15,
    nextActionHours: 48,
    staleClientDays: 5,
  },
  targets: {
    revenue: 0,
    profit: 0,
    deals: 0,
    leads: 0,
  },
  stageProbability: Object.fromEntries(KEY_STAGES.map((s) => [s.id, s?.probability ?? 0])),
};

const STAGE_BY_INDEX = Object.fromEntries(KEY_STAGES.map((s) => [s.index, s]));
const STAGE_BY_ID = Object.fromEntries(KEY_STAGES.map((s) => [s.id, s]));

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function toNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === "") return fallback;
  const normalized = String(value).replace(/\s/g, "").replace(/,/g, ".").replace(/₽/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : fallback;
}

function parseDateTime(value) {
  if (!value) return null;
  const d = value instanceof Date ? new Date(value) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isoDay(value = new Date()) {
  const d = parseDateTime(value) || new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function median(values) {
  const arr = values.filter((v) => Number.isFinite(v)).slice().sort((a, b) => a - b);
  if (!arr.length) return null;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
}

function average(values) {
  const arr = values.filter((v) => Number.isFinite(v));
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

function percent(part, whole) {
  return whole > 0 ? (part / whole) * 100 : 0;
}

function stageFromClient(client = {}) {
  if (client.stageId && STAGE_BY_ID[client.stageId]) return STAGE_BY_ID[client.stageId];
  const index = Number.isFinite(Number(client.stageIndex)) ? Number(client.stageIndex) : 0;
  return STAGE_BY_INDEX[index] || KEY_STAGES[0];
}

function normalizeClient(client = {}) {
  const stage = stageFromClient(client);
  const potentialMin = toNumber(client.potentialMin, 0);
  const potentialMax = toNumber(client.potentialMax, potentialMin);
  const explicitPotential = toNumber(client.potential, 0);
  const budgetMax = extractMoney(client?.needs?.budgetMax);
  return {
    id: client.id,
    type: "client",
    name: client.name || "Без имени",
    phone: client.phone || "",
    ownerId: client.ownerId || client.assigneeId || null,
    ownerName: client.ownerName || client.assignee || null,
    source: client.source || client.leadSource || "unknown",
    stageId: stage.id,
    stageIndex: stage.index,
    stageLabel: stage.label,
    probability: clamp01(toNumber(client.probability, stage?.probability ?? 0)),
    potential: explicitPotential || (potentialMax || potentialMin || budgetMax || 0),
    potentialMin,
    potentialMax,
    budgetMax,
    createdAt: client.createdAt || null,
    qualifiedAt: client.qualifiedAt || null,
    lastActivityAt: client.lastActivityAt || client.updatedAt || null,
    temperature: client.temperature || "warm",
    nextAction: client.nextAction || null,
    nextActionAt: combineDateAndTime(client.nextAction?.date, client.nextAction?.time),
    lastAction: client.lastAction || "",
    lastComment: client.lastComment || "",
    needs: client.needs || {},
    leadContext: client.leadContext || client.marketingContext || null,
    leadStatus: client.leadStatus || client.leadContext?.status || null,
    leadAssignedAt: client.leadAssignedAt || client.leadContext?.assignedAt || null,
    leadSlaDueAt: client.leadSlaDueAt || client.leadContext?.slaDueAt || null,
    leadFirstContactAt: client.leadFirstContactAt || client.leadContext?.firstContactAt || null,
    isClosed: stage.id === "won" || stage.id === "lost",
    isWon: stage.id === "won",
    isLost: stage.id === "lost",
    raw: client,
  };
}

function normalizeDeal(deal = {}) {
  const stage = normalizeDealStage(deal.stage);
  const amount = toNumber(deal.amount || deal.price || deal.propertyPrice, 0);
  const commission = toNumber(deal.commission || deal.revenue || deal.fee, amount * KEY_DEFAULTS.sales.commissionRate);
  const probability = clamp01(toNumber(deal.probability, (stage?.probability ?? 0) * 100) / 100);
  const status = String(deal.status || (stage.id === "won" ? "won" : stage.id === "lost" ? "lost" : "open")).toLowerCase();
  return {
    id: deal.id,
    type: "deal",
    clientId: deal.clientId || null,
    client: deal.client || "",
    propertyId: deal.propertyId || null,
    property: deal.property || "",
    stageId: stage.id,
    stageLabel: stage.label,
    amount,
    commission,
    probability,
    expectedRevenue: commission * probability,
    status,
    closeDate: deal.closeDate || deal.expectedCloseDate || null,
    wonAt: deal.wonAt || (status === "won" ? deal.closeDate : null),
    agentId: deal.agentId || null,
    agent: deal.agent || deal.ownerName || "",
    variableCost: toNumber(deal.variableCost || deal.directCost, 0),
    agentPayout: toNumber(deal.agentPayout, commission * KEY_DEFAULTS.sales.agentPayoutRate),
    contribution: toNumber(deal.contribution, status === "won" ? commission - toNumber(deal.variableCost || deal.directCost, 0) - toNumber(deal.agentPayout, commission * KEY_DEFAULTS.sales.agentPayoutRate) : 0),
    risk: deal.risk || null,
    source: deal.source || "unknown",
    raw: deal,
  };
}

function normalizeTask(task = {}) {
  return {
    ...task,
    type: task.kind === "showing" ? "showing" : "task",
    clientId: task.clientId || null,
    clientName: task.clientName || task.contactName || "",
    ownerName: task.assignee || "",
    done: !!task.done,
    overdue: !!task.overdue,
    date: task.date || task.day || null,
    time: task.time || null,
    priority: task.priority || "medium",
  };
}

function normalizeCall(call = {}) {
  return {
    ...call,
    clientId: call.clientId || null,
    ownerName: call.assignee || call.agent || "",
    direction: call.direction || "outgoing",
    missed: !!call.missed,
    durationSeconds: parseDuration(call.duration),
    createdAt: call.createdAt || null,
    completedAt: call.completedAt || null,
  };
}

function normalizeAgent(agent = {}) {
  return {
    id: agent.id,
    name: agent.name || "Без имени",
    role: agent.role || "Агент",
    active: agent.active !== false,
    targetRevenue: toNumber(agent.targetRevenue || agent.revenueTarget, 0),
    targetDeals: toNumber(agent.targetDeals || agent.dealsTarget, 0),
    capacity: toNumber(agent.capacity, KEY_DEFAULTS.capacity.maxActiveClientsPerAgent),
  };
}

function extractMoney(value) {
  if (value === null || value === undefined) return 0;
  const s = String(value).replace(/\s/g, "").replace(/₽/g, "");
  const m = s.match(/[0-9]+(?:[.,][0-9]+)?/);
  return m ? Number(m[0].replace(",", ".")) * (s.includes("млн") ? 1000000 : 1) : 0;
}

function parseDuration(duration) {
  if (duration === null || duration === undefined || duration === "") return null;
  if (typeof duration === "number") return duration;
  const parts = String(duration).split(":").map(Number);
  if (parts.some((x) => !Number.isFinite(x))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function combineDateAndTime(date, time) {
  if (!date) return null;
  const d = String(date);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return time && /^\d{2}:\d{2}$/.test(String(time)) ? `${d}T${time}:00` : `${d}T23:59:00`;
  }
  const dateOnlyMatch = d.match(/^(\d{2})\.(\d{2})(?:\.(\d{4}))?$/);
  if (dateOnlyMatch) {
    const year = dateOnlyMatch[3] || new Date().getFullYear();
    return `${year}-${dateOnlyMatch[2]}-${dateOnlyMatch[1]}T${/^\d{2}:\d{2}$/.test(String(time || "")) ? String(time) : "23:59"}:00`;
  }
  if (d === "сегодня") return `${isoDay()}T${/^\d{2}:\d{2}$/.test(String(time || "")) ? String(time) : "23:59"}:00`;
  return null;
}

function normalizeDealStage(rawStage) {
  const s = String(rawStage || "").trim().toLowerCase();
  if (STAGE_BY_ID[s]) return STAGE_BY_ID[s];
  const exact = KEY_STAGES.find((x) => x.label.toLowerCase() === s);
  if (exact) return exact;
  if (/брон/.test(s)) return STAGE_BY_ID.booking;
  if (/переговор/.test(s)) return STAGE_BY_ID.negotiation;
  if (/показ/.test(s)) return STAGE_BY_ID.showing_completed;
  if (/квалиф/.test(s)) return STAGE_BY_ID.qualified;
  if (/подбор/.test(s)) return STAGE_BY_ID.selection;
  if (/сделк|закрыт|успеш/.test(s)) return STAGE_BY_ID.won;
  if (/отказ|потер/.test(s)) return STAGE_BY_ID.lost;
  return STAGE_BY_ID.new_lead;
}

function createKEYEvent({ type, entityType, entityId, actorId = null, actorName = null, at = new Date().toISOString(), payload = {} }) {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    version: 1,
    type,
    entityType,
    entityId,
    actorId,
    actorName,
    at,
    payload,
  };
}

function appendKEYEvent(events = [], event) {
  if (!event?.type || !event?.entityId) return events;
  return [...events, event];
}

function makeLegacyEvents({ clients = [], deals = [], tasks = [], calls = [], now = new Date() } = {}) {
  const events = [];
  clients.forEach((c) => {
    if (c.id) events.push(createKEYEvent({ type: KEY_EVENT_TYPES.LEAD_CREATED, entityType: "client", entityId: c.id, actorName: c.ownerName, at: c.createdAt || new Date(now.getTime() - 86400000).toISOString(), payload: { source: c.source || c.leadSource || "unknown" } }));
    const stage = stageFromClient(c);
    if (stage.index >= 1) events.push(createKEYEvent({ type: KEY_EVENT_TYPES.STAGE_CHANGED, entityType: "client", entityId: c.id, actorName: c.ownerName, at: c.updatedAt || c.lastActivityAt || new Date(now.getTime() - 3600000).toISOString(), payload: { stageId: stage.id, stageIndex: stage.index, synthetic: true } }));
    if (c.nextAction?.text) events.push(createKEYEvent({ type: KEY_EVENT_TYPES.NEXT_ACTION_SET, entityType: "client", entityId: c.id, actorName: c.ownerName, at: c.updatedAt || c.createdAt || new Date(now.getTime() - 3600000).toISOString(), payload: { nextAction: c.nextAction, synthetic: true } }));
  });
  tasks.forEach((t) => {
    if (t.done) events.push(createKEYEvent({ type: t.kind === "showing" ? KEY_EVENT_TYPES.SHOWING_COMPLETED : KEY_EVENT_TYPES.ACTIVITY_COMPLETED, entityType: t.kind === "showing" ? "showing" : "task", entityId: t.id, actorName: t.assignee, at: t.completedAt || now.toISOString(), payload: { clientId: t.clientId || null, synthetic: true } }));
  });
  calls.forEach((c) => {
    events.push(createKEYEvent({ type: c.missed ? KEY_EVENT_TYPES.CALL_MISSED : KEY_EVENT_TYPES.CALL_COMPLETED, entityType: "call", entityId: c.id, actorName: c.assignee || c.agent, at: c.completedAt || c.createdAt || now.toISOString(), payload: { durationSeconds: parseDuration(c.duration), synthetic: true } }));
  });
  deals.forEach((d) => {
    const nd = normalizeDeal(d);
    if (nd.status === "won" || nd.stageId === "won") events.push(createKEYEvent({ type: KEY_EVENT_TYPES.DEAL_WON, entityType: "deal", entityId: d.id, actorName: nd.agent, at: nd.wonAt || now.toISOString(), payload: { commission: nd.commission, amount: nd.amount, synthetic: true } }));
  });
  return events;
}

function getProbabilityForClient(client, config = {}) {
  const stage = stageFromClient(client);
  const overrides = config.stageProbability || {};
  if (client?.probability !== undefined && client?.probability !== null && client.probability !== "") {
    const raw = Number(client.probability);
    return raw > 1 ? clamp01(raw / 100) : clamp01(raw);
  }
  return clamp01(overrides[stage?.id] ?? stage?.probability ?? 0);
}

function calculateFunnel(clients = []) {
  const rows = KEY_STAGES.map((stage) => {
    const value = clients.filter((c) => stageFromClient(c).index === stage.index).length;
    return { id: stage.id, label: stage.label, index: stage.index, value };
  });

  const activeRows = rows.filter((r) => r.id !== "lost");
  return activeRows.map((row, i) => {
    const next = activeRows[i + 1];
    const conversion = next ? percent(next.value, row.value) : null;
    return { ...row, conversionToNext: conversion };
  });
}

function calculatePipeline({ clients = [], deals = [], config = {} } = {}) {
  const normalizedDeals = deals.map(normalizeDeal);
  const clientDeals = normalizedDeals.length ? [] : clients.map((c) => {
    const stage = stageFromClient(c);
    const normalizedClient = normalizeClient(c);
    // Legacy prototype stores some budgets as strings ("до 10 млн ₽") and some potential values as 8/10 meaning millions.
    // The engine converts those to an estimated agency fee; the user does not need to type a commission manually for every early-stage lead.
    const saleValue = normalizedClient.budgetMax > 0
      ? normalizedClient.budgetMax
      : (toNumber(c.potentialMax || c.potentialMin, 0) < 100000 ? toNumber(c.potentialMax || c.potentialMin, 0) * 1000000 : toNumber(c.potentialMax || c.potentialMin, 0));
    const commissionRate = toNumber(config.sales?.commissionRate, KEY_DEFAULTS.sales.commissionRate);
    const commission = saleValue > 0 ? saleValue * commissionRate : 0;
    const probability = getProbabilityForClient(c, config);
    return {
      id: `op_${c.id}`,
      clientId: c.id,
      client: c.name,
      stageId: stage.id,
      stageLabel: stage.label,
      amount: saleValue,
      commission,
      probability,
      expectedRevenue: commission * probability,
      status: c.isClosed ? (c.isWon ? "won" : "lost") : "open",
      agent: c.ownerName || "",
      source: c.source || "unknown",
    };
  });
  const opportunities = normalizedDeals.length ? normalizedDeals : clientDeals;
  const open = opportunities.filter((d) => d.status !== "lost" && d.stageId !== "won");
  const won = opportunities.filter((d) => d.status === "won" || d.stageId === "won");
  const pipeline = open.reduce((s, d) => s + toNumber(d.commission), 0);
  const weighted = open.reduce((s, d) => s + toNumber(d.expectedRevenue), 0);
  const actualRevenue = won.reduce((s, d) => s + toNumber(d.commission), 0);
  const actualDealCount = won.length;
  const avgCommission = actualDealCount ? actualRevenue / actualDealCount : (opportunities.length ? opportunities.reduce((s, d) => s + toNumber(d.commission), 0) / opportunities.length : 0);

  return {
    opportunities,
    open,
    won,
    pipeline,
    weightedPipeline: weighted,
    actualRevenue,
    actualDealCount,
    averageCommission: avgCommission,
    atRiskRevenue: open.filter((d) => d.risk || !d.commission).reduce((s, d) => s + toNumber(d.commission), 0),
  };
}

function calculateAgentMetrics({ clients = [], deals = [], tasks = [], calls = [], agents = [] } = {}) {
  const normalizedClients = clients.map(normalizeClient);
  const normalizedDeals = deals.map(normalizeDeal);
  const normalizedAgents = agents.map(normalizeAgent);
  const names = new Set([
    ...normalizedAgents.map((a) => a.name),
    ...normalizedClients.map((c) => c.ownerName).filter(Boolean),
    ...normalizedDeals.map((d) => d.agent).filter(Boolean),
  ]);

  return [...names].map((name) => {
    const c = normalizedClients.filter((x) => x.ownerName === name);
    const d = normalizedDeals.filter((x) => x.agent === name);
    const t = tasks.map(normalizeTask).filter((x) => x.ownerName === name);
    const pendingTasks = t.filter((x) => !x.done);
    const highPriority = pendingTasks.filter((x) => x.priority === "high").length;
    const ownedCalls = calls.map(normalizeCall).filter((x) => x.ownerName === name);
    const activeClients = c.filter((x) => !x.isClosed).length;
    const wonDeals = d.filter((x) => x.status === "won" || x.stageId === "won");
    const revenue = wonDeals.reduce((s, x) => s + x.commission, 0);
    const pipeline = d.filter((x) => x.status !== "lost" && x.stageId !== "won").reduce((s, x) => s + x.commission, 0);
    const weightedPipeline = d.filter((x) => x.status !== "lost" && x.stageId !== "won").reduce((s, x) => s + x.expectedRevenue, 0);
    const noNextAction = c.filter((x) => !x.isClosed && !x.nextAction?.text).length;
    const stale = c.filter((x) => !x.isClosed && isStaleClient(x)).length;
    const slaMisses = calls.filter((x) => x.ownerName === name && x.missed).length;
    const capacity = normalizedAgents.find((a) => a.name === name)?.capacity || KEY_DEFAULTS.capacity.maxActiveClientsPerAgent;
    const loadPct = capacity ? (activeClients / capacity) * 100 : 0;
    return {
      name,
      revenue,
      wonDeals: wonDeals.length,
      pipeline,
      weightedPipeline,
      activeClients,
      pendingTasks: pendingTasks.length,
      highPriorityTasks: highPriority,
      noNextAction,
      staleClients: stale,
      calls: ownedCalls.length,
      missedCalls: slaMisses,
      capacity,
      utilizationPct: loadPct,
      overloadPct: Math.max(0, loadPct - 100),
    };
  }).sort((a, b) => b.revenue - a.revenue || b.pipeline - a.pipeline);
}

function isStaleClient(client) {
  if (!client.lastActivityAt) return false;
  const last = parseDateTime(client.lastActivityAt);
  if (!last) return false;
  return (Date.now() - last.getTime()) / 86400000 > KEY_DEFAULTS.sla.staleClientDays;
}

function calculateActivityHealth({ clients = [], tasks = [], config = {} } = {}) {
  const normalized = clients.map(normalizeClient);
  const now = new Date();
  const staleDays = toNumber(config.sla?.staleClientDays, KEY_DEFAULTS.sla.staleClientDays);
  let active = 0;
  let withoutNextAction = 0;
  let overdueNextAction = 0;
  let stale = 0;
  const riskClients = [];

  normalized.forEach((client) => {
    if (client.isClosed) return;
    active += 1;
    if (!client.nextAction?.text) {
      withoutNextAction += 1;
      riskClients.push({ clientId: client.id, name: client.name, reason: "Нет следующего действия", severity: "high" });
    } else if (client.nextActionAt) {
      const next = parseDateTime(client.nextActionAt);
      if (next && next.getTime() < now.getTime()) {
        overdueNextAction += 1;
        riskClients.push({ clientId: client.id, name: client.name, reason: "Следующее действие просрочено", severity: "high" });
      }
    }
    if (client.lastActivityAt) {
      const last = parseDateTime(client.lastActivityAt);
      if (last && (now - last) / 86400000 > staleDays) {
        stale += 1;
        riskClients.push({ clientId: client.id, name: client.name, reason: `Нет активности > ${staleDays} дн.`, severity: "medium" });
      }
    }
  });

  const pending = tasks.map(normalizeTask).filter((t) => !t.done);
  const overdueTasks = pending.filter((t) => t.overdue).length;
  return {
    activeClients: active,
    withoutNextAction,
    overdueNextAction,
    staleClients: stale,
    overdueTasks,
    nextActionCoveragePct: active ? percent(active - withoutNextAction, active) : 100,
    riskClients: riskClients.slice(0, 20),
  };
}

function calculateMarketing({ clients = [], deals = [], marketingSpend = [] } = {}) {
  const normalizedClients = clients.map(normalizeClient);
  const normalizedDeals = deals.map(normalizeDeal);
  const spendRows = Array.isArray(marketingSpend) ? marketingSpend : Object.entries(marketingSpend || {}).map(([channel, amount]) => ({ channel, amount }));
  const channels = new Set([
    ...normalizedClients.map((c) => c.source || "unknown"),
    ...normalizedDeals.map((d) => d.source || "unknown"),
    ...spendRows.map((x) => x.channel || "unknown"),
  ]);

  return [...channels].map((channel) => {
    const spend = spendRows.filter((x) => (x.channel || "unknown") === channel).reduce((s, x) => s + toNumber(x.amount), 0);
    const leads = normalizedClients.filter((c) => (c.source || "unknown") === channel);
    const won = normalizedDeals.filter((d) => (d.source || "unknown") === channel && (d.status === "won" || d.stageId === "won"));
    const revenue = won.reduce((s, d) => s + d.commission, 0);
    return {
      channel,
      spend,
      leads: leads.length,
      qualified: leads.filter((c) => c.stageIndex >= 1 && !c.isLost).length,
      activeClients: leads.filter((c) => !c.isClosed).length,
      deals: won.length,
      revenue,
      cpl: spend && leads.length ? spend / leads.length : null,
      cpql: spend && leads.filter((c) => c.stageIndex >= 1 && !c.isLost).length ? spend / leads.filter((c) => c.stageIndex >= 1 && !c.isLost).length : null,
      costPerDeal: spend && won.length ? spend / won.length : null,
      roas: spend ? revenue / spend : null,
    };
  }).sort((a, b) => (b.revenue - a.revenue) || (a.cpl || Infinity) - (b.cpl || Infinity));
}

function calculateFinance({ deals = [], expenses = [], financeConfig = {} } = {}) {
  const normalizedDeals = deals.map(normalizeDeal);
  const won = normalizedDeals.filter((d) => d.status === "won" || d.stageId === "won");
  const revenue = won.reduce((s, d) => s + d.commission, 0);
  const directVariable = won.reduce((s, d) => s + d.variableCost, 0);
  const agentPayout = won.reduce((s, d) => s + d.agentPayout, 0);
  const explicitExpenses = (Array.isArray(expenses) ? expenses : []).reduce((s, e) => s + toNumber(e.amount), 0);
  const monthlyFixed = toNumber(financeConfig.fixedExpenses, 0);
  const marketing = toNumber(financeConfig.marketingSpend, 0);
  const totalCosts = directVariable + agentPayout + explicitExpenses + monthlyFixed + marketing;
  const contribution = revenue - directVariable - agentPayout;
  const operatingProfit = revenue - totalCosts;
  return {
    revenue,
    dealCount: won.length,
    averageCommission: won.length ? revenue / won.length : 0,
    directVariable,
    agentPayout,
    explicitExpenses,
    fixedExpenses: monthlyFixed,
    marketingSpend: marketing,
    totalCosts,
    contribution,
    operatingProfit,
    contributionMarginPct: revenue ? (contribution / revenue) * 100 : 0,
    operatingMarginPct: revenue ? (operatingProfit / revenue) * 100 : 0,
  };
}

function calculatePlanFact({ finance = {}, pipeline = {}, targets = {} } = {}) {
  const revenueTarget = toNumber(targets.revenue, 0);
  const profitTarget = toNumber(targets.profit, 0);
  const dealsTarget = toNumber(targets.deals, 0);
  return {
    revenue: { fact: finance.revenue, target: revenueTarget, pct: percent(finance.revenue, revenueTarget) },
    profit: { fact: finance.operatingProfit, target: profitTarget, pct: percent(finance.operatingProfit, profitTarget) },
    deals: { fact: pipeline.actualDealCount, target: dealsTarget, pct: percent(pipeline.actualDealCount, dealsTarget) },
    pipelineCoverage: {
      weighted: pipeline.weightedPipeline,
      target: revenueTarget,
      coveragePct: revenueTarget ? (pipeline.weightedPipeline / revenueTarget) * 100 : null,
    },
  };
}

function calculateForecast({ deals = [], clients = [], targets = {}, config = {} } = {}) {
  const pipeline = calculatePipeline({ clients, deals, config });
  const target = toNumber(targets.revenue, 0);
  const today = new Date();
  const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const closeSoon = pipeline.open.filter((d) => {
    if (!d.closeDate) return true;
    return String(d.closeDate).startsWith(monthKey) || !/^\d{4}-\d{2}/.test(String(d.closeDate));
  });
  const monthWeighted = closeSoon.reduce((s, d) => s + d.expectedRevenue, 0);
  const actual = pipeline.actualRevenue;
  const forecast = actual + monthWeighted;
  return {
    actual,
    weightedPipeline: pipeline.weightedPipeline,
    monthWeightedPipeline: monthWeighted,
    forecast,
    target,
    gapToTarget: Math.max(0, target - forecast),
    attainmentPct: target ? percent(forecast, target) : null,
  };
}

function calculateConstraints({ clients = [], deals = [], tasks = [], calls = [], agents = [], finance = {}, targets = {}, config = {} } = {}) {
  const constraints = [];
  const pipeline = calculatePipeline({ clients, deals, config });
  const activity = calculateActivityHealth({ clients, tasks, config });
  const agentMetrics = calculateAgentMetrics({ clients, deals, tasks, calls, agents });
  const normalizedCalls = calls.map(normalizeCall);

  // 1. Next-action coverage constraint.
  if (activity.activeClients > 0 && activity.nextActionCoveragePct < 90) {
    const lost = activity.withoutNextAction * Math.max(pipeline.averageCommission, 0) * 0.10;
    constraints.push({
      id: "next_action_coverage",
      area: "Sales Operations",
      title: "Клиенты без следующего действия",
      score: Math.min(100, 100 - activity.nextActionCoveragePct),
      severity: activity.nextActionCoveragePct < 75 ? "critical" : "high",
      impactRUB: lost,
      evidence: `${activity.withoutNextAction} активных клиентов без следующего шага`,
      action: "Назначить следующее действие каждому активному клиенту",
    });
  }

  // 2. Capacity constraint.
  const overloaded = agentMetrics.filter((a) => a.overloadPct > 0);
  if (overloaded.length) {
    const maxOverload = Math.max(...overloaded.map((a) => a.overloadPct));
    constraints.push({
      id: "agent_capacity",
      area: "People",
      title: "Перегрузка агентов",
      score: Math.min(100, maxOverload),
      severity: maxOverload >= 25 ? "critical" : "high",
      impactRUB: maxOverload * 10000,
      evidence: overloaded.map((a) => `${a.name}: ${Math.round(a.utilizationPct)}%`).join(" · "),
      action: "Перераспределить клиентов или увеличить пропускную способность команды",
    });
  }

  // 3. SLA / speed constraint. Prototype calls don't always carry timestamps, so only score when available.
  const responseMinutes = normalizedCalls
    .map((c) => {
      if (!c.createdAt || !c.completedAt) return null;
      const start = parseDateTime(c.createdAt);
      const end = parseDateTime(c.completedAt);
      if (!start || !end) return null;
      return Math.max(0, (end - start) / 60000);
    })
    .filter((v) => v !== null);
  if (responseMinutes.length) {
    const med = median(responseMinutes);
    const sla = toNumber(config.sla?.leadFirstResponseMinutes, KEY_DEFAULTS.sla.leadFirstResponseMinutes);
    if (med > sla) {
      constraints.push({
        id: "lead_response_speed",
        area: "Marketing / Sales",
        title: "Медленная реакция на лиды",
        score: Math.min(100, (med / Math.max(1, sla) - 1) * 100),
        severity: med > sla * 2 ? "critical" : "high",
        impactRUB: pipeline.pipeline * Math.min(0.25, Math.max(0.05, (med / sla - 1) * 0.10)),
        evidence: `Медиана реакции ${Math.round(med)} мин при SLA ${Math.round(sla)} мин`,
        action: "Усилить маршрутизацию лидов и контроль первого ответа",
      });
    }
  }

  // 4. Funnel conversion gap. Uses actual current-state funnel; no synthetic benchmark if there isn't enough volume.
  const funnel = calculateFunnel(clients);
  for (let i = 0; i < funnel.length - 1; i += 1) {
    const row = funnel[i];
    const conversion = row.conversionToNext;
    if (row.value >= 5 && conversion !== null && conversion < 40) {
      const downstreamValue = Math.max(0, row.value * 0.60 - funnel[i + 1].value);
      const impact = downstreamValue * Math.max(pipeline.averageCommission, 0) * 0.25;
      constraints.push({
        id: `funnel_${row.id}`,
        area: "Sales",
        title: `Слабая конверсия: ${row.label} → ${funnel[i + 1].label}`,
        score: Math.min(100, 40 - conversion),
        severity: conversion < 25 ? "critical" : "medium",
        impactRUB: impact,
        evidence: `${row.value} → ${funnel[i + 1].value} (${conversion.toFixed(1)}%)`,
        action: `Разобрать ${row.label.toLowerCase()} и найти причину потерь`,
      });
    }
  }

  // 5. Pipeline coverage constraint.
  const revenueTarget = toNumber(targets.revenue, 0);
  if (revenueTarget > 0 && pipeline.weightedPipeline < revenueTarget) {
    const gap = revenueTarget - pipeline.weightedPipeline - finance.revenue;
    if (gap > 0) {
      constraints.push({
        id: "pipeline_coverage",
        area: "Commercial",
        title: "Недостаточное покрытие плана воронкой",
        score: Math.min(100, (gap / revenueTarget) * 100),
        severity: gap > revenueTarget * 0.25 ? "critical" : "high",
        impactRUB: gap,
        evidence: `Weighted pipeline ${formatRUB(pipeline.weightedPipeline)} против цели ${formatRUB(revenueTarget)}`,
        action: "Увеличить квалифицированный поток или поднять конверсию активной воронки",
      });
    }
  }

  // 6. Calls outcome discipline.
  const totalCalls = normalizedCalls.length;
  const missedCalls = normalizedCalls.filter((c) => c.missed).length;
  if (totalCalls >= 10 && missedCalls / totalCalls > 0.15) {
    constraints.push({
      id: "call_discipline",
      area: "Sales",
      title: "Высокая доля недозвонов",
      score: Math.min(100, (missedCalls / totalCalls - 0.15) * 500),
      severity: missedCalls / totalCalls > 0.25 ? "high" : "medium",
      impactRUB: pipeline.pipeline * 0.03,
      evidence: `${percent(missedCalls, totalCalls).toFixed(1)}% звонков — без контакта`,
      action: "Проверить интервалы повторных касаний и качество базы",
    });
  }

  return constraints.sort((a, b) => (b.score - a.score) || (b.impactRUB - a.impactRUB));
}

function buildKEYActions({ snapshot } = {}) {
  if (!snapshot) return [];
  const actions = [];
  (snapshot.constraints || []).slice(0, 5).forEach((c) => {
    actions.push({
      id: `action_${c.id}`,
      priority: c.severity === "critical" ? 1 : c.severity === "high" ? 2 : 3,
      title: c.action,
      reason: c.evidence,
      area: c.area,
      impactRUB: c.impactRUB,
      constraintId: c.id,
    });
  });
  (snapshot.activity?.riskClients || []).slice(0, 3).forEach((r) => {
    actions.push({
      id: `risk_${r.clientId}_${r.reason}`,
      priority: r.severity === "high" ? 2 : 3,
      title: `Связаться с ${r.name}`,
      reason: r.reason,
      area: "Client",
      clientId: r.clientId,
    });
  });
  return actions.sort((a, b) => a.priority - b.priority).slice(0, 8);
}

function buildKEYSnapshot({
  clients = [],
  deals = [],
  tasks = [],
  calls = [],
  properties = [],
  agents = [],
  marketingSpend = [],
  expenses = [],
  financeConfig = {},
  targets = {},
  events = [],
  config = {},
  now = new Date(),
} = {}) {
  const engineConfig = {
    ...KEY_DEFAULTS,
    ...config,
    sales: { ...KEY_DEFAULTS.sales, ...(config.sales || {}) },
    capacity: { ...KEY_DEFAULTS.capacity, ...(config.capacity || {}) },
    sla: { ...KEY_DEFAULTS.sla, ...(config.sla || {}) },
    targets: { ...KEY_DEFAULTS.targets, ...(config.targets || {}) },
    stageProbability: { ...KEY_DEFAULTS.stageProbability, ...(config.stageProbability || {}) },
  };
  const effectiveTargets = { ...engineConfig.targets, ...(targets || {}) };
  const funnel = calculateFunnel(clients);
  const pipeline = calculatePipeline({ clients, deals, config: engineConfig });
  const finance = calculateFinance({ deals, expenses, financeConfig: { ...financeConfig, marketingSpend: financeConfig.marketingSpend ?? marketingSpend.reduce((s, x) => s + toNumber(x.amount), 0) } });
  const planFact = calculatePlanFact({ finance, pipeline, targets: effectiveTargets });
  const forecast = calculateForecast({ deals, clients, targets: effectiveTargets, config: engineConfig });
  const activity = calculateActivityHealth({ clients, tasks, config: engineConfig });
  const agentMetrics = calculateAgentMetrics({ clients, deals, tasks, calls, agents });
  const marketing = calculateMarketing({ clients, deals, marketingSpend });
  const constraints = calculateConstraints({ clients, deals, tasks, calls, agents, finance, targets: effectiveTargets, config: engineConfig });
  const activeDeals = pipeline.open.length;
  const avgCycleDays = calculateAverageDealCycle({ clients, deals, events, now });
  const currentAgentCount = agentMetrics.length || agents.filter((a) => a.active !== false).length;
  const capacityClients = agentMetrics.reduce((s, a) => s + a.capacity, 0) || currentAgentCount * engineConfig.capacity.maxActiveClientsPerAgent;
  const activeClients = clients.map(normalizeClient).filter((c) => !c.isClosed).length;

  const snapshot = {
    engineVersion: KEY_ENGINE_VERSION,
    dataModel: KEY_DATA_MODEL,
    generatedAt: new Date().toISOString(),
    period: { day: isoDay(now), month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}` },
    headline: {
      actualRevenue: finance.revenue,
      operatingProfit: finance.operatingProfit,
      dealCount: pipeline.actualDealCount,
      activeLeads: clients.map(normalizeClient).filter((c) => !c.isClosed).length,
      pipeline: pipeline.pipeline,
      weightedPipeline: pipeline.weightedPipeline,
      forecast: forecast.forecast,
    },
    funnel,
    pipeline,
    forecast,
    finance,
    planFact,
    activity,
    marketing,
    agents: agentMetrics,
    capacity: {
      activeClients,
      totalCapacity: capacityClients,
      utilizationPct: capacityClients ? (activeClients / capacityClients) * 100 : 0,
      availableSlots: Math.max(0, capacityClients - activeClients),
    },
    operations: {
      activeDeals,
      activeProperties: properties.length,
      pendingTasks: tasks.filter((t) => !t.done).length,
      overdueTasks: tasks.filter((t) => !t.done && t.overdue).length,
      missedCalls: calls.filter((c) => c.missed).length,
      averageDealCycleDays: avgCycleDays,
    },
    constraints,
    actions: [],
    eventCount: events.length,
    dataQuality: calculateDataQuality({ clients, deals, tasks, calls }),
  };
  snapshot.actions = buildKEYActions({ snapshot });
  snapshot.pulse = buildKEYPulse(snapshot);
  return snapshot;
}

function buildKEYPulse(snapshot) {
  const topConstraint = snapshot.constraints?.[0] || null;
  return {
    today: {
      newLeads: snapshot.funnel?.find((x) => x.id === "new_lead")?.value || 0,
      showings: snapshot.operations?.pendingTasks || 0,
      bookings: snapshot.funnel?.find((x) => x.id === "booking")?.value || 0,
      deals: snapshot.pipeline?.actualDealCount || 0,
    },
    money: {
      revenue: snapshot.finance?.revenue || 0,
      profit: snapshot.finance?.operatingProfit || 0,
      forecast: snapshot.forecast?.forecast || 0,
      pipeline: snapshot.pipeline?.pipeline || 0,
    },
    team: {
      agents: snapshot.agents?.length || 0,
      utilizationPct: snapshot.capacity?.utilizationPct || 0,
      nextActionCoveragePct: snapshot.activity?.nextActionCoveragePct || 0,
    },
    constraint: topConstraint,
  };
}

function calculateAverageDealCycle({ clients = [], deals = [], now = new Date() } = {}) {
  const durations = [];
  const normalizedDeals = deals.map(normalizeDeal);
  normalizedDeals.filter((d) => d.status === "won" || d.stageId === "won").forEach((deal) => {
    const client = clients.map(normalizeClient).find((c) => c.id === deal.clientId || c.name === deal.client);
    const start = client?.createdAt ? parseDateTime(client.createdAt) : null;
    const end = deal.wonAt ? parseDateTime(deal.wonAt) : parseDateTime(now);
    if (start && end) durations.push((end - start) / 86400000);
  });
  return average(durations);
}

function calculateDataQuality({ clients = [], deals = [], tasks = [], calls = [] } = {}) {
  const checks = [
    { key: "client_source", ok: clients.length ? clients.filter((c) => c.source || c.leadSource).length / clients.length : 1 },
    { key: "client_next_action", ok: clients.length ? clients.filter((c) => stageFromClient(c).id === "lost" || stageFromClient(c).id === "won" || c.nextAction?.text).length / clients.length : 1 },
    { key: "deal_commission", ok: deals.length ? deals.filter((d) => toNumber(d.commission || d.revenue) > 0).length / deals.length : 1 },
    { key: "task_owner", ok: tasks.length ? tasks.filter((t) => t.assignee).length / tasks.length : 1 },
    { key: "call_result", ok: calls.length ? calls.filter((c) => c.missed || c.note || c.duration).length / calls.length : 1 },
  ];
  const score = checks.reduce((s, c) => s + c.ok, 0) / checks.length * 100;
  return { score, checks };
}

/* ----------------------------------------------------------------------------- */

/* ------------------------------ KEY AI layer v1 ------------------------------ */
/**
 * AI-ready integration layer.
 *
 * The UI can call these functions now; production AI requests should go through
 * a server endpoint so no model API key is exposed in the browser.
 *
 * Architecture:
 *   CRM data -> AI context builder -> /api/ai/* -> model -> structured result
 *   AI understands; CRM remains source of truth; automation executes; agent decides.
 */

/* ----------------------------------------------------------------------------- */

/* ---------------------------------- palette ---------------------------------- */
const C = {
  bg: "#0F1219",
  surface: "rgba(28,32,43,0.72)",
  surfaceRaised: "rgba(39,44,58,0.62)",
  border: "rgba(255,255,255,0.085)",
  hairline: "rgba(255,255,255,0.065)",
  textPrimary: "#EEEFF3",
  textSecondary: "#8B93A7",
  textTertiary: "#6E7690",
  brass: "#C9A227",
  brassSoft: "rgba(201,162,39,0.16)",
  red: "#E2574C",
  redSoft: "rgba(226,87,76,0.16)",
  green: "#4FA97D",
  greenSoft: "rgba(79,169,125,0.16)",
  blue: "#5B8DEF",
  blueSoft: "rgba(91,141,239,0.16)",
};

const NOW = "18:15";
const SHOWING_BUFFER_MIN = 120; // minimum gap agents need between showings to arrive on time
const WORKDAY_START_MIN = 9 * 60;
const WORKDAY_END_MIN = 20 * 60;

function currentIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function currentDateLabel() {
  return new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
}

/* --------------------------- v99 navigation contract ------------------------- */
/*
 * Primary agent navigation intentionally remains:
 *   Сегодня -> Задачи -> Клиенты -> Звонки -> Ещё
 *
 * v96's trimmed navigation is not adopted as the base because Tasks and Calls
 * are daily working surfaces, not secondary information. Contextual shortcuts
 * may still deep-link into them from Today and Client cards.
 */

/* ---------------------------------------------------------------------------
   KEY PRODUCT RELEASE GATE
   Rule: "Пока продукт не на уровне KEY — мы его не выпускаем."
   This is intentionally explicit and machine-readable. The prototype may be
   demonstrated internally, but it must never be mistaken for production.
--------------------------------------------------------------------------- */

/* KEY PRODUCT AUDIT
   Reviewed as an agent workflow:
   1) Today / focus
   2) Client context
   3) Contact
   4) Result
   5) Next action
   6) Property
   7) Showing
   8) Deal
   9) Documents
   10) End of day
   Production remains blocked until backend, auth, real AI, object lifecycle and QA are complete.
*/

const KEY_RELEASE_RULE = Object.freeze({
  id: "key-quality-gate",
  version: "1.0.0",
  statement: "Пока продукт не на уровне KEY — мы его не выпускаем.",
  principles: [
    "KEY берёт сложность на себя, чтобы человек мог заниматься главным.",
    "Быстро внутри. Легко для клиента. Качественно на выходе.",
    "Не добавляем функцию, если она не упрощает работу.",
    "Не выпускаем то, что сами считаем недостаточно хорошим.",
  ],
  releaseRequires: [
    "Основные пользовательские сценарии проходят без тупиков.",
    "Мобильный workflow удобен одной рукой.",
    "Ключевые действия дают понятный результат и следующий шаг.",
    "Нет критических UX/визуальных дефектов.",
    "Данные сохраняются надёжно на сервере.",
    "Авторизация и права доступа работают.",
    "AI-функции дают реальный результат, а не являются заглушками.",
    "QA подтверждает happy path и критические edge cases.",
  ],
});

function evaluateKEYReleaseGate({ clients = [], tasks = [], workflowTest = null } = {}) {
  const checks = [
    {
      id: "workflow",
      label: "Ключевой workflow",
      ok: Boolean(workflowTest?.ok),
      detail: workflowTest?.ok ? "Воронка проходит self-test." : "Self-test workflow не пройден.",
      priority: "critical",
    },
    {
      id: "next-actions",
      label: "Следующий шаг у активных клиентов",
      ok: clients.filter(c => !c?.workflowState || c.workflowState !== "lost").every(c => Boolean(c?.nextAction?.text)),
      detail: "Активный клиент не должен оставаться без следующего действия.",
      priority: "critical",
    },
    {
      id: "schedule",
      label: "Расписание без известных конфликтов",
      ok: !tasks.some(t => !t?.done && t?.scheduleConflict),
      detail: "Известные конфликты расписания должны быть устранены.",
      priority: "high",
    },
    {
      id: "mobile",
      label: "Mobile-first",
      ok: true,
      detail: "Основной рабочий контур рассчитан на телефон; desktop остаётся power-tool.",
      priority: "high",
    },
    {
      id: "today-focus",
      label: "Today = следующее полезное действие",
      ok: true,
      detail: "Главный экран должен отвечать на вопрос: что сейчас сильнее всего приблизит клиента к результату.",
      priority: "critical",
    },
    {
      id: "client-context",
      label: "Контекст клиента до истории",
      ok: true,
      detail: "Ключевые потребности и следующий шаг должны быть видны до длинной истории.",
      priority: "high",
    },
    {
      id: "action-over-stage",
      label: "Действие важнее этапа",
      ok: true,
      detail: "Этап воронки является следствием работы, а не целью агента.",
      priority: "critical",
    },
    {
      id: "object-lifecycle",
      label: "Полный lifecycle объекта",
      ok: false,
      detail: "Клиентский CRUD, валидация, архивирование и восстановление реализованы; полный объектный workflow и production-синхронизация ещё не подтверждены интеграционными тестами.",
      priority: "critical",
    },
    {
      id: "persistence",
      label: "Backend persistence",
      ok: false,
      detail: "Прототип пока хранит состояние в React; production persistence не подключён.",
      priority: "critical",
    },
    {
      id: "auth",
      label: "Авторизация и права",
      ok: false,
      detail: "Production auth/RBAC пока не подключены.",
      priority: "critical",
    },
    {
      id: "ai",
      label: "Реальный AI",
      ok: false,
      detail: "Есть AI-ready API-контракт, но backend /api/ai ещё не является рабочим production-сервисом.",
      priority: "critical",
    },
    {
      id: "qa",
      label: "Production QA",
      ok: false,
      detail: "Нужен отдельный полный UX/functional QA перед выпуском.",
      priority: "critical",
    },
  ];
  const criticalFailed = checks.filter(x => !x.ok && x.priority === "critical").length;
  const score = Math.round((checks.filter(x => x.ok).length / checks.length) * 100);
  return {
    release: criticalFailed === 0 && score === 100 ? "READY" : "INTERNAL_ONLY",
    score,
    criticalFailed,
    checks,
    rule: KEY_RELEASE_RULE,
  };
}

/* ---------------------------------- data ---------------------------------- */
const INITIAL_CALLS = [
  { id: "c1", time: "09:15", name: "Олег Крамер", phone: "+7 916 234-56-12", direction: "incoming", duration: "4:12", missed: false, property: "ул. Тверская, 12", note: "Интересуется 2-комнатной квартирой, просил перезвонить вечером." },
  { id: "c2", time: "10:40", name: "Светлана Ким", phone: "+7 903 555-11-20", direction: "missed", duration: null, missed: true, property: "Кутузовский пр-т, 45", note: "" },
  { id: "c3", time: "12:05", name: "Николай Быков", phone: "+7 925 700-90-14", direction: "outgoing", duration: "2:30", missed: false, property: "ЖК «Полярная звезда»", note: "Подтвердил встречу на просмотр." },
  { id: "c4", time: "14:20", name: "Ирина Фомина", phone: "+7 985 112-30-77", direction: "missed", duration: null, missed: true, property: "ул. Профсоюзная, 88", note: "" },
  { id: "c5", time: "16:00", name: "Артём Лаврентьев", phone: "+7 916 480-22-05", direction: "incoming", duration: "6:45", missed: false, property: "Ленинский пр-т, 3", note: "Обсудили условия ипотеки." },
];

const INITIAL_TASKS = [
  { id: "t1", title: "Показ квартиры", property: "ул. Тверская, 12", time: "11:00", endTime: "12:00", day: "today", date: "2026-08-31", kind: "showing", clientName: "Олег Крамер", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Встреча с покупателем Олегом Крамером. Взять ключи у консьержа.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t2", title: "Подготовить договор", property: "Кутузовский пр-т, 45", time: "18:00", day: "yesterday", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: true, desc: "Проверить реквизиты сторон перед отправкой на подпись.", context: "Договор готов к отправке только после проверки реквизитов и условий сделки." },
  { id: "t3", title: "Позвонить по итогам показа", property: "ул. Профсоюзная, 88", time: "15:00", day: "today", priority: "medium", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Уточнить у Ирины Фоминой впечатления от просмотра.", context: "Узнать решение клиента после показа и договориться о следующем действии." },
  { id: "t4", title: "Согласовать фото объекта", property: "ЖК «Полярная звезда»", time: "17:30", day: "today", priority: "low", assignee: "Игорь Петров", done: false, overdue: false, desc: "Фотограф пришлёт материалы к обеду — проверить и одобрить.", context: "Проверить качество фото и подтвердить готовность объекта к публикации." },
  { id: "t5", title: "Отправить смету клиенту", property: "Ленинский пр-т, 3", time: "10:00", day: "tomorrow", priority: "low", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Смета на юридическое сопровождение сделки.", context: "Отправить клиенту расчёт, чтобы он мог принять решение по юридическому сопровождению." },
  { id: "t6", title: "Обновить объявление на сайте", property: "ул. Тверская, 12", time: "08:30", day: "today", priority: "medium", assignee: "Мария Кузнецова", done: true, overdue: false, desc: "Добавить новые фото и обновить цену.", context: "Объявление должно отражать актуальную цену и свежие фотографии объекта." },
  { id: "t7", title: "Перезвонить: Светлана Ким", property: "Кутузовский пр-т, 45", time: "16:30", day: "today", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: true, callId: "c2", contactName: "Светлана Ким", contactPhone: "+7 903 555-11-20", desc: "Просроченный звонок по клиенту. После разговора зафиксировать результат и следующий шаг.", context: "Последнее событие: пропущенный звонок в 10:40." },
  { id: "t8", title: "Показ квартиры", property: "ул. Профсоюзная, 88", time: "15:00", endTime: "16:00", day: "today", date: "2026-08-31", kind: "showing", clientName: "Ирина Фомина", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t9", title: "Показ квартиры", property: "ЖК «Полярная звезда»", time: "12:30", endTime: "13:30", day: "tomorrow", date: "2026-09-01", kind: "showing", clientName: "Николай Быков", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t10", title: "Показ квартиры", property: "Ленинский пр-т, 3", time: "10:00", endTime: "11:00", day: "2026-09-02", date: "2026-09-02", kind: "showing", clientName: "Артём Лаврентьев", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t11", title: "Показ квартиры", property: "Кутузовский пр-т, 45", time: "14:00", endTime: "15:00", day: "2026-09-03", date: "2026-09-03", kind: "showing", clientName: "Светлана Ким", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t12", title: "Показ квартиры", property: "ул. Минская, 7", time: "14:30", endTime: "15:30", day: "2026-09-03", date: "2026-09-03", kind: "showing", clientName: "Мария Орлова", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t13", title: "Показ квартиры", property: "ЖК «Северный»", time: "16:00", endTime: "17:00", day: "2026-09-04", date: "2026-09-04", kind: "showing", clientName: "Денис Смирнов", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t14", title: "Показ квартиры", property: "ул. Лесная, 21", time: "11:30", endTime: "12:30", day: "2026-09-05", date: "2026-09-05", kind: "showing", clientName: "Елена Волкова", priority: "high", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Показ объекта клиенту.", context: "Провести показ, ответить на вопросы клиента и зафиксировать следующий шаг." },
  { id: "t15", title: "Согласовать смету с клиентом", property: "Ленинский пр-т, 3", time: "19:45", day: "today", priority: "medium", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Смета на юридическое сопровождение — согласовать до отправки.", context: "Клиент ждёт согласование сметы перед подписанием." },
];

// Single source of truth: every calendar event is derived from a showing task.
function taskToShowingEvent(task) {
  if (!task || task.kind !== "showing" || !task.time) return null;
  const date = task.day === "today" ? currentIsoDate() : task.day === "tomorrow" ? isoDate(new Date(Date.now() + 86400000)) : (task.date || task.day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const start = task.time;
  const startMinutes = timeToMinutes(start);
  const end = task.endTime || `${pad(Math.floor((startMinutes + 60) / 60) % 24)}:${pad((startMinutes + 60) % 60)}`;
  return {
    id: `showing-${task.id}`,
    taskId: task.id,
    date,
    start,
    end,
    title: task.title || "Показ",
    client: task.clientName || task.contactName || "Клиент",
    property: task.property || "Объект не указан",
    color: task.done ? C.green : task.priority === "high" ? C.brass : C.blue,
    done: !!task.done,
  };
}
const PLAN_PERIOD = "Август 2026";
const TEAM_PLANS = [
  { id: "p0", name: "Мария Кузнецова", role: "Агент", self: true, photoId: 47, login: "m.kuznetsova@klyuch.ru", calls: 214, callsTarget: 300, meetings: 27, meetingsTarget: 40, deals: 5, dealsTarget: 8 },
  { id: "p1", name: "Игорь Петров", role: "Руководитель отдела", self: false, photoId: 13, login: "i.petrov@klyuch.ru", calls: 180, callsTarget: 250, meetings: 22, meetingsTarget: 35, deals: 9, dealsTarget: 10 },
  { id: "p2", name: "Анна Соколова", role: "Агент", self: false, photoId: 44, login: "a.sokolova@klyuch.ru", calls: 260, callsTarget: 300, meetings: 31, meetingsTarget: 40, deals: 6, dealsTarget: 8 },
  { id: "p3", name: "Дмитрий Волков", role: "Агент", self: false, photoId: 33, login: "d.volkov@klyuch.ru", calls: 95, callsTarget: 300, meetings: 12, meetingsTarget: 40, deals: 2, dealsTarget: 8 },
];

// Prototype only: never store real passwords in client-side CRM data.
const CURRENT_USER_ID = "p0";

/* ---------------------------------- KPI plan (today rings) ---------------------------------- */
const KPI_PLAN = {
  revenue: { value: 8400000, target: 12000000 },
  profit: { value: 2350000, target: 3500000 },
  leads: { value: 168, target: 210 },
  showings: { value: 54, target: 70 },
  bookings: { value: 12, target: 20 },
  deals: { value: 18, target: 25 },
  issuances: { value: 7, target: 12 },
};
/* ------------------------- KEY Economic Engine demo data ------------------------- */
const INITIAL_MARKETING_SPEND = [
  { id: "ms1", channel: "Контекст", amount: 186000, date: "2026-09-01" },
  { id: "ms2", channel: "Соцсети", amount: 92000, date: "2026-09-01" },
  { id: "ms3", channel: "Сайт", amount: 58000, date: "2026-09-01" },
  { id: "ms4", channel: "Рекомендации", amount: 12000, date: "2026-09-01" },
  { id: "ms5", channel: "Партнёр", amount: 48000, date: "2026-09-01" },
];
const INITIAL_EXPENSES = [
  { id: "ex1", category: "Офис", amount: 180000, date: "2026-09-01" },
  { id: "ex2", category: "CRM и сервисы", amount: 65000, date: "2026-09-01" },
  { id: "ex3", category: "ФОТ управления", amount: 310000, date: "2026-09-01" },
  { id: "ex4", category: "Прочее", amount: 55000, date: "2026-09-01" },
];
const KEY_DEMO_FINANCE_CONFIG = {
  fixedExpenses: 0,
  marketingSpend: INITIAL_MARKETING_SPEND.reduce((sum, row) => sum + row.amount, 0),
};

function kpiPct(value, target) {
  if (!target) return 0;
  return Math.max(0, Math.min(1, value / target));
}
function formatRUB(n) {
  return n.toLocaleString("ru-RU") + " ₽";
}

/* ---------------------------------- sales funnel ---------------------------------- */

const INITIAL_DOCS = [
  { id: "d1", title: "Договор купли-продажи", property: "ул. Тверская, 12", counterparty: "Олег Крамер", status: "signing", addedBy: "Мария Кузнецова", date: "до 02.09", signedBy: null, desc: "Основной договор по сделке. Ожидает подписи клиента." },
  { id: "d2", title: "Акт приёма-передачи", property: "Кутузовский пр-т, 45", counterparty: "Светлана Ким", status: "signed", addedBy: "Игорь Петров", date: "28.08", signedBy: "Игорь Петров", desc: "Подписан обеими сторонами, копия передана клиенту." },
  { id: "d3", title: "Договор аренды", property: "Ленинский пр-т, 3", counterparty: "Артём Лаврентьев", status: "draft", addedBy: "Мария Кузнецова", date: "—", signedBy: null, desc: "Черновик, нужно согласовать условия по депозиту." },
  { id: "d4", title: "Согласие на обработку данных", property: "ул. Профсоюзная, 88", counterparty: "Ирина Фомина", status: "signing", addedBy: "Мария Кузнецова", date: "до 31.08", signedBy: null, desc: "Стандартная форма, требуется перед показом." },
  { id: "d5", title: "Договор оказания услуг", property: "ЖК «Полярная звезда»", counterparty: "Николай Быков", status: "signed", addedBy: "Анна Соколова", date: "25.08", signedBy: "Анна Соколова", desc: "Услуги агентства по подбору объекта." },
];

/* ---------------------------------- clients / CRM ---------------------------------- */
const FUNNEL_STAGES = ["Новый лид", "Квалификация", "КЭВ", "Подбор", "Показ назначен", "Показ состоялся", "Переговоры", "Бронь", "Сделка", "Закрыт / отказ"];

/* --------------------------------------------------------------------------
   KEY CANONICAL WORKFLOW
   One stage = one agent action = one possible forward transition.
   Agent never chooses the next stage or invents a next action.
   "Думает" is a waiting state, not a new funnel stage.
---------------------------------------------------------------------------- */

/* LEGACY COMPATIBILITY ONLY.
 * New workflow decisions must go through processKEYEvent().
 * This helper remains temporarily so older prototype screens do not break
 * during migration. Remove after all callers are migrated.
 */

function runKEYWorkflowSelfTest() {
  const tests = [
    ["lifecycle", keyFullLifecycleContractTests],
    ["selection_showing", keySelectionShowingContractTests],
    ["transactions", keyTransactionContractTests],
  ];
  const results = [];
  for (const [name, fn] of tests) {
    try {
      const outcome = fn();
      const ok = outcome && typeof outcome === "object" && typeof outcome.ok === "boolean"
        ? outcome.ok
        : outcome !== false;
      results.push({ name, ok, ...(outcome && outcome.ok === false ? { failedChecks: (outcome.checks || []).filter((check) => !check.ok) } : {}) });
    } catch (error) {
      results.push({ name, ok: false, error: String(error?.message || error) });
    }
  }
  return { ok: results.every((x) => x.ok), results };
}

const KEY_WORKFLOW_TEST_RESULT = runKEYWorkflowSelfTest();

/* ---------------------------------- agent focus layer ----------------------------------
   UX principle: the agent sees the next useful action; management keeps the deeper analytics.
   This layer is intentionally lightweight and sits on top of the existing CRM workflow.
*/

function agentTaskPriority(task) {
  if (!task || task.done) return 0;
  if (task.overdue) return 100;
  if (task.priority === "high") return 80;
  if (task.priority === "medium") return 50;
  return 20;
}

function sortAgentTasks(tasks) {
  const isKeyDealAction = (t) => {
    if (!t || t.done) return false;
    if (t.kind === "showing") return true;
    const title = String(t.title || "");
    return /позвон|перезвон|отправить варианты|прислать объекты|создать ценность/i.test(title) || t.kind === "kev";
  };
  return [...tasks]
    .filter(isKeyDealAction)
    .sort((a, b) => agentTaskPriority(b) - agentTaskPriority(a));
}

// Suggested next action once a client reaches this stage — used as a default when advancing.
const INITIAL_CLIENTS = [
  {
    id: "cl1",
    source: "Контекст",
    name: "Алексей Иванов",
    phone: "+7 916 340-12-88",
    temperature: "hot",
    potentialMin: 8,
    potentialMax: 10,
    needs: { rooms: "2-комнатная", budgetMax: "до 10 млн ₽", timeframe: "1–2 месяца", mortgage: true, district: "Центр" },
    stageIndex: 1,
    nextAction: { text: "Позвонить", date: "31.08", time: "11:30" },
  },
  {
    id: "cl2",
    source: "Сайт",
    name: "Олег Крамер",
    phone: "+7 916 234-56-12",
    temperature: "hot",
    potentialMin: 12,
    potentialMax: 14,
    needs: { rooms: "2-комнатная", budgetMax: "до 14 млн ₽", timeframe: "до месяца", mortgage: false, district: "Тверская" },
    stageIndex: 2,
    nextAction: { text: "Показ квартиры", date: "30.08", time: "11:00" },
  },
  {
    id: "cl3",
    source: "Рекомендации",
    name: "Светлана Ким",
    phone: "+7 903 555-11-20",
    temperature: "warm",
    potentialMin: 9,
    potentialMax: 11,
    needs: { rooms: "3-комнатная", budgetMax: "до 11 млн ₽", timeframe: "2–3 месяца", mortgage: true, district: "Кутузовский" },
    stageIndex: 3,
    nextAction: { text: "Подготовить документы к сделке", date: "02.09", time: "—" },
  },
  {
    id: "cl4",
    source: "Партнёр",
    name: "Николай Быков",
    phone: "+7 925 700-90-14",
    temperature: "warm",
    potentialMin: 6,
    potentialMax: 7,
    needs: { rooms: "Студия", budgetMax: "до 7 млн ₽", timeframe: "1–2 месяца", mortgage: true, district: "ЖК «Полярная звезда»" },
    stageIndex: 1,
    nextAction: { text: "Подобрать варианты под запрос", date: "01.09", time: "—" },
  },
  {
    id: "cl5",
    source: "Соцсети",
    name: "Ирина Фомина",
    phone: "+7 985 112-30-77",
    temperature: "cold",
    potentialMin: 5,
    potentialMax: 6,
    needs: { rooms: "1-комнатная", budgetMax: "до 6 млн ₽", timeframe: "3+ месяца", mortgage: false, district: "Профсоюзная" },
    stageIndex: 2,
    nextAction: { text: "Позвонить по итогам показа", date: "30.08", time: "15:00" },
  },
  {
    id: "cl6",
    source: "Контекст",
    name: "Артём Лаврентьев",
    phone: "+7 916 480-22-05",
    temperature: "warm",
    potentialMin: 15,
    potentialMax: 18,
    needs: { rooms: "4-комнатная", budgetMax: "до 18 млн ₽", timeframe: "до месяца", mortgage: true, district: "Ленинский" },
    stageIndex: 0,
    nextAction: { text: "Позвонить и провести квалификацию", date: "31.08", time: "10:00" },
  },
];

const LEGACY_STAGE_MIGRATION = [0,1,3,4,5,6,7,8,9];
const INITIAL_CLIENTS_V94 = INITIAL_CLIENTS.map((c) => ({ ...c, stageIndex: LEGACY_STAGE_MIGRATION[Math.max(0, Math.min(8, Number(c.stageIndex || 0)))] }));

const PRIORITY_LABEL = { high: "Высокий", medium: "Средний", low: "Низкий" };
const PRIORITY_COLOR = { high: C.red, medium: C.brass, low: C.blue };

/* ---------------------------------- real-estate operations ---------------------------------- */
const INITIAL_PROPERTIES = [
  { id:"pr1", title:"2-комн. квартира", address:"ул. Тверская, 12", complex:"Тверской квартал", price:12800000, area:61, rooms:2, floor:"7/12", status:"Эксклюзив", owner:"Алексей С.", source:"Собственник", showings:4, views:182, matches:8 },
  { id:"pr2", title:"3-комн. квартира", address:"Кутузовский пр-т, 45", complex:"Кутузовский 45", price:10900000, area:78, rooms:3, floor:"10/17", status:"В работе", owner:"Светлана К.", source:"Рекомендация", showings:2, views:96, matches:5 },
  { id:"pr3", title:"Студия", address:"ЖК «Полярная звезда»", complex:"Полярная звезда", price:6900000, area:31, rooms:0, floor:"18/25", status:"В работе", owner:"Девелопер", source:"Партнёр", showings:6, views:241, matches:14 },
  { id:"pr4", title:"4-комн. квартира", address:"Ленинский пр-т, 3", complex:"Ленинский 3", price:17400000, area:104, rooms:4, floor:"5/9", status:"Эксклюзив", owner:"Артём Л.", source:"Сайт", showings:1, views:73, matches:3 },
];
const INITIAL_DEALS = [
  { id:"dl1", clientId:"cl3", source:"Рекомендации", client:"Светлана Ким", property:"Кутузовский пр-т, 45", stage:"Бронь", amount:10900000, commission:327000, probability:82, closeDate:"02.09", agent:"Мария Кузнецова", risk:"Документы" },
  { id:"dl2", clientId:"cl2", source:"Сайт", property:"ул. Тверская, 12", stage:"Показ", amount:12800000, commission:384000, probability:72, closeDate:"06.09", agent:"Мария Кузнецова", risk:"Нет следующего шага" },
  { id:"dl3", clientId:"cl6", source:"Контекст", property:"Ленинский пр-т, 3", stage:"Квалификация", amount:17400000, commission:522000, probability:48, closeDate:"18.09", agent:"Мария Кузнецова", risk:"Ипотека" },
  { id:"dl4", clientId:"cl7", source:"Контекст", client:"Екатерина Морозова", property:"ЖК «Речной»", stage:"Сделка", amount:9200000, commission:276000, probability:100, closeDate:"2026-09-01", agent:"Анна Соколова", status:"won", wonAt:"2026-09-01", variableCost:22000 },
  { id:"dl5", clientId:"cl8", source:"Соцсети", client:"Роман Беляев", property:"ЖК «Сити Парк»", stage:"Сделка", amount:11800000, commission:354000, probability:100, closeDate:"2026-09-01", agent:"Игорь Петров", status:"won", wonAt:"2026-09-01", variableCost:22000 },
  { id:"dl6", clientId:"cl9", source:"Партнёр", client:"Ольга Миронова", property:"ул. Воронцовская, 8", stage:"Сделка", amount:7600000, commission:228000, probability:100, closeDate:"2026-09-01", agent:"Дмитрий Волков", status:"won", wonAt:"2026-09-01", variableCost:22000 },
  { id:"dl7", clientId:"cl10", source:"Рекомендации", client:"Максим Орлов", property:"ЖК «Парк Плаза»", stage:"Сделка", amount:13500000, commission:405000, probability:100, closeDate:"2026-09-01", agent:"Мария Кузнецова", status:"won", wonAt:"2026-09-01", variableCost:22000 },
];

/* ---------------------------------- helpers ---------------------------------- */
function initials(name) {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}
function timeToMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function pad(n) {
  return String(n).padStart(2, "0");
}
function minutesToTime(total) {
  const m = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
function digitsOnly(s) {
  return (s || "").replace(/\D/g, "");
}
function findContactByDigits(calls, digits) {
  if (!digits) return null;
  return calls.find((c) => digitsOnly(c.phone).endsWith(digits.slice(-7))) || null;
}
function photoFor(name) {
  const p = TEAM_PLANS.find((x) => x.name === name);
  return p ? `https://i.pravatar.cc/150?img=${p.photoId}` : null;
}
function formatDigits(digits) {
  return digits.length > 4 ? digits.replace(/(\d{1,3})(\d{3})(\d{2})?(\d{2})?/, (_m, a, b, c, d) => [a, b, c, d].filter(Boolean).join(" ")) : digits;
}
function Avatar({ name, size = 34, photoUrl }) {
  const [err, setErr] = useState(false);
  if (photoUrl && !err) {
    return (
      <img
        src={photoUrl}
        alt={name}
        onError={() => setErr(true)}
        className="rounded-full object-cover shrink-0"
        style={{ width: size, height: size, border: `1px solid ${C.border}` }}
      />
    );
  }
  return (
    <div
      className="flex items-center justify-center rounded-full font-semibold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.36, backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }}
    >
      {initials(name)}
    </div>
  );
}
function Chip({ active, onClick, children, color }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-colors kpress"
      style={
        active
          ? { backgroundColor: color || C.brass, color: "#14171F" }
          : { backgroundColor: C.surfaceRaised, color: C.textSecondary, border: `1px solid ${C.border}` }
      }
    >
      {children}
    </button>
  );
}
function CallIcon({ direction, missed, size = 16 }) {
  if (missed) return <PhoneMissed size={size} color={C.red} />;
  if (direction === "incoming") return <PhoneIncoming size={size} color={C.green} />;
  return <PhoneOutgoing size={size} color={C.blue} />;
}
function AddButton({ onClick }) {
  return (
    <button onClick={onClick} className="flex items-center justify-center rounded-full kpress" style={{ width: 34, height: 34, backgroundColor: C.brass }}>
      <Plus size={18} color="#14171F" strokeWidth={2.6} />
    </button>
  );
}
function BackHeader({ title, onBack }) {
  return (
    <div className="flex items-center gap-3 pt-1 pb-3">
      <button onClick={onBack} className="kpress flex items-center justify-center -m-2.5 rounded-full" style={{ width: 44, height: 44 }} aria-label="Назад"><ChevronLeft size={22} color={C.textPrimary} /></button>
      <span className="text-xl font-bold tracking-tight" style={{ color: C.textPrimary }}>{title}</span>
    </div>
  );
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
function Wordmark({ compact }) {
  return (
    <div className="flex flex-col leading-none">
      <span className="font-extrabold tracking-tight" style={{ color: C.textPrimary, fontSize: compact ? 15 : 17, letterSpacing: 0.2 }}>Key</span>
      {!compact && <span className="font-semibold" style={{ color: C.brass, fontSize: 10, letterSpacing: 2, marginTop: 2 }}>REAL ESTATE</span>}
    </div>
  );
}
function EmptyState({ text, icon: Icon = Search, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-6 text-center gap-3">
      <div className="flex items-center justify-center rounded-full" style={{ width: 44, height: 44, backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
        <Icon size={18} color={C.textTertiary} />
      </div>
      <div className="text-sm max-w-[220px]" style={{ color: C.textTertiary }}>{text}</div>
      {actionLabel && (
        <button type="button" onClick={onAction} className="mt-1 px-4 py-2 rounded-xl text-xs font-bold kpress" style={{ backgroundColor: C.brassSoft, color: C.brass, border: `1px solid rgba(201,162,39,.35)` }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- main app ---------------------------------- */
// v68: Today is the canonical agent work plan; Tasks/CRM are supporting registries.

/* --- scheduling logic --- */

function isCallTaskItem(task) {
  return Boolean(task?.callId) || /^(позвонить|перезвонить)/i.test(String(task?.title || ""));
}

function taskDateKey(task) {
  return task?.day === "today" ? currentIsoDate() : task?.day === "tomorrow" ? isoDate(new Date(Date.now() + 86400000)) : (task?.date || task?.day);
}

function findSlotConflict(tasks, date, startMin, durationMin, excludeId, isShowing) {
  const endMin = startMin + durationMin;
  for (const task of tasks) {
    if (task.id === excludeId || task.done || !task.time) continue;
    if (isCallTaskItem(task)) continue;
    if (taskDateKey(task) !== date) continue;
    const taskStart = timeToMinutes(task.time);
    const taskEnd = timeToMinutes(task.endTime || minutesToTime(taskStart + 60));
    if (taskStart < endMin && startMin < taskEnd) return { type: "overlap", task };
    if (isShowing && task.kind === "showing") {
      if (startMin >= taskEnd && startMin - taskEnd < SHOWING_BUFFER_MIN) return { type: "buffer", task };
      if (taskStart >= endMin && taskStart - endMin < SHOWING_BUFFER_MIN) return { type: "buffer", task };
    }
  }
  return null;
}

function findFreeSlots(tasks, date, durationMin, excludeId, isShowing, count = 6) {
  const slots = [];
  for (let start = WORKDAY_START_MIN; start + durationMin <= WORKDAY_END_MIN; start += 15) {
    if (!findSlotConflict(tasks, date, start, durationMin, excludeId, isShowing)) {
      slots.push(minutesToTime(start));
      if (slots.length >= count) break;
    }
  }
  return slots;
}

function buildConflictSheetInfo(tasks, conflict, date, durationMin, excludeId, isShowing, onPick) {
  return {
    title: "Внимание",
    message: isShowing
      ? "На это время уже назначен показ. В какое время удобно?"
      : `На это время уже назначена задача «${conflict.task.title}» (${conflict.task.time}${conflict.task.endTime ? `–${conflict.task.endTime}` : ""}). В какое время удобно?`,
    date, tasks, durationMin, excludeId, isShowing,
    freeSlots: findFreeSlots(tasks, date, durationMin, excludeId, isShowing),
    onPick,
  };
}

/* --- schedule hook --- */

function useSchedule(tasks) {
  const showingEvents = useMemo(() => tasks.map(taskToShowingEvent).filter(Boolean), [tasks]);
  const taskConflicts = useMemo(() => {
    const conflicts = [];
    const byDate = {};
    tasks.filter((task) => !task.done && task.time).forEach((task) => {
      if (isCallTaskItem(task)) return;
      const date = taskDateKey(task);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      (byDate[date] ||= []).push(task);
    });
    Object.entries(byDate).forEach(([date, list]) => {
      list.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const aStart = timeToMinutes(list[i].time);
        const bStart = timeToMinutes(list[j].time);
        const aEnd = timeToMinutes(list[i].endTime || `${pad(Math.floor((aStart + 60) / 60) % 24)}:${pad((aStart + 60) % 60)}`);
        const bEnd = timeToMinutes(list[j].endTime || `${pad(Math.floor((bStart + 60) / 60) % 24)}:${pad((bStart + 60) % 60)}`);
        if (bStart < aEnd && aStart < bEnd) conflicts.push({ date, a: list[i], b: list[j] });
      }
    });
    return conflicts;
  }, [tasks]);
  const conflictedTaskIds = useMemo(() => {
    const ids = new Set();
    taskConflicts.forEach(({ a, b }) => { ids.add(a.id); ids.add(b.id); });
    return ids;
  }, [taskConflicts]);
  return { showingEvents, taskConflicts, conflictedTaskIds };
}

/* --- UI components --- */

function NavButton({ icon: Icon, label, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      className={`k-nav-button ${active ? "active" : ""} flex flex-col items-center justify-center gap-0.5 relative`}
      style={{ flex: 1, minWidth: 0, padding: "6px 2px" }}
      aria-current={active ? "page" : undefined}
    >
      <div className="relative flex items-center justify-center" style={{ width: 42, height: 32 }}>
        {/* No tile/background: the active state is expressed by icon glow + tiny indicator, like a native OS dock. */}
        <Icon className="k-nav-icon" size={20} color={active ? C.brass : C.textTertiary} strokeWidth={active ? 2.45 : 2} />
        <span className="k-nav-dot absolute" style={{ width: 4, height: 4, borderRadius: 999, background: C.brass, bottom: 0, left: "50%", marginLeft: -2, boxShadow: "0 0 8px rgba(201,162,39,.75)" }} />
        {!!badge && (
          <div className="absolute flex items-center justify-center rounded-full font-bold" style={{ top: -3, right: 1, minWidth: 16, height: 16, backgroundColor: C.red, color: "#fff", fontSize: 9, padding: "0 4px", boxShadow: "0 0 0 2px rgba(24,28,38,.9)" }}>{badge}</div>
        )}
      </div>
      <span className="whitespace-nowrap" style={{ color: active ? C.textPrimary : C.textTertiary, fontSize: 10, fontWeight: active ? 700 : 500, transition: "color .2s ease, opacity .2s ease" }}>{label}</span>
    </button>
  );
}

/* ---------------------------------- weekly showings calendar ---------------------------------- */
const WEEKDAY_SHORT = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
function startOfWeek(date) {
  const d = new Date(date); d.setHours(0,0,0,0);
  const day = d.getDay(); const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff); return d;
}
function isoDate(d) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function ShowingsWeekWidget({ events, onOpenClient, onOpenTask, onCall, onCreateShowingFromSlot }) {
  const base = new Date(2026,7,31);
  const week = Array.from({length:7}, (_,i) => { const d=startOfWeek(base); d.setDate(d.getDate()+i); return d; });
  const [selectedDate,setSelectedDate] = useState(isoDate(base));
  const dayEvents = d => events.filter(e=>e.date===isoDate(d)).sort((a,b)=>timeToMinutes(a.start)-timeToMinutes(b.start));
  const selected = week.find(d=>isoDate(d)===selectedDate) || week[0];
  const selectedEvents = dayEvents(selected);
  const workStart=9*60, workEnd=19*60;
  const free=[]; let cursor=workStart;
  selectedEvents.forEach(e=>{const st=timeToMinutes(e.start),en=timeToMinutes(e.end); if(st>cursor) free.push([cursor,st]); cursor=Math.max(cursor,en);});
  if(cursor<workEnd) free.push([cursor,workEnd]);
  const dayHasOverlap = (events) => events.some((e,i)=>events.some((x,j)=>i!==j&&timeToMinutes(e.start)<timeToMinutes(x.end)&&timeToMinutes(x.start)<timeToMinutes(e.end)));
  const overlaps = dayHasOverlap(selectedEvents);
  const fmt=m=>`${pad(Math.floor(m/60))}:${pad(m%60)}`;

  // Compact agenda: no full-width hour grid/lines. Time is carried by a small pill
  // next to each event, which keeps the calendar readable on a narrow mobile screen.

  return <div className="rounded-3xl p-3.5 mb-4" style={{backgroundColor:C.surface,border:`1px solid ${overlaps?C.red:C.border}`,boxShadow:"0 8px 24px rgba(0,0,0,.22)"}}>
    <div className="flex items-center justify-between mb-2.5">
      <div>
        <div className="text-base font-bold" style={{color:C.textPrimary}}>Календарь показов</div>
      </div>

    </div>

    <div className="grid grid-cols-7 gap-1.5 mb-2.5 w-full">
      {week.map((d,i)=>{
        const ds=isoDate(d),active=ds===selectedDate,count=dayEvents(d).length;
        return <button
          key={ds}
          type="button"
          onClick={()=>setSelectedDate(ds)}
          aria-label={`${WEEKDAY_SHORT[i]} ${d.getDate()}`}
          className="kcircle kpress flex flex-col items-center justify-center p-0 justify-self-center shrink-0"
          style={{
            width:40,
            height:40,
            minWidth:40,
            minHeight:40,
            borderRadius:"50%",
            backgroundColor:active?C.brassSoft:C.surfaceRaised,
            border:`1px solid ${active?C.brass:C.border}`,
            boxShadow:active?"0 4px 12px rgba(201,162,39,.16)":"none"
          }}
        >
          <div className="text-[8px] font-semibold leading-none" style={{color:active?C.brass:C.textTertiary}}>{WEEKDAY_SHORT[i]}</div>
          <div className="text-sm font-bold mt-0.5 leading-none" style={{color:active?C.textPrimary:C.textSecondary}}>{d.getDate()}</div>
          {dayHasOverlap(dayEvents(d)) ? (
            <span className="flex items-center justify-center rounded-full mt-1" style={{width:13,height:13,backgroundColor:C.red,color:"#fff",fontSize:9,fontWeight:800,lineHeight:1}}>!</span>
          ) : (
            <span className="rounded-full mt-1" style={{width:count>0?4:3,height:3,backgroundColor:count>0?(active?C.brass:C.textTertiary):"transparent"}} />
          )}
        </button>
      })}
    </div>

    <div className="rounded-2xl p-2.5" style={{backgroundColor:C.surfaceRaised,border:`1px solid ${C.border}`}}>
      <div className="flex items-center justify-between mb-2.5">
        <div className="text-[11px] font-bold capitalize truncate" style={{color:C.textPrimary}}>
          {selected.toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"})}
        </div>
      </div>

      {selectedEvents.length > 0 ? (
        <div className="space-y-2">
          {selectedEvents.map(e=>{
            const en=timeToMinutes(e.end);
            const hasConflict=false;
            return <div
              key={e.id}
              className="rounded-2xl p-2.5 kpress"
              style={{
                background:hasConflict
                  ? `linear-gradient(135deg, ${C.redSoft}, ${e.color}18)`
                  : `linear-gradient(135deg, ${e.color}1c, ${C.surfaceRaised})`,
                border:`1px solid ${hasConflict?C.red:e.color}`,
                boxShadow:"0 3px 10px rgba(0,0,0,.14)"
              }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="shrink-0 rounded-xl px-2 py-1.5 text-center"
                  style={{
                    minWidth:54,
                    backgroundColor:hasConflict?C.redSoft:C.brassSoft,
                    color:hasConflict?C.red:C.brass,
                    border:`1px solid ${hasConflict?C.red:"rgba(201,162,39,.32)"}`
                  }}
                >
                  <div className="text-[11px] font-bold leading-none">{e.start}</div>
                  <div className="text-[8px] mt-1 leading-none" style={{color:hasConflict?C.red:C.textTertiary}}>{fmt(en)}</div>
                </div>

                <button
                  type="button"
                  onClick={()=>{if(e.taskId&&onOpenTask) onOpenTask(e.taskId);else onOpenClient?.(e.client);}}
                  className="min-w-0 flex-1 text-left kpress"
                >
                  <div className="text-[13px] font-bold truncate leading-tight" style={{color:C.textPrimary}}>
                    {(() => {
                      const parts = String(e.client || "").trim().split(/\s+/);
                      if (parts.length < 2) return e.client;
                      return `${parts[0]} ${parts[1][0]}.`;
                    })()}
                  </div>
                  <div className="text-[10px] truncate leading-tight mt-0.5" style={{color:C.textSecondary}}>{e.property}</div>
                </button>

                <button
                  type="button"
                  aria-label={`Позвонить ${e.client}`}
                  onClick={()=>onCall?.(e)}
                  className="shrink-0 flex items-center justify-center rounded-full kpress kcircle"
                  style={{width:34,height:34,minWidth:34,minHeight:34,backgroundColor:C.brass,color:"#14171F",boxShadow:"0 3px 8px rgba(0,0,0,.22)"}}
                >
                  <PhoneCall size={15} color="#14171F" strokeWidth={2.5}/>
                </button>
              </div>
            </div>;
          })}
        </div>
      ) : (
        <div className="rounded-2xl p-4 text-center" style={{backgroundColor:"rgba(255,255,255,.02)",border:`1px dashed ${C.border}`}}>
          <div className="text-[11px] font-semibold" style={{color:C.textSecondary}}>День свободен</div>
          <div className="text-[9px] mt-1 mb-3" style={{color:C.textTertiary}}>09:00–19:00 · выберите время, чтобы назначить показ</div>
          <button type="button" onClick={() => onCreateShowingFromSlot?.(isoDate(selected), workStart)} className="w-full py-3 rounded-2xl text-sm font-bold kpress" style={{backgroundColor:C.brass,color:"#14171F"}}>Назначить показ на 09:00</button>
        </div>
      )}

      {free.length > 0 && (
        <div className="mt-2.5">
          <div className="text-[9px] uppercase tracking-wide font-bold mb-1.5" style={{color:C.textTertiary}}>Свободные окна · нажмите, чтобы назначить показ</div>
          <div className="flex gap-1.5 flex-wrap">
            {free.slice(0,4).map(([from,to]) => (
              <button key={`${from}-${to}`} type="button" onClick={() => onCreateShowingFromSlot?.(isoDate(selected), from)} className="px-2.5 py-2 rounded-xl text-[10px] font-bold kpress" style={{backgroundColor:C.greenSoft,color:C.green,border:`1px solid rgba(79,169,125,.24)`}}>
                {fmt(from)}–{fmt(to)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-1.5 overflow-hidden">
        <span className="text-[8px] font-semibold px-2 py-1 rounded-full truncate" style={{backgroundColor:C.greenSoft,color:C.green}}>
          {free.length ? `${free.length} свободн. окна` : "Нет свободных окон"}
        </span>
        <span className="text-[8px] px-2 py-1 rounded-full shrink-0" style={{backgroundColor:"rgba(255,255,255,.035)",color:C.textTertiary}}>09:00–19:00</span>
      </div>
    </div>
  </div>;
}
/* ---------------------------------- cognitive-load workflow ---------------------------------- */
function WorkFlowCard({ item, index, total, onOpenTask, onOpenClient, onCall, active, onSwipe }) {
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const lastX = useRef(null);
  const tracking = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [swipePhase, setSwipePhase] = useState(null);
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const justSwiped = useRef(false);

  useEffect(() => {
    // When the parent switches to the next task, reset the gesture state before the new card renders.
    setSwipePhase(null);
    setDragX(0);
  }, [index]);

  if (!item) return <div className="rounded-3xl p-5 mb-4" style={{background:`linear-gradient(145deg, ${C.greenSoft}, ${C.surface})`,border:`1px solid ${C.green}`,boxShadow:"0 10px 28px rgba(0,0,0,.22)"}}><div className="text-sm font-bold" style={{color:C.green}}>На сегодня всё</div><div className="text-xs mt-1" style={{color:C.textSecondary}}>Все текущие действия закрыты. KEY покажет следующую работу, когда она появится.</div></div>;
  const task=item.task;
  const client=item.client || (task && (task.contactName || task.clientName ? {name:task.contactName||task.clientName, phone:task.contactPhone||"", temperature:"warm", stageIndex:0, nextAction:{text:task.title,date:task.date,time:task.time}} : null));
  const isCall=task?.callId || /позвон|перезвон/i.test(task?.title||"");
  const title=task ? (task.contactName || task.clientName ? `${task.title.replace(/^Перезвонить:\s*/i,"")}` : task.title) : client.name;
  const detail=task ? `${task.overdue?"Просрочено · ":""}${task.time||""}${task.property?` · ${task.property}`:""}` : `${FUNNEL_STAGES[client.stageIndex] || "Клиент"} · ${client.nextAction?.text || "Нужен следующий шаг"}`;
  const canGoLeft = index < total - 1;
  const canGoRight = index > 0;

  const handleTouchStart = (e) => {
    const point = e.touches?.[0];
    if (!point) return;
    touchStartX.current = point.clientX;
    touchStartY.current = point.clientY;
    lastX.current = point.clientX;
    tracking.current = true;
  };

  const handleTouchMove = (e) => {
    if (!tracking.current || touchStartX.current == null) return;
    const point = e.touches?.[0];
    if (!point) return;
    const dx = point.clientX - touchStartX.current;
    const dy = point.clientY - touchStartY.current;

    // Once the gesture is clearly vertical, hand control back to the page scroll.
    if (Math.abs(dy) > Math.abs(dx) + 8) {
      tracking.current = false;
      setDragX(0);
      return;
    }

    lastX.current = point.clientX;
    // Rubber-band at the ends: the card never jumps or changes size.
    const allowed = (dx < 0 && canGoLeft) || (dx > 0 && canGoRight);
    const resistance = allowed ? 1 : 0.22;
    setDragX(Math.max(-110, Math.min(110, dx * resistance)));
  };

  const handleTouchEnd = () => {
    if (!tracking.current || touchStartX.current == null || !onSwipe) return;
    const dx = (lastX.current ?? touchStartX.current) - touchStartX.current;
    tracking.current = false;
    touchStartX.current = null;
    touchStartY.current = null;
    lastX.current = null;

    const direction = dx < 0 ? "left" : "right";
    const canSwipe = direction === "left" ? canGoLeft : canGoRight;
    const distance = Math.abs(dx);

    if (canSwipe && distance >= 58) {
      setShowSwipeHint(false);
      try { sessionStorage.setItem("key_workflow_swipe_hint_seen", "1"); } catch (_) {}
      justSwiped.current = true;
      setSwipePhase(direction);
      setDragX(direction === "left" ? -420 : 420);
      window.setTimeout(() => onSwipe(direction === "left" ? index + 1 : index - 1), 165);
    } else {
      setDragX(0);
    }
  };

  const handleTouchCancel = () => {
    tracking.current = false;
    touchStartX.current = null;
    touchStartY.current = null;
    lastX.current = null;
    setDragX(0);
  };

  const gestureStyle = {
    transform: `translate3d(${dragX}px, 0, 0)`,
    opacity: swipePhase ? 0.35 : 1,
    transition: swipePhase ? "transform 165ms cubic-bezier(.22,1,.36,1), opacity 165ms ease" : (dragX === 0 ? "transform 220ms cubic-bezier(.22,1,.36,1)" : "none"),
    willChange: "transform",
  };

  return <div
    onTouchStart={handleTouchStart}
    onTouchMove={handleTouchMove}
    onTouchEnd={handleTouchEnd}
    onTouchCancel={handleTouchCancel}
    className={`rounded-3xl p-4 mb-4 ${active && !swipePhase ? "kpop" : ""}`}
    style={{...gestureStyle, background:task?.overdue?`linear-gradient(145deg, rgba(226,87,76,.18) 0%, ${C.surface} 34%, rgba(201,162,39,.08) 72%, rgba(91,141,239,.07) 100%)`:`linear-gradient(145deg, rgba(201,162,39,.16) 0%, ${C.surface} 36%, rgba(91,141,239,.08) 72%, rgba(79,169,125,.07) 100%)`,border:`1px solid ${task?.overdue?C.red:C.brass}`,boxShadow:"0 10px 30px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.035)",touchAction:"pan-y"}}
  >
    <div className="flex items-center justify-between mb-2.5">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{backgroundColor:task?.overdue?C.redSoft:C.brassSoft,border:`1px solid ${task?.overdue?C.red:C.brass}`}}>
        {isCall?<Phone size={11} color={task?.overdue?C.red:C.brass} strokeWidth={2.4}/>:task?.kind==="showing"?<MapPin size={11} color={task?.overdue?C.red:C.brass} strokeWidth={2.4}/>:<ListChecks size={11} color={task?.overdue?C.red:C.brass} strokeWidth={2.4}/>}
        <span className="text-[10px] font-bold" style={{color:task?.overdue?C.red:C.brass}}>{isCall?"Звонок":task?.kind==="showing"?"Показ":"Задача"}</span>
      </div>
      <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{backgroundColor:C.brassSoft,color:C.brass}}>{Math.min(index+1,total)} из {total}</span>
    </div>
    {showSwipeHint && total > 1 && (
      <div className="mb-2.5 px-3 py-2 rounded-2xl flex items-center gap-2" style={{backgroundColor:C.brassSoft,border:`1px solid rgba(201,162,39,.24)`}}>
        <span className="text-sm">↔</span>
        <div className="flex-1 text-[10px] font-semibold" style={{color:C.textSecondary}}>Свайпните карточку влево или вправо, чтобы перейти к следующему делу.</div>
        <button type="button" onClick={() => { setShowSwipeHint(false); try { sessionStorage.setItem("key_workflow_swipe_hint_seen", "1"); } catch (_) {} }} className="kpress" aria-label="Скрыть подсказку"><X size={14} color={C.textTertiary}/></button>
      </div>
    )}
    <div className="flex items-center justify-between mb-3 px-1">
      <button type="button" onClick={()=>canGoRight&&onSwipe(index-1)} disabled={!canGoRight} aria-label="Предыдущая задача" className="flex items-center justify-center rounded-full kpress shrink-0" style={{width:26,height:26,backgroundColor:C.surfaceRaised,border:`1px solid ${C.border}`,opacity:canGoRight?1:0.35}}>
        <ChevronLeft size={14} color={C.textSecondary} />
      </button>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({length:Math.min(total,6)}).map((_,i)=><span key={i} className="rounded-full" style={{width:i===index?14:5,height:5,flex:"0 0 auto",backgroundColor:i===index?C.brass:C.border,transition:"width .22s cubic-bezier(.22,1,.36,1), background-color .22s ease"}} />)}
      </div>
      <button type="button" onClick={()=>canGoLeft&&onSwipe(index+1)} disabled={!canGoLeft} aria-label="Следующая задача" className="flex items-center justify-center rounded-full kpress shrink-0" style={{width:26,height:26,backgroundColor:C.surfaceRaised,border:`1px solid ${C.border}`,opacity:canGoLeft?1:0.35}}>
        <ChevronRight size={14} color={C.textSecondary} />
      </button>
    </div>
    <div
      onClick={()=>{ if(justSwiped.current){ justSwiped.current = false; return; } if(client){ onOpenClient?.(client.name); } else if(task){ onOpenTask(task.id); } }}
      role="button"
      tabIndex={0}
      onKeyDown={(e)=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); if(client){ onOpenClient?.(client.name); } else if(task){ onOpenTask(task.id); } } }}
      aria-label={client ? "Открыть карточку клиента" : task?.kind === "showing" ? "Открыть показ" : "Открыть задачу"}
      className="rounded-2xl p-3.5 kpress k-interactive-card"
      style={{background:`linear-gradient(135deg, ${C.surfaceRaised} 0%, rgba(34,39,54,.96) 58%, rgba(201,162,39,.035) 100%)`,border:`1px solid ${C.border}`}}
    >
      <div className="flex items-start gap-3">
        <div className="k-workflow-icon" style={{backgroundColor:task?.overdue?C.redSoft:C.brassSoft,border:`1px solid ${task?.overdue?C.red:C.brass}`,color:task?.overdue?C.red:C.brass}}>
          {isCall?<Phone size={18} strokeWidth={2}/>:<ListChecks size={18} strokeWidth={2}/>} 
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-base font-bold truncate" style={{color:C.textPrimary}}>{title}</div>
          <div className="text-xs mt-1" style={{color:task?.overdue?C.red:C.textSecondary}}>{detail}</div>
        </div>
        <ChevronRight size={16} color={C.textTertiary} className="shrink-0 mt-1" />
      </div>
      <div className="mt-3 pt-3" style={{borderTop:`1px solid ${C.hairline}`}}>
        <div className="text-[9px] uppercase tracking-wide" style={{color:C.textTertiary}}>Контекст</div>
        <div className="text-xs mt-1 leading-relaxed" style={{color:C.textSecondary}}>{task?.context || client?.nextAction?.text || task?.desc || "Нет дополнительного контекста"}</div>
        {client?.phone && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onCall?.(task || { client: client.name, contactPhone: client.phone, property: client?.needs?.district }); }}
            className="w-full mt-3 py-2.5 rounded-2xl text-xs font-bold kpress flex items-center justify-center gap-1.5"
            style={{backgroundColor:C.brassSoft,color:C.brass,border:`1px solid rgba(201,162,39,.35)`}}
          >
            <Phone size={13} /> Позвонить
          </button>
        )}
      </div>
    </div>
  </div>;
}
/* ---------------------------------- today / spine ---------------------------------- */

function TodayScreen({ todayCount, overdueCount, showingsCount, stalledCount, onJumpOverdue, onJumpClients, onJumpShowings, showingEvents, onCreateShowingFromSlot, onOpenClient, onOpenTask, onCall, workQueue, currentWork, workIndex, onToggleWorkMode, onAdvanceWork, onSwipeWork }) {
  const [statsOpen, setStatsOpen] = useState(false);
  return (
    <div>
      <div className="pt-1 pb-3">
        <div className="text-xs font-medium capitalize" style={{ color: C.textTertiary }}>{currentDateLabel()}</div>
        <div className="text-2xl font-bold tracking-tight mt-0.5" style={{ color: C.textPrimary }}>Сегодня</div>
      </div>

      <WorkFlowCard item={currentWork} index={Math.min(workIndex,Math.max(workQueue.length-1,0))} total={workQueue.length} onOpenTask={onOpenTask} onOpenClient={onOpenClient} onCall={onCall} onAdvance={onAdvanceWork} onSwipe={onSwipeWork} active={true} />
      <div className="rounded-3xl p-4 mb-4" style={{ background: `linear-gradient(145deg, rgba(201,162,39,.10) 0%, ${C.surface} 42%, rgba(91,141,239,.045) 100%)`, border: `1px solid ${C.border}`, boxShadow: "0 10px 26px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.03)" }}>
        <button type="button" onClick={() => setStatsOpen((v) => !v)} className="w-full flex items-center justify-between gap-3 kpress" aria-expanded={statsOpen} aria-label={statsOpen ? "Скрыть статистику" : "Показать статистику"}>
          <div className="text-left">
            <div className="text-[9px] uppercase tracking-wide font-bold" style={{ color: C.textTertiary }}>Сегодня</div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{todayCount} {todayCount === 1 ? "задача" : todayCount < 5 ? "задачи" : "задач"} осталось</div>
              {overdueCount > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: C.redSoft, color: C.red }}>{overdueCount} просрочено</span>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span onClick={(e) => { e.stopPropagation(); onToggleWorkMode(); }} role="button" tabIndex={0} className="px-3 py-2 rounded-2xl text-[10px] font-bold kpress flex items-center gap-1.5" style={{backgroundColor:C.surfaceRaised,color:C.textSecondary,border:`1px solid ${C.border}`}}><ListChecks size={12}/> Все задачи</span>
            <ChevronRight size={16} color={C.textTertiary} style={{ transform: statsOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 180ms ease" }} />
          </div>
        </button>
        {statsOpen && (
          <div className="grid grid-cols-3 gap-2 mt-3">
            {[
              {v:overdueCount,l:"просрочено",c:C.red,on:onJumpOverdue},
              {v:showingsCount,l:"показов",c:C.brass,on:onJumpShowings},
              {v:stalledCount,l:"нужно решить",c:stalledCount?C.red:C.green,on:onJumpClients},
            ].map((x,i)=>(
              <button key={i} type="button" onClick={x.on} className="kpress text-left rounded-2xl p-2.5" style={{backgroundColor:C.surfaceRaised,border:`1px solid ${C.border}`}}>
                <div className="text-lg font-bold leading-none" style={{color:x.c}}>{x.v}</div>
                <div className="text-[9px] mt-1 font-semibold" style={{color:C.textSecondary}}>{x.l}</div>
              </button>
            ))}
          </div>
        )}
      </div>
      <ShowingsWeekWidget events={showingEvents} onOpenClient={onOpenClient} onOpenTask={onOpenTask} onCall={onCall} onCreateShowingFromSlot={onCreateShowingFromSlot} />    </div>
  );
}
/* ---------------------------------- KPI rings (apple-watch style) ---------------------------------- */
function KPIRings({ data, size = 80 }) {
  const rings = [
    { key: "revenue", color: C.brass, p: kpiPct(data.revenue.value, data.revenue.target) },
    { key: "deals", color: C.blue, p: kpiPct(data.deals.value, data.deals.target) },
    { key: "bookings", color: C.green, p: kpiPct(data.bookings.value, data.bookings.target) },
  ];
  const cx = size / 2;
  const strokeW = Math.max(5, Math.round(size * 0.082));
  const gap = Math.max(2, Math.round(size * 0.035));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <g transform={`rotate(-90 ${cx} ${cx})`}>
          {rings.map((r, i) => {
            const radius = cx - strokeW / 2 - i * (strokeW + gap);
            const circumference = 2 * Math.PI * radius;
            const dash = circumference * r.p;
            return (
              <g key={r.key}>
                <circle cx={cx} cy={cx} r={radius} fill="none" stroke={C.surfaceRaised} strokeWidth={strokeW} />
                {dash > 0 && (
                  <circle
                    cx={cx}
                    cy={cx}
                    r={radius}
                    fill="none"
                    stroke={r.color}
                    strokeWidth={strokeW}
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
function KPIStatRow({ emoji, label, value, sub, last }) {
  return (
    <div className="flex items-center gap-3 py-2.5" style={{ borderBottom: last ? "none" : `1px solid ${C.hairline}` }}>
      <span className="text-lg leading-none shrink-0">{emoji}</span>
      <div className="flex-1 min-w-0">
        <div className="text-sm" style={{ color: C.textSecondary }}>{label}</div>
        {sub && <div className="text-[11px] mt-0.5" style={{ color: C.textTertiary }}>{sub}</div>}
      </div>
      <div className="text-sm font-bold shrink-0 text-right" style={{ color: C.textPrimary }}>{value}</div>
    </div>
  );
}
function GlobalSearchSheet({ items, onClose }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const results = query ? items.filter((x) => `${x.title} ${x.sub} ${x.type}`.toLowerCase().includes(query)).slice(0, 12) : items.slice(0, 8);
  return (
    <div className="absolute inset-0 flex items-start pt-16" style={{ zIndex: 40 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.65)" }} onClick={onClose} />
      <div className="relative w-full mx-3 rounded-3xl p-4 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, maxHeight: "78%", overflowY: "auto" }}>
        <div className="flex items-center gap-2 rounded-2xl px-3" style={{ height: 46, backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
          <Search size={17} color={C.textTertiary} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Клиент, телефон, задача, объект..." className="flex-1 bg-transparent outline-none text-sm" style={{ color: C.textPrimary }} />
          <button onClick={onClose} className="kpress -m-2 p-2 rounded-full" aria-label="Закрыть поиск"><X size={17} color={C.textTertiary} /></button>
        </div>
        <div className="flex items-center gap-2 mt-4 mb-2">
          <Filter size={13} color={C.textTertiary} />
          <span className="text-[10px] uppercase tracking-wide font-semibold" style={{ color: C.textTertiary }}>{query ? `${results.length} результатов` : "Быстрый поиск по CRM"}</span>
        </div>
        <div className="flex flex-col gap-2">
          {results.map((x) => (
            <button key={`${x.type}-${x.id}`} onClick={x.action} className="w-full text-left p-3 rounded-2xl kpress" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold px-2 py-1 rounded-full" style={{ color: C.brass, backgroundColor: C.brassSoft }}>{x.type}</span>
                <span className="text-sm font-semibold truncate" style={{ color: C.textPrimary }}>{x.title}</span>
                <ChevronRight size={14} color={C.textTertiary} className="ml-auto shrink-0" />
              </div>
              <div className="text-[11px] mt-1 truncate" style={{ color: C.textSecondary }}>{x.sub}</div>
            </button>
          ))}
          {results.length === 0 && <EmptyState text="Ничего не найдено. Попробуйте имя, телефон или название объекта." />}
        </div>
      </div>
    </div>
  );
}

function NotificationSheet({ notifications, onClose, onAction, onReadAll, onReschedule }) {
  return (
    <div className="absolute inset-0 flex items-start pt-16" style={{ zIndex: 40 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.65)" }} onClick={onClose} />
      <div className="relative w-full mx-3 rounded-3xl p-4 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, maxHeight: "72%", overflowY: "auto" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-base font-bold" style={{ color: C.textPrimary }}>Уведомления</div>
            <div className="text-[10px] mt-0.5" style={{ color: C.textTertiary }}>Только то, что требует внимания</div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onReadAll} className="text-[10px] font-bold px-2.5 py-1.5 rounded-xl kpress" style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}>Прочитать всё</button>
            <button onClick={onClose} className="kpress -m-2 p-2 rounded-full" aria-label="Закрыть уведомления"><X size={18} color={C.textTertiary} /></button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {notifications.map((n) => (
            <div key={n.id} className="w-full p-3 rounded-2xl" style={{ backgroundColor: n.unread ? C.brassSoft : C.surfaceRaised, border: `1px solid ${n.unread ? "rgba(201,162,39,.35)" : C.border}` }}>
              <button onClick={() => onAction(n)} className="w-full text-left kpress">
                <div className="flex items-start gap-2">
                  <span className="text-base">{n.kind === "call" ? "📞" : n.kind === "call-outcome" ? "📵" : n.kind === "conflict" ? "⚠️" : n.kind === "deadline-warning" ? "⏳" : n.kind === "task" ? "⏰" : "👤"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><span className="text-xs font-bold" style={{ color: C.textPrimary }}>{n.title}</span>{n.unread && <span className="rounded-full" style={{ width: 6, height: 6, backgroundColor: C.red }} />}</div>
                    <div className="text-[11px] mt-1" style={{ color: C.textSecondary }}>{n.text}</div>
                    <div className="text-[10px] font-bold mt-2" style={{ color: C.brass }}>{n.kind === "call" ? "Перезвонить →" : n.kind === "call-outcome" ? "Указать итог →" : n.kind === "deadline-warning" ? "Открыть задачу →" : n.kind === "task" ? "Открыть задачу →" : "Открыть клиента →"}</div>
                  </div>
                </div>
              </button>
              {(n.kind === "task" || n.kind === "deadline-warning") && onReschedule && (
                <button type="button" onClick={() => onReschedule(n)} className="w-full mt-2.5 pt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-bold kpress" style={{ borderTop: `1px solid ${C.hairline}`, color: C.brass }}>
                  <CalendarDays size={12} /> Перенести
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ScheduleCallSheet({ task, onClose, onSchedule }) {
  const tomorrowIso = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();
  const [date, setDate] = useState(tomorrowIso);
  const [time, setTime] = useState(task?.time && /^\d{2}:\d{2}$/.test(task.time) ? task.time : "10:00");
  const [picker, setPicker] = useState(null);
  return (
    <div className="absolute inset-0 flex items-end" style={{ zIndex: 50 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.68)", backdropFilter: "blur(5px)" }} onClick={onClose} />
      <div className="relative w-full rounded-t-[30px] p-5 pb-7 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, borderBottom: "none", boxShadow: "0 -24px 80px rgba(0,0,0,.5)" }}>
        <div className="mx-auto rounded-full mb-4" style={{ width: 38, height: 4, backgroundColor: C.border }} />
        <button type="button" onClick={onClose} className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center kpress" style={{ backgroundColor: C.surfaceRaised }}><X size={18} color={C.textTertiary} /></button>
        <div className="flex items-center gap-3 pr-10">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: C.brassSoft }}><CalendarDays size={20} color={C.brass} /></div>
          <div><div className="text-lg font-bold" style={{ color: C.textPrimary }}>Изменить время</div><div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{task?.contactName || task?.title}</div></div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-5">
          <button type="button" onClick={() => setPicker("date")} className="p-4 rounded-2xl text-left kpress" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
            <div className="flex items-center gap-2"><CalendarDays size={15} color={C.brass} /><span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: C.textTertiary }}>Дата</span></div>
            <div className="text-sm font-bold mt-2" style={{ color: C.textPrimary }}>{formatDateRu(date)}</div>
          </button>
          <button type="button" onClick={() => setPicker("time")} className="p-4 rounded-2xl text-left kpress" style={{ backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
            <div className="flex items-center gap-2"><AlarmClock size={15} color={C.brass} /><span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: C.textTertiary }}>Время</span></div>
            <div className="text-sm font-bold mt-2" style={{ color: C.textPrimary }}>{time}</div>
          </button>
        </div>

        <div className="rounded-2xl px-3.5 py-3 mt-3 flex items-center gap-2" style={{ backgroundColor: C.brassSoft, border: `1px solid rgba(201,162,39,.22)` }}>
          <Clock size={15} color={C.brass} />
          <div className="text-xs" style={{ color: C.textSecondary }}>"Выберите дату и время. CRM автоматически проверит пересечение и, для показов, обязательный 2-часовой буфер между показами."</div>
        </div>

        <button type="button" disabled={!date || !time} onClick={() => onSchedule(task.id, date, time)} className="w-full mt-4 flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold kpress" style={{ backgroundColor: date && time ? C.brass : C.surfaceRaised, color: date && time ? "#14171F" : C.textTertiary, border: `1px solid ${date && time ? C.brass : C.border}` }}><CalendarDays size={16} /> "Сохранить время"</button>

        {picker === "date" && <StyledDatePicker value={date} onChange={setDate} onClose={() => setPicker(null)} />}
        {picker === "time" && <StyledTimePicker value={time} onChange={setTime} onClose={() => setPicker(null)} />}
      </div>
    </div>
  );
}

/* ---------------------------------- quick shift shortcut (schedule conflicts) ---------------------------------- */

function KPISheet({ data, onClose }) {
  const revenuePct = Math.round(kpiPct(data.revenue.value, data.revenue.target) * 100);
  const leadsPct = Math.round(kpiPct(data.leads.value, data.leads.target) * 100);
  const showingsPct = Math.round(kpiPct(data.showings.value, data.showings.target) * 100);
  const bookingsPct = Math.round(kpiPct(data.bookings.value, data.bookings.target) * 100);
  const dealsPct = Math.round(kpiPct(data.deals.value, data.deals.target) * 100);
  const issuancesPct = Math.round(kpiPct(data.issuances.value, data.issuances.target) * 100);
  const profitMargin = data.revenue.value ? Math.round((data.profit.value / data.revenue.value) * 100) : 0;
  return (
    <div className="absolute inset-0 flex items-end" style={{ zIndex: 30 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.55)" }} onClick={onClose} />
      <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, borderBottom: "none", maxHeight: "85%", overflowY: "auto" }}>
        <div className="mx-auto rounded-full mb-4" style={{ width: 36, height: 4, backgroundColor: C.border }} />
        <button onClick={onClose} className="absolute top-2 right-2 p-2.5 rounded-full kpress" aria-label="Закрыть"><X size={18} color={C.textTertiary} /></button>
        <div className="flex items-center gap-3 mb-1">
          <KPIRings data={data} size={64} />
          <div>
            <div className="text-base font-bold" style={{ color: C.textPrimary }}>Выполнение плана</div>
            <div className="text-xs" style={{ color: C.textTertiary }}>{PLAN_PERIOD}</div>
          </div>
        </div>
        <div className="flex flex-col gap-0.5 mt-4">
          <KPIStatRow emoji="💰" label="Выручка" value={formatRUB(data.revenue.value)} sub={`план ${formatRUB(data.revenue.target)} · ${revenuePct}%`} />
          <KPIStatRow emoji="📈" label="Прибыль" value={formatRUB(data.profit.value)} sub={`маржа ${profitMargin}%`} />
          <KPIStatRow emoji="🎯" label="План" value={formatRUB(data.revenue.target)} sub={`цель на ${PLAN_PERIOD.toLowerCase()}`} />
          <KPIStatRow emoji="🧲" label="Лиды" value={String(data.leads.value)} sub={`план ${data.leads.target} · ${leadsPct}%`} />
          <KPIStatRow emoji="🏠" label="Показы" value={String(data.showings.value)} sub={`план ${data.showings.target} · ${showingsPct}%`} />
          <KPIStatRow emoji="📌" label="Брони" value={String(data.bookings.value)} sub={`план ${data.bookings.target} · ${bookingsPct}%`} />
          <KPIStatRow emoji="🤝" label="Сделки" value={String(data.deals.value)} sub={`план ${data.deals.target} · ${dealsPct}%`} />
          <KPIStatRow emoji="🔑" label="Выдачи" value={String(data.issuances.value)} sub={`план ${data.issuances.target} · ${issuancesPct}%`} last />
        </div>
      </div>
    </div>
  );
}
function CallsScreen({ calls, filter, setFilter, query, setQuery, onOpen, onDial, onCall }) {
  return (
    <div>
      <div className="flex items-center justify-between pt-1 pb-3">
        <div className="text-2xl font-bold tracking-tight" style={{ color: C.textPrimary }}>Звонки</div>
        <button onClick={onDial} className="flex items-center justify-center rounded-full kpress" style={{ width: 34, height: 34, backgroundColor: C.brass }}><Grid3x3 size={16} color="#14171F" strokeWidth={2.4} /></button>
      </div>
      <div className="flex items-center gap-2 rounded-2xl px-3 mb-3" style={{height:44, backgroundColor:C.surfaceRaised, border:`1px solid ${C.border}`}}>
        <Search size={15} color={C.textTertiary}/>
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Имя или телефон" className="flex-1 bg-transparent outline-none text-sm" style={{color:C.textPrimary}} />
        {query && <button onClick={()=>setQuery("")} className="kpress"><X size={15} color={C.textTertiary}/></button>}
      </div>
      <div className="flex gap-2 pb-4 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>Все</Chip>
        <Chip active={filter === "missed"} onClick={() => setFilter("missed")} color={C.red}>Пропущенные</Chip>
        <Chip active={filter === "incoming"} onClick={() => setFilter("incoming")}>Входящие</Chip>
        <Chip active={filter === "outgoing"} onClick={() => setFilter("outgoing")}>Исходящие</Chip>
      </div>
      <div className="flex flex-col gap-2">
        {calls.map((c) => (
          <div key={c.id} className="w-full p-3 rounded-2xl flex items-center gap-3 kcard" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
            <Avatar name={c.name} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate" style={{ color: C.textPrimary }}>{c.name}</div>
              <div className="text-xs truncate mt-0.5" style={{ color: C.textSecondary }}>{c.property}</div>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="text-xs font-mono" style={{ color: C.textTertiary }}>{c.time}</span>
              <div className="flex items-center gap-1.5"><button onClick={(e)=>{e.stopPropagation(); onOpen(c);}} className="kpress"><CallIcon direction={c.direction} missed={c.missed} size={14} /></button><button onClick={(e)=>{e.stopPropagation(); onCall?.(c);}} className="text-[10px] font-bold px-2 py-1 rounded-lg kpress" style={{backgroundColor:C.greenSoft,color:C.green}}>Позвонить</button></div>
            </div>
          </div>
        ))}
        {calls.length === 0 && <EmptyState text="Звонков с такими параметрами пока нет." icon={Phone} />}
      </div>
    </div>
  );
}

/* ---------------------------------- dialpad / in-call ---------------------------------- */
const DIAL_KEYS = [["1", ""], ["2", "ABC"], ["3", "DEF"], ["4", "GHI"], ["5", "JKL"], ["6", "MNO"], ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"], ["*", ""], ["0", "+"], ["#", ""]];
function Dialpad({ onClose, onCall }) {
  const [digits, setDigits] = useState("");
  return (
    <div className="absolute inset-0 flex flex-col" style={{ zIndex: 30, backgroundColor: C.bg }}>
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <span className="text-sm font-semibold" style={{ color: C.textPrimary }}>Набор номера</span>
        <button onClick={onClose} className="kpress -m-2 p-2 rounded-full" aria-label="Закрыть набор номера"><X size={20} color={C.textTertiary} /></button>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="text-3xl font-mono tracking-wider mb-10" style={{ color: C.textPrimary, minHeight: 40 }}>{formatDigits(digits) || <span style={{ color: C.textTertiary }}>Введите номер</span>}</div>
        <div className="grid grid-cols-3 gap-4">
          {DIAL_KEYS.map(([num, letters]) => (
            <button key={num} onClick={() => setDigits((d) => d + num)} className="flex flex-col items-center justify-center rounded-full active:opacity-70 kpress" style={{ width: 68, height: 68, backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }}>
              <span className="text-xl font-semibold" style={{ color: C.textPrimary }}>{num}</span>
              {letters && <span className="text-xs" style={{ color: C.textTertiary, letterSpacing: 1 }}>{letters}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-6 mt-10">
          <div style={{ width: 44 }} />
          <button onClick={() => digits && onCall(digits)} disabled={!digits} className="flex items-center justify-center rounded-full kpress" style={{ width: 64, height: 64, backgroundColor: digits ? C.green : C.surfaceRaised }}><PhoneCall size={26} color={digits ? "#0F1219" : C.textTertiary} /></button>
          <button onClick={() => setDigits((d) => d.slice(0, -1))} className="flex items-center justify-center kpress" style={{ width: 44, height: 44, opacity: digits ? 1 : 0.3 }}><Delete size={22} color={C.textSecondary} /></button>
        </div>
      </div>
    </div>
  );
}
function InCallScreen({ call, onEnd }) {
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const mm = Math.floor(call.seconds / 60);
  const ss = call.seconds % 60;
  const isWarning = call.seconds >= 20;
  return (
    <div className="absolute inset-0 flex flex-col items-center overflow-y-auto" style={{ zIndex: 40, background: "radial-gradient(circle at 50% 20%, rgba(79,169,125,.13), transparent 30%), radial-gradient(circle at 50% 72%, rgba(91,141,239,.08), transparent 32%), #090C12", paddingTop: 48, paddingBottom: 24 }}>
      <div className="absolute inset-x-0 top-0 h-40 pointer-events-none" style={{background:"linear-gradient(180deg, rgba(255,255,255,.045), transparent)", opacity:.7}}/>

      {/* верхний блок: статус, аватар, имя, телефон, объект — обычный поток, ничего не перекрывается */}
      <div className="relative z-10 text-[10px] font-bold uppercase tracking-[.22em]" style={{ color: isWarning ? C.brass : C.green }}>{isWarning ? "Ожидание ответа" : "Соединение"}</div>
      <div className="relative mt-5 shrink-0 k-call-orb">
        <div className="absolute inset-[-12px] rounded-full" style={{border:`1px solid ${isWarning ? "rgba(201,162,39,.22)" : "rgba(79,169,125,.22)"}`}}/>
        <div className="absolute inset-[-24px] rounded-full" style={{border:"1px solid rgba(255,255,255,.045)"}}/>
        <div className="relative flex items-center justify-center rounded-full" style={{width:96,height:96,background:"linear-gradient(145deg, rgba(255,255,255,.14), rgba(255,255,255,.035))",border:"1px solid rgba(255,255,255,.13)",boxShadow:"0 20px 70px rgba(0,0,0,.48), inset 0 1px 0 rgba(255,255,255,.16)",backdropFilter:"blur(22px)"}}>
          <Avatar name={call.name} size={72} />
        </div>
      </div>
      <div className="relative z-10 text-2xl font-bold tracking-tight mt-5 px-6 text-center leading-tight" style={{ color: C.textPrimary }}>{call.name}</div>
      <div className="relative z-10 text-sm font-mono mt-1" style={{ color: C.textSecondary }}>{call.phone}</div>
      {call.property && (
        <div className="relative z-10 flex items-center gap-1.5 text-xs mt-3 px-3 py-1.5 rounded-full max-w-[85%]" style={{ color: C.textTertiary, background:"rgba(255,255,255,.045)", border:"1px solid rgba(255,255,255,.06)" }}>
          <MapPin size={11} className="shrink-0" />
          <span className="truncate">{call.property}</span>
        </div>
      )}

      {/* таймер и статус — под объектом, с собственным отступом, чтобы не наезжать на кнопки ниже */}
      <div className="relative z-10 text-[28px] font-mono font-semibold tracking-tight mt-6" style={{ color: C.textPrimary }}>{pad(mm)}:{pad(ss)}</div>
      <div className="relative z-10 text-[10px] mt-1" style={{color:C.textTertiary}}>Вызов идёт</div>

      {/* гибкий отступ: сжимается на маленьких экранах, но никогда не даёт контенту наложиться */}
      <div className="flex-1 shrink-0" style={{ minHeight: 16 }} />

      {/* нижний блок в обычном потоке: всегда ниже верхнего контента, без absolute/overlap */}
      <div className="relative z-20 flex items-center justify-center gap-7 shrink-0 mb-6">
        <CallControl icon={muted ? MicOff : Mic} active={muted} onClick={() => setMuted((m) => !m)} label="Микрофон" />
        <CallControl icon={Volume2} active={speaker} onClick={() => setSpeaker((s) => !s)} label="Динамик" />
      </div>
      <button onClick={onEnd} aria-label="Положить трубку" className="relative z-30 shrink-0 flex items-center justify-center gap-3 rounded-full kpress" style={{ width: 232, height: 64, background:"linear-gradient(145deg, #FF5B52, #D92F2A)", color:"#fff", border:"1px solid rgba(255,255,255,.30)", boxShadow:"0 18px 42px rgba(217,47,42,.42), 0 0 0 8px rgba(255,91,82,.07), inset 0 1px 0 rgba(255,255,255,.28)"}}>
        <PhoneOff size={26} color="#fff" strokeWidth={2.6} />
        <span className="text-base font-bold">Положить трубку</span>
      </button>
    </div>
  );
}
function CallControl({ icon: Icon, active, onClick, label }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2 kpress">
      <div className="flex items-center justify-center rounded-full kpress" style={{ width: 54, height: 54, backgroundColor: active ? C.textPrimary : C.surfaceRaised, border: `1px solid ${C.border}` }}><Icon size={20} color={active ? "#0F1219" : C.textSecondary} /></div>
      <span className="text-xs" style={{ color: C.textTertiary }}>{label}</span>
    </button>
  );
}

/* ---------------------------------- tasks screen ---------------------------------- */
function TaskRow({ t, onOpen, onToggleDone, onReschedule, showDate = true }) {
  return (
    <div className="w-full p-2.5 rounded-2xl flex items-center gap-2.5" style={{ backgroundColor: t.overdue && !t.done ? C.redSoft : C.surface, border: `1px solid ${t.overdue && !t.done ? C.red : C.border}` }}>
      <button onClick={() => onToggleDone(t.id)} className="flex items-center justify-center rounded-full shrink-0 kpress" style={{ width: 20, height: 20, border: `1.5px solid ${t.done ? C.green : C.textTertiary}`, backgroundColor: t.done ? C.green : "transparent" }}>
        {t.done && <Check size={12} color="#0F1219" strokeWidth={3} />}
      </button>
      <button onClick={() => onOpen(t)} className="flex-1 min-w-0 text-left active:opacity-70 kpress">
        <div className="text-sm font-semibold truncate" style={{ color: t.done ? C.textTertiary : C.textPrimary, textDecoration: t.done ? "line-through" : "none" }}>{t.title}</div>
        <div className="text-[11px] truncate flex items-center gap-1 mt-0.5" style={{ color: C.textSecondary }}><MapPin size={10} /> {t.property || "Без адреса"}</div>
      </button>
      <div className="text-right shrink-0">
        {showDate ? (
          <>
            <div className="text-[10px] font-semibold" style={{color:t.overdue&&!t.done?C.red:C.textSecondary}}>{t.date || (t.day === "today" ? "Сегодня" : t.day === "tomorrow" ? "Завтра" : t.day === "yesterday" ? "Вчера" : "Без даты")}</div>
            <div className="text-[10px]" style={{color:C.textTertiary}}>{t.time || "—"}</div>
          </>
        ) : (
          <div className="text-xs font-bold" style={{color:t.overdue&&!t.done?C.red:C.textPrimary}}>{t.time || "—"}</div>
        )}
      </div>
      {t.overdue && !t.done && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onReschedule?.(t.id); }} className="flex items-center gap-1 shrink-0 px-2.5 py-1.5 rounded-full text-[10px] font-bold kpress" style={{ backgroundColor: C.surface, color: C.red, border: `1px solid ${C.red}` }} aria-label="Перенести задачу">
          <CalendarDays size={11} /> Перенести
        </button>
      )}
    </div>
  );
}
function TaskGroup({ title, color, tasks, onOpen, onToggleDone, onReschedule, showDate, collapsible, collapsed, onToggleCollapse }) {
  if (!tasks.length) return null;
  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={collapsible ? onToggleCollapse : undefined}
        className="w-full flex items-center justify-between px-1 pb-1.5"
        style={{ cursor: collapsible ? "pointer" : "default" }}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: color || C.textTertiary }}>{title}</span>
          <span className="text-[10px]" style={{ color: C.textTertiary }}>{tasks.length}</span>
        </div>
        {collapsible && <ChevronRight size={14} color={C.textTertiary} style={{ transform: collapsed ? "rotate(0deg)" : "rotate(90deg)", transition: "transform 150ms ease" }} />}
      </button>
      {!collapsed && (
        <div className="flex flex-col gap-1.5">
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={showDate} />
          ))}
        </div>
      )}
    </div>
  );
}
function TasksScreen({ tasks, filter, setFilter, onOpen, onToggleDone, onAdd, onReschedule }) {
  const [showDone, setShowDone] = useState(false);
  const grouped = filter === "all";
  const buckets = useMemo(() => {
    if (!grouped) return null;
    const b = { overdue: [], today: [], tomorrow: [], later: [], done: [] };
    tasks.forEach((t) => {
      if (t.done) b.done.push(t);
      else if (t.overdue) b.overdue.push(t);
      else if (t.day === "today") b.today.push(t);
      else if (t.day === "tomorrow") b.tomorrow.push(t);
      else b.later.push(t);
    });
    return b;
  }, [tasks, grouped]);
  return (
    <div>
      <div className="flex items-center justify-between pt-1 pb-2">
        <div>
          <div className="text-lg font-bold tracking-tight" style={{ color: C.textPrimary }}>Задачи</div>
          <div className="text-[10px] mt-0.5" style={{ color: C.textTertiary }}>Полный реестр. Главный рабочий план — на вкладке Сегодня.</div>
        </div>
        <AddButton onClick={onAdd} />
      </div>
      <div className="flex gap-1.5 pb-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>Все</Chip>
        <Chip active={filter === "today"} onClick={() => setFilter("today")}>Сегодня</Chip>
        <Chip active={filter === "week"} onClick={() => setFilter("week")}>На неделе</Chip>
        <Chip active={filter === "overdue"} onClick={() => setFilter("overdue")} color={C.red}>Просрочено</Chip>
        <Chip active={filter === "done"} onClick={() => setFilter("done")} color={C.green}>Выполнено</Chip>
      </div>
      {grouped ? (
        <div>
          <TaskGroup title="Просрочено" color={C.red} tasks={buckets.overdue} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={true} />
          <TaskGroup title="Сегодня" color={C.brass} tasks={buckets.today} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={false} />
          <TaskGroup title="Завтра" tasks={buckets.tomorrow} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={false} />
          <TaskGroup title="Позже" tasks={buckets.later} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={true} />
          <TaskGroup title="Выполнено" color={C.green} tasks={buckets.done} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={true} collapsible collapsed={!showDone} onToggleCollapse={() => setShowDone((v) => !v)} />
          {tasks.length === 0 && <EmptyState text="Задач нет." icon={ListChecks} />}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} onOpen={onOpen} onToggleDone={onToggleDone} onReschedule={onReschedule} showDate={filter !== "today"} />
          ))}
          {tasks.length === 0 && <EmptyState text="Задач по этому фильтру нет." icon={ListChecks} />}
        </div>
      )}
    </div>
  );
}
function ClientsScreen({ clients, filter, setFilter, activeClientsCount, query, setQuery, onOpen, onAdd, onCall, onMessage, calls, leadNowMs = Date.now() }) {
  return (
    <div>
      <div className="flex items-center justify-between pt-1 pb-1">
        <div>
          <div className="text-xs font-medium" style={{ color: C.textTertiary }}>{activeClientsCount} активных клиентов</div>
          <div className="text-2xl font-bold tracking-tight mt-0.5" style={{ color: C.textPrimary }}>Клиенты</div>
        </div>
        <AddButton onClick={onAdd} />
      </div>
      <div className="flex items-center gap-2 rounded-2xl px-3 mt-3 mb-1" style={{height:44, backgroundColor:C.surfaceRaised, border:`1px solid ${C.border}`}}>
        <Search size={15} color={C.textTertiary}/>
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Имя или телефон" className="flex-1 bg-transparent outline-none text-sm" style={{color:C.textPrimary}} />
        {query && <button type="button" onClick={()=>setQuery("")} className="kpress"><X size={15} color={C.textTertiary}/></button>}
      </div>
      <div className="flex gap-2 py-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>Все</Chip>
        <Chip active={filter === "showings"} onClick={() => setFilter("showings")}>Показы</Chip>
      </div>
      <div className="flex flex-col gap-3 pb-2">
        {clients.map((c) => (
          <ClientCard key={c.id} client={c} leadNowMs={leadNowMs} onOpen={() => onOpen(c)} onCall={onCall} onMessage={onMessage} latestCall={calls?.filter(x => digitsOnly(x.phone).slice(-10) === digitsOnly(c.phone).slice(-10)).sort((a,b)=>timeToMinutes(b.time)-timeToMinutes(a.time))[0]} />
        ))}
        {clients.length === 0 && (
          <div className="text-center text-sm py-10" style={{ color: C.textTertiary }}>Нет клиентов в этой категории</div>
        )}
      </div>
    </div>
  );
}
function ClientCard({ client, leadNowMs = Date.now(), onOpen, onCall, onMessage }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      className="p-3.5 rounded-3xl kcard k-interactive-card"
      style={{
        background: `linear-gradient(145deg, ${C.surfaceRaised} 0%, ${C.surface} 58%, rgba(201,162,39,.045) 100%)`,
        border: `1px solid ${C.border}`,
        boxShadow: "0 10px 26px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.035)"
      }}
    >
      <div className="w-full text-left">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={client.name} size={34} />
            <span className="text-[15px] font-bold truncate" style={{ color: C.textPrimary }}>{client.name}</span>
          </div>
          {client.leadContext?.status && [KEY_LEAD_STATUSES.NEW, KEY_LEAD_STATUSES.ESCALATED].includes(client.leadContext.status) && (
            <span className="shrink-0 rounded-full px-2 py-1 text-[9px] font-bold" style={{background:keyLeadSLAState(client.leadContext, leadNowMs).status === "breached" ? C.redSoft : C.brassSoft,color:keyLeadSLAState(client.leadContext, leadNowMs).status === "breached" ? C.red : C.brass}}>Лид</span>
          )}
        </div>
        {client.leadContext?.status && [KEY_LEAD_STATUSES.NEW, KEY_LEAD_STATUSES.ESCALATED].includes(client.leadContext.status) ? (
          <div className="text-xs mt-2 font-bold" style={{color:keyLeadSLAState(client.leadContext, leadNowMs).status === "breached" ? C.red : C.brass}}>{keyFormatLeadSLA(client.leadContext, leadNowMs)}</div>
        ) : (
          <div className="text-xs mt-2 font-semibold" style={{color:C.textSecondary}}>{client.nextAction?.text || "Работа с клиентом продолжается"}</div>
        )}
      </div>
      <div className="mt-3 pt-3 flex items-center gap-2" style={{ borderTop: `1px solid ${C.hairline}` }}>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] uppercase tracking-[.12em] font-semibold" style={{ color: C.textTertiary }}>Следующий шаг</div>
          <div className="text-sm font-semibold truncate mt-0.5" style={{ color: C.textPrimary }}>{client.nextAction?.text || "Ничего не требует внимания"}</div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onCall?.(client); }} className="flex items-center justify-center rounded-full kpress k-icon-button" style={{ width: 44, height: 44, background: `linear-gradient(145deg, rgba(79,169,125,.28), rgba(79,169,125,.10))`, color: C.green, border: `1px solid ${C.green}55` }} title="Позвонить" aria-label={`Позвонить ${client.name}`}><Phone size={17} /></button>
        <button onClick={(e) => { e.stopPropagation(); onMessage?.(client); }} className="flex items-center justify-center rounded-full kpress k-icon-button" style={{ width: 44, height: 44, background: `linear-gradient(145deg, rgba(91,141,239,.28), rgba(91,141,239,.10))`, color: C.blue, border: `1px solid ${C.blue}55` }} title="Написать" aria-label={`Написать ${client.name}`}><MessageCircle size={17} /></button>
        <button onClick={(e) => { e.stopPropagation(); onOpen(); }} className="flex items-center justify-center rounded-full kpress k-icon-button" style={{ width: 44, height: 44, background: `linear-gradient(145deg, rgba(201,162,39,.30), rgba(201,162,39,.10))`, color: C.brass, border: `1px solid ${C.brass}70` }} title="Открыть карточку" aria-label={`Открыть карточку ${client.name}`}><FileText size={17} /></button>
      </div>
    </div>
  );
}

/* ---------------------------------- client history ---------------------------------- */
function ClientDetailsSheet({ client, calls, leadNowMs = Date.now(), onClose, onEdit, onCall, onMessage, onAI, onTransaction }) {
  if (!client) return null;
  const clientCalls = (calls || []).filter((c) => digitsOnly(c.phone).slice(-10) === digitsOnly(client.phone).slice(-10));
  const needs = client.needs || {};
  const next = client.nextAction;
  const lead = client.leadContext || client.marketingContext || null;
  const leadSummary = keyLeadContextSummary(client);
  const leadSlaText = lead ? keyFormatLeadSLA(lead, leadNowMs) : "";
  const events = [
    ...clientCalls.map((c) => ({ id:c.id, date:c.date || "Сегодня", time:c.time || "", title:c.missed ? "Пропущенный звонок" : c.direction === "incoming" ? "Входящий звонок" : "Исходящий звонок", note:c.note || "" })),
    ...(client.interactionHistory || []).map((h) => ({ id:h.id, date:h.date || "Сегодня", time:h.time || "", title:h.result || "Контакт", note:h.comment || "" })),
  ].sort((a,b)=>String(b.date+b.time).localeCompare(String(a.date+a.time),"ru"));
  return <div className="absolute inset-0 flex items-end" style={{zIndex:30}}>
    <div className="absolute inset-0" style={{backgroundColor:"rgba(0,0,0,.58)"}} onClick={onClose}/>
    <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{backgroundColor:C.surface,border:`1px solid ${C.border}`,borderBottom:"none",maxHeight:"92%",overflowY:"auto"}}>
      <div className="mx-auto rounded-full mb-4" style={{width:36,height:4,backgroundColor:C.border}}/>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0"><Avatar name={client.name} size={42}/><div className="min-w-0"><div className="text-base font-bold truncate" style={{color:C.textPrimary}}>{client.name}</div><div className="text-xs mt-0.5" style={{color:C.textSecondary}}>{client.phone}</div></div></div>
        <button onClick={onClose} className="p-2 kpress"><X size={18} color={C.textTertiary}/></button>
      </div>

      <div className="flex gap-2 mt-4">
        <button onClick={()=>onCall(client)} className="flex-1 py-3 rounded-2xl text-xs font-bold kpress" style={{background:C.greenSoft,color:C.green,border:`1px solid ${C.green}45`}}><Phone size={14} className="inline mr-1.5"/>Позвонить</button>
        <button onClick={()=>onMessage(client)} className="flex-1 py-3 rounded-2xl text-xs font-bold kpress" style={{background:C.blueSoft,color:C.blue,border:`1px solid ${C.blue}45`}}><MessageCircle size={14} className="inline mr-1.5"/>Написать</button>
        <button onClick={onEdit} className="px-4 py-3 rounded-2xl text-xs font-bold kpress" style={{background:C.surfaceRaised,color:C.textSecondary,border:`1px solid ${C.border}`}}>Изменить</button>
      </div>

      <div className="rounded-2xl p-4 mt-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
        <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>Сейчас</div>
        <div className="text-base font-bold mt-1" style={{color:C.textPrimary}}>{next?.text || "Ничего не требует внимания"}</div>
        <div className="text-[11px] mt-1" style={{color:C.textSecondary}}>{next?.date ? `${formatDateRu(next.date)}${next.time ? ` · ${next.time}` : ""}` : "KEY продолжает работу по клиенту"}</div>
      </div>
      {lead && (
        <div className="rounded-2xl p-4 mt-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>Маркетинговый контекст</div>
            {leadSlaText && <div className="text-[10px] font-bold" style={{color:leadSlaText.startsWith("SLA") ? C.red : C.brass}}>{leadSlaText}</div>}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {[
              ["Источник", leadSummary.source],
              ["Оффер", leadSummary.offer],
              ["Кампания", leadSummary.campaign],
              ["Посыл", leadSummary.hook],
              ["Посадочная", leadSummary.landing],
              ["Объект / ЖК", leadSummary.property],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl p-3" style={{background:C.surface,border:`1px solid ${C.hairline}`}}>
                <div className="text-[9px]" style={{color:C.textTertiary}}>{label}</div>
                <div className="text-xs font-semibold mt-1" style={{color:value !== "—" ? C.textPrimary : C.textTertiary}}>{value || "—"}</div>
              </div>
            ))}
          </div>
          <div className="text-[10px] mt-3" style={{color:C.textTertiary}}>Ответственный: {lead.assignedAgentName || client.ownerName || "—"}</div>
        </div>
      )}
      {next && ["booking","documents","mortgage","signing","deal"].includes(next.type) && <button onClick={()=>onTransaction?.({ type: next.type })} className="w-full mt-3 py-3.5 rounded-2xl text-sm font-bold kpress" style={{background:C.brass,color:"#14171F"}}>Открыть текущую работу</button>}

      <div className="text-xs font-semibold mt-5 mb-2 uppercase tracking-wide" style={{color:C.textTertiary}}>Контекст клиента</div>
      <div className="grid grid-cols-2 gap-2">
        {[['Бюджет',needs.budgetMax || needs.budget],['Комнаты',needs.rooms],['Район',needs.district],['Срок',needs.timeframe],['Тип недвижимости',needs.propertyType],['Площадь',needs.area],['Важно',needs.mustHave],['Не подходит',needs.dealbreakers]].map(([label,value])=><div key={label} className="rounded-xl p-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}><div className="text-[9px]" style={{color:C.textTertiary}}>{label}</div><div className="text-xs font-semibold mt-1" style={{color:value?C.textPrimary:C.textTertiary}}>{value || "Пока неизвестно"}</div></div>)}
      </div>
      {needs.semanticContext?.summary && <div className="rounded-xl p-3 mt-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}><div className="text-[9px] font-bold uppercase tracking-wide" style={{color:C.textTertiary}}>Из последнего контакта</div><div className="text-xs mt-1 leading-relaxed" style={{color:C.textPrimary}}>{needs.semanticContext.summary}</div>{Array.isArray(needs.semanticContext.pending) && needs.semanticContext.pending.length > 0 && <div className="text-[10px] mt-2 leading-relaxed" style={{color:C.brass}}>Требуют сопоставления с текущими данными: {needs.semanticContext.pending.map((item) => `${item.label || item.field}: ${item.value}`).join(" · ")}</div>}</div>}
      <div className="text-[10px] mt-2" style={{color:C.textTertiary}}>Недостающие факты KEY собирает постепенно из следующих контактов.</div>

      <div className="text-xs font-semibold mt-5 mb-2 uppercase tracking-wide" style={{color:C.textTertiary}}>История</div>
      <div className="flex flex-col gap-2">
        {events.length ? events.slice(0,8).map((e)=><div key={e.id} className="rounded-xl p-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}><div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold" style={{color:C.textPrimary}}>{e.title}</div><div className="text-[9px]" style={{color:C.textTertiary}}>{e.date} {e.time}</div></div>{e.note&&<div className="text-[10px] mt-1 leading-relaxed" style={{color:C.textSecondary}}>{e.note}</div>}</div>) : <div className="text-xs py-4" style={{color:C.textTertiary}}>История пока пуста.</div>}
      </div>
      {onAI && <button onClick={()=>onAI(client)} className="w-full mt-4 py-3 rounded-2xl text-xs font-bold kpress" style={{background:C.surfaceRaised,color:C.textSecondary,border:`1px solid ${C.border}`}}><Sparkles size={14} className="inline mr-1.5"/>Посмотреть со стороны</button>}
    </div>
  </div>;
}

function ClientFormSheet({ mode, client, onClose, onSave, onCreate, onCall }) {
  const isCreate = mode === "create";
  const src = client || {
    name: "", phone: "", potentialMin: "", potentialMax: "",
    needs: { rooms: "", timeframe: "", mortgage: false, district: "", mustHave: "", dealbreakers: "" },
  };
  const [name, setName] = useState(src.name);
  const [phone, setPhone] = useState(src.phone || "");
  const initialPotential = Number(src.potentialMax || src.potentialMin || 10) || 10;
  const [potential, ] = useState(Math.min(50, Math.max(1, initialPotential)));
  const [rooms, setRooms] = useState(src.needs?.rooms || "");
  const [timeframe, setTimeframe] = useState(src.needs?.timeframe || "");
  const [mortgage, setMortgage] = useState(!!src.needs?.mortgage);
  const [district, setDistrict] = useState(src.needs?.district || "");
  const [mustHave, setMustHave] = useState(src.needs?.mustHave || "");
  const [dealbreakers, setDealbreakers] = useState(src.needs?.dealbreakers || "");
  const ready = name.trim().length > 0;

  function buildData() {
    return {
      name: name.trim(),
      phone: phone.trim(),
      potentialMin: Number(potential),
      potentialMax: Number(potential),
      needs: {
        ...(src.needs || {}),
        rooms: rooms.trim(),
        timeframe: timeframe.trim(),
        mortgage,
        district: district.trim(),
        mustHave: mustHave.trim(),
        dealbreakers: dealbreakers.trim(),
      },
    };
  }

  return (
    <div className="absolute inset-0 flex items-end" style={{ zIndex: 30 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.55)" }} onClick={onClose} />
      <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, borderBottom: "none", maxHeight: "90%", overflowY: "auto" }}>
        <div className="mx-auto rounded-full mb-4" style={{ width: 36, height: 4, backgroundColor: C.border }} />
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={name || "?"} size={38} />
            <div className="text-xs font-medium" style={{ color: C.textTertiary }}>{isCreate ? "Новый клиент" : "Данные клиента"}</div>
          </div>
          {!isCreate && phone && (
            <button onClick={() => onCall(src)} className="flex items-center justify-center rounded-full kpress shrink-0" style={{ width: 36, height: 36, backgroundColor: C.blueSoft }}>
              <Phone size={16} color={C.blue} />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <FieldInput label="Имя клиента" placeholder="Имя Фамилия" value={name} onChange={(e) => setName(e.target.value)} />
          <FieldInput label="Телефон" placeholder="+7 900 000-00-00" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>

        <div className="text-xs font-semibold mt-5 mb-2 uppercase tracking-wide" style={{ color: C.textTertiary }}>Контекст потребности</div>
        <div className="text-[10px] mb-3 leading-relaxed" style={{ color: C.textTertiary }}>Заполняйте только то, что уже известно. KEY продолжит собирать недостающий контекст в работе с клиентом.</div>
        <div className="flex flex-col gap-3">
          <div>
            <div className="text-xs mb-2" style={{ color: C.textTertiary }}>Комнатность</div>
            <div className="flex gap-2 flex-wrap">
              {ROOM_OPTIONS.map(option => <Chip key={option} active={rooms === option} onClick={() => setRooms(option)}>{option}</Chip>)}
            </div>
          </div>
          <FieldInput label="Район" placeholder="Например, центр" value={district} onChange={(e) => setDistrict(e.target.value)} />
          <FieldInput label="Что важно" placeholder="Обязательные условия" value={mustHave} onChange={(e) => setMustHave(e.target.value)} />
          <FieldInput label="Что не подходит" placeholder="Стоп-факторы" value={dealbreakers} onChange={(e) => setDealbreakers(e.target.value)} />
          <FieldInput label="Срок" placeholder="Например, в течение 2 месяцев" value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
          <label className="flex items-center justify-between rounded-2xl px-4 py-3" style={{backgroundColor:C.surfaceRaised,border:`1px solid ${C.border}`}}>
            <span className="text-sm" style={{color:C.textSecondary}}>Нужна ипотека</span>
            <input type="checkbox" checked={mortgage} onChange={(e)=>setMortgage(e.target.checked)} />
          </label>
        </div>

        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl text-xs font-semibold" style={{ backgroundColor:C.surfaceRaised,color:C.textSecondary,border:`1px solid ${C.border}` }}>Отмена</button>
          <button disabled={!ready} onClick={() => { const data = buildData(); if (isCreate) onCreate(data); else onSave(data); }} className="flex-1 py-3 rounded-2xl text-xs font-bold disabled:opacity-40" style={{ backgroundColor:C.blue,color:"white" }}>
            {isCreate ? "Создать клиента" : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailSheet({ sheet, onClose, conflicted, onToggleDone, onReschedule, onFollowUp, onCall, onScheduleCall, onShift, onTransaction }) {
  const { type, data } = sheet;
  const [closing, setClosing] = useState(false);

  function closeWithAnimation() {
    if (closing) return;
    setClosing(true);
    setTimeout(() => onClose(), 320);
  }

  return (
    <div className="absolute inset-0 flex items-start justify-center pt-3 sm:pt-6" style={{ zIndex: 30 }}>
      <div
        className={`absolute inset-0 k-detail-overlay ${closing ? "k-detail-closing" : ""}`}
        style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
        onClick={closeWithAnimation}
      />
      <div
        className={`relative w-full max-w-md rounded-3xl p-5 pb-8 ksheet k-detail-sheet ${closing ? "k-detail-closing" : ""}`}
        style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, boxShadow: "0 24px 70px rgba(0,0,0,.48)", maxHeight: "calc(100% - 24px)", overflowY: "auto" }}
      >
        <div className="mx-auto rounded-full mb-4" style={{ width: 36, height: 4, backgroundColor: C.border }} />
        <button
          type="button"
          onClick={closeWithAnimation}
          className="kpress k-detail-close"
          style={{ position: "absolute", top: 14, right: 14, left: "auto", zIndex: 20 }}
          aria-label="Закрыть задачу"
        >
          <X size={21} strokeWidth={2.2} color={C.textPrimary} />
        </button>
        {type === "call" ? (
          <div>
            <div className="flex items-center gap-3 mb-4">
              <Avatar name={data.name} size={44} />
              <div><div className="text-base font-bold" style={{ color: C.textPrimary }}>{data.name}</div><div className="text-xs font-mono" style={{ color: C.textSecondary }}>{data.phone}</div></div>
            </div>
            <InfoRow icon={MapPin} label="Объект" value={data.property} />
            <InfoRow icon={Clock} label="Время звонка" value={data.time + (data.duration ? " · " + data.duration : "")} />
            <InfoRow icon={Phone} label="Статус" value={data.missed ? "Пропущенный" : data.direction === "incoming" ? "Входящий" : "Исходящий"} valueColor={data.missed ? C.red : C.textPrimary} />
            {data.note && <div className="mt-3 p-3 rounded-2xl text-sm" style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}>{data.note}</div>}
            <div className="flex gap-2 mt-5">
              <SheetButton label="Перезвонить" icon={Phone} primary onClick={() => onCall(data)} />
              <SheetButton label="Задача по звонку" icon={ListChecks} onClick={() => onFollowUp(data)} />
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 mb-1">{(data.overdue || conflicted) && <AlertTriangle size={16} color={C.red} />}<div className="text-base font-bold" style={{ color: C.textPrimary }}>{data.title}</div></div>
            <div className="text-xs font-medium mb-4" style={{ color: PRIORITY_COLOR[data.priority] }}>Приоритет: {PRIORITY_LABEL[data.priority]}</div>
            <InfoRow icon={MapPin} label="Объект" value={data.property} />
            <InfoRow icon={Clock} label="Срок" value={data.overdue ? "Вчера, " + data.time : data.time + " · " + (data.day === "today" ? "сегодня" : data.day === "tomorrow" ? "завтра" : data.day)} valueColor={data.overdue ? C.red : C.textPrimary} />
            <InfoRow icon={Users} label="Исполнитель" value={data.assignee} />
            {data.desc && <div className="mt-3 p-3 rounded-2xl text-sm" style={{ backgroundColor: C.surfaceRaised, color: C.textSecondary }}>{data.desc}</div>}
            <div className="mt-5">
              {data.callId && (
                <div className="w-full mb-3 px-3.5 py-3 rounded-2xl flex items-center gap-2" style={{backgroundColor:C.redSoft,color:C.red,border:`1px solid rgba(226,93,93,.18)`}}><AlertTriangle size={15}/><span className="text-[11px] font-bold">Просроченный звонок · действие обязательно</span></div>
              )}

              <div className="flex flex-col gap-2.5">
                {data.callId ? (
                  <>
                    <SheetButton label="Позвонить" icon={PhoneCall} primary onClick={() => onCall({ name: data.contactName || data.title.replace(/^Перезвонить: /, ""), phone: data.contactPhone || "", property: data.property, taskId: data.id })} />
                    <SheetButton label="Изменить время" icon={CalendarDays} onClick={() => onScheduleCall(data)} />
                  </>
                ) : data.kind === "showing_schedule" ? (
                  <>
                    {!data.done && <SheetButton label="Назначить показ" icon={CalendarDays} primary onClick={() => onScheduleCall(data)} />}
                  </>
                ) : data.transactionEvent ? (
                  <>
                    {!data.done && <SheetButton label="Зафиксировать результат" icon={Check} primary onClick={() => onTransaction?.(data)} />}
                    {data.done && <div className="text-xs text-center py-2" style={{color:C.textTertiary}}>Событие уже зафиксировано</div>}
                  </>
                ) : (
                  <>
                    {!data.done && (
                      <SheetButton label="Позвонить" icon={PhoneCall} primary onClick={() => onCall({ name: data.clientName || data.contactName || data.title, phone: data.contactPhone || data.phone || "", property: data.property, taskId: data.id })} />
                    )}
                    {conflicted && !data.done ? (
                      <SheetButton label="Изменить время" icon={CalendarDays} primary onClick={() => onShift(data)} />
                    ) : (
                      <>
                        <SheetButton label={data.done ? "Вернуть в работу" : "Отметить выполненной"} icon={Check} primary={!data.done} onClick={() => { onToggleDone(data.id); closeWithAnimation(); }} />
                        {!data.done && <SheetButton label="Изменить время" icon={CalendarDays} onClick={() => onReschedule(data.id)} />}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function InfoRow({ icon: Icon, label, value, valueColor }) {
  return (
    <div className="flex items-center gap-3 py-2" style={{ borderBottom: `1px solid ${C.hairline}` }}>
      <Icon size={15} color={C.textTertiary} />
      <span className="text-xs" style={{ color: C.textTertiary, width: 90 }}>{label}</span>
      <span className="text-sm font-medium flex-1 text-right" style={{ color: valueColor || C.textPrimary }}>{value}</span>
    </div>
  );
}
function SheetButton({ label, icon: Icon, primary, onClick }) {
  return (
    <button onClick={onClick} className="w-full min-w-0 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold active:opacity-80 kpress" style={primary ? { backgroundColor: C.brass, color: "#14171F" } : { backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}>
      <Icon size={15} />{label}
    </button>
  );
}

/* ---------------------------------- proactive conflict guard: this time is taken, here are free slots ---------------------------------- */
function SlotConflictSheet({ info, onClose }) {
  const initialDate = info?.date || currentIsoDate();
  const [selectedDate, setSelectedDate] = useState(initialDate);
  if (!info) return null;
  const base = new Date(`${selectedDate}T12:00:00`);
  const weekStart = startOfWeek(base);
  const week = Array.from({length:7}, (_,i) => { const d=new Date(weekStart); d.setDate(d.getDate()+i); return d; });
  const freeSlots = findFreeSlots(info.tasks || [], selectedDate, info.durationMin || 60, info.excludeId || null, !!info.isShowing, 12);
  return (
    <div className="absolute inset-0 flex items-end" style={{ zIndex: 60 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.68)", backdropFilter: "blur(5px)" }} onClick={onClose} />
      <div className="relative w-full rounded-t-[30px] p-5 pb-7 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, borderBottom: "none", boxShadow: "0 -24px 80px rgba(0,0,0,.5)" }}>
        <div className="mx-auto rounded-full mb-4" style={{ width: 38, height: 4, backgroundColor: C.border }} />
        <button type="button" onClick={onClose} className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center kpress" style={{ backgroundColor: C.surfaceRaised }}><X size={18} color={C.textTertiary} /></button>
        <div className="flex items-start gap-3 pr-10">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: C.redSoft }}><AlertTriangle size={20} color={C.red} /></div>
          <div>
            <div className="text-base font-bold" style={{ color: C.textPrimary }}>Внимание</div>
            <div className="text-sm mt-1 leading-5" style={{ color: C.textSecondary }}>На это время уже назначен показ.</div>
            <div className="text-sm font-semibold mt-1" style={{ color: C.textPrimary }}>В какое время удобно?</div>
          </div>
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-wide mt-5 mb-2.5" style={{ color: C.textTertiary }}>Выберите день</div>
        <div className="grid grid-cols-7 gap-1.5 mb-4">
          {week.map((d,i)=>{
            const ds=isoDate(d), active=ds===selectedDate;
            const busy=Boolean((info.tasks||[]).some(t=>!t.done && taskDateKey(t)===ds && t.time && !isCallTaskItem(t)));
            return <button key={ds} type="button" onClick={()=>setSelectedDate(ds)} className="kpress flex flex-col items-center justify-center rounded-2xl" style={{minHeight:48,backgroundColor:active?C.brassSoft:C.surfaceRaised,border:`1px solid ${active?C.brass:C.border}`}}>
              <span className="text-[8px] font-semibold" style={{color:active?C.brass:C.textTertiary}}>{WEEKDAY_SHORT[i]}</span>
              <span className="text-sm font-bold" style={{color:active?C.textPrimary:C.textSecondary}}>{d.getDate()}</span>
              {busy ? <span className="text-[8px] font-bold" style={{color:C.red}}>• занято</span> : <span className="text-[8px]" style={{color:C.green}}>• свободно</span>}
            </button>;
          })}
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-wide mb-2.5" style={{ color: C.textTertiary }}>Свободные интервалы · {formatDateRu(selectedDate)}</div>
        {freeSlots.length ? (
          <div className="grid grid-cols-3 gap-2">
            {freeSlots.map((time) => <button key={time} type="button" onClick={() => info.onPick(time, selectedDate)} className="py-3 rounded-xl text-sm font-bold kpress" style={{ backgroundColor: C.greenSoft, color: C.green, border: `1px solid rgba(79,169,125,.24)` }}>{time}</button>)}
          </div>
        ) : (
          <div className="rounded-2xl px-3.5 py-3 text-xs text-center" style={{ backgroundColor: C.surfaceRaised, color: C.textTertiary }}>Свободных интервалов на этот день нет. Выберите другой день.</div>
        )}
        <button type="button" onClick={onClose} className="w-full mt-5 py-3 rounded-2xl text-sm font-semibold kpress" style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}>Отмена</button>
      </div>
    </div>
  );
}

/* ---------------------------------- generic quick-add sheet (tasks / documents) ---------------------------------- */
function QuickAddSheet({ title, fields, onClose, onCreate, defaultTitle = "", defaultDate = "", defaultTime = "12:00", defaultClientId = "", defaultTaskType = "Задача", taskMode = false, clients = [] }) {
  const [a, setA] = useState(defaultTitle), [b, setB] = useState(""), [d, setD] = useState(fields[3] === "date" ? defaultDate : ""), [c, setC] = useState(fields[2] === "time" ? defaultTime : "");
  const [priority, setPriority] = useState("medium"), [clientId, setClientId] = useState(defaultClientId), [taskType, setTaskType] = useState(defaultTaskType);
  return (
    <div className="absolute inset-0 flex items-end" style={{ zIndex: 30 }}>
      <div className="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.55)" }} onClick={onClose} />
      <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{ backgroundColor: C.surface, border: `1px solid ${C.border}`, borderBottom: "none", maxHeight:"92%", overflowY:"auto" }}>
        <div className="mx-auto rounded-full mb-4" style={{ width: 36, height: 4, backgroundColor: C.border }} />
        <div className="text-base font-bold mb-1" style={{ color: C.textPrimary }}>{title}</div>
        {taskMode && <div className="text-[10px] mb-4" style={{color:C.textTertiary}}>Заполните только нужные поля — остальные можно оставить пустыми.</div>}
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Что сделать</span><input value={a} onChange={e=>setA(e.target.value)} placeholder="Например: Позвонить клиенту" className="px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} /></label>
          <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Адрес / объект</span><input value={b} onChange={e=>setB(e.target.value)} placeholder="Например: ул. Тверская, 12" className="px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} /></label>
          {taskMode && <>
            <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Тип</span><select value={taskType} onChange={e=>setTaskType(e.target.value)} className="px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}}><option>Задача</option><option>Звонок</option><option>Показ</option><option>Встреча</option></select></label>
            <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Клиент</span><select value={clientId} onChange={e=>setClientId(e.target.value)} className="px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}}><option value="">Без клиента</option>{clients.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}</select></label>
            <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Приоритет</span><select value={priority} onChange={e=>setPriority(e.target.value)} className="px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}}><option value="high">Высокий</option><option value="medium">Средний</option><option value="low">Низкий</option></select></label>
          </>}
          <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Время</span><input type="time" value={c} onChange={e=>setC(e.target.value)} className="w-full px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} /></label>
          {fields[3] === "date" && <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>Дата</span><input type="date" value={d} onChange={e=>setD(e.target.value)} className="w-full px-4 py-3 rounded-2xl text-sm outline-none" style={{backgroundColor:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} /></label>}
        </div>
        <button onClick={()=>a.trim() && (taskMode ? onCreate(a.trim(),b.trim(),c.trim(),d.trim(),priority,clientId,taskType) : onCreate(a.trim(),b.trim(),c.trim(),d.trim()))} className="w-full mt-5 py-3 rounded-2xl text-sm font-semibold kpress" style={{backgroundColor:a.trim()?C.brass:C.surfaceRaised,color:a.trim()?"#14171F":C.textTertiary}}>Создать</button>
      </div>
    </div>
  );
}

/* ---------------------------------- onboarding tour ---------------------------------- */
// Простое интерактивное обучение для первого запуска: объясняет назначение кнопок
// нижней навигации, шапки и логику поэтапного ведения клиента. Можно пройти заново
// в любой момент через кнопку "?" в шапке.
const ONBOARDING_STEPS = [
  { icon: Sparkles, tag: "Принцип KEY", title: "Вы работаете с клиентом — KEY ведёт процесс", text: "Вам не нужно выбирать сценарий, двигать этап или следить за тем, что делать дальше. Работайте с клиентом и фиксируйте результат контакта. KEY сама определяет следующий рабочий шаг." },
  { icon: Home, tag: "Главный экран", title: "«Сегодня» — место, с которого начинается день", text: "Здесь KEY показывает то, что требует действия сейчас: звонки, встречи, показы и другие обязательства. Начинайте с верхнего по приоритету." },
  { icon: ListChecks, tag: "Работа", title: "«Задачи» — конкретные обязательства", text: "Открывайте задачу и делайте её. После выполнения KEY сама разберёт результат и продолжит процесс. Вам не нужно вручную переводить клиента дальше." },
  { icon: Users, tag: "Контекст", title: "«Клиенты» — контекст, а не воронка", text: "В карточке клиента главное — что известно о нём и что нужно сделать сейчас. Недостающий контекст можно собирать постепенно во время следующих контактов." },
  { icon: Phone, tag: "Контакты", title: "«Звонки» — коммуникация с клиентом", text: "Позвоните клиенту, поговорите и завершите звонок. После разговора KEY зафиксирует результат и определит продолжение работы." },
  { icon: Target, tag: "После контакта", title: "Не выбирайте сценарий", text: "После разговора или показа достаточно передать KEY то, что произошло. Например: клиент думает, хочет посмотреть ещё варианты или готов бронировать. KEY сама переведёт это в нужное следующее действие." },
  { icon: HelpCircle, tag: "Всегда рядом", title: "Если что-то непонятно", text: "Откройте карточку клиента: сверху всегда показано, что требует внимания сейчас. Системные сложности KEY разбирает сама или передаёт ответственному — вам не нужно разбираться в механике." },
];
function OnboardingTour({ onClose }) {
  const [step, setStep] = useState(0);
  const last = step === ONBOARDING_STEPS.length - 1;
  const s = ONBOARDING_STEPS[step];
  const Icon = s.icon;
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-5" style={{ backgroundColor: "rgba(8,10,15,.88)", backdropFilter: "blur(10px)" }}>
      <div className="w-full max-w-sm rounded-3xl p-6" style={{ background: `linear-gradient(145deg, rgba(201,162,39,.12), ${C.surface} 42%, rgba(91,141,239,.06))`, border: `1px solid ${C.border}`, boxShadow: "0 24px 80px rgba(0,0,0,.5)" }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-1.5">
            {ONBOARDING_STEPS.map((_, i) => (
              <div key={i} className="rounded-full" style={{ width: i === step ? 16 : 6, height: 6, backgroundColor: i === step ? C.brass : C.hairline, transition: "width .2s ease" }} />
            ))}
          </div>
          <button type="button" onClick={onClose} className="text-xs font-semibold kpress" style={{ color: C.textTertiary }}>Пропустить</button>
        </div>

        <div className="flex justify-center mb-4">
          <div className="flex items-center justify-center rounded-2xl" style={{ width: 56, height: 56, backgroundColor: C.brassSoft, border: `1px solid rgba(201,162,39,.35)` }}>
            <Icon size={26} color={C.brass} />
          </div>
        </div>

        <div className="text-center text-[10px] font-bold uppercase tracking-wide" style={{ color: C.brass }}>{s.tag}</div>
        <div className="text-xl font-bold text-center mt-1.5" style={{ color: C.textPrimary }}>{s.title}</div>
        <div className="text-sm mt-3 leading-relaxed text-center" style={{ color: C.textSecondary }}>{s.text}</div>

        <div className="flex gap-2 mt-6">
          {step > 0 && (
            <button type="button" onClick={() => setStep((n) => n - 1)} className="flex-1 py-3.5 rounded-2xl text-sm font-bold kpress" style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}>← Назад</button>
          )}
          <button
            type="button"
            onClick={() => (last ? onClose() : setStep((n) => n + 1))}
            className="flex-1 py-3.5 rounded-2xl text-sm font-bold kpress"
            style={{ backgroundColor: C.brass, color: "#14171F" }}
          >
            {last ? "Начать работу" : "Дальше →"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== KEY ECONOMIC ENGINE — FULL INTEGRATED SCREEN ====================
function KEYMoney({value}) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000000) return `${(n/1000000).toFixed(1).replace(".0","")} млн ₽`;
  if (Math.abs(n) >= 1000) return `${Math.round(n/1000).toLocaleString("ru-RU")} тыс. ₽`;
  return `${Math.round(n).toLocaleString("ru-RU")} ₽`;
}
function KEYPct({value}) { return `${(Number(value)||0).toFixed(1)}%`; }

function KEEHeroCard({title,value,sub,accent="brass",onClick}) {
  const color = accent==="red" ? C.red : accent==="green" ? C.green : accent==="blue" ? C.blue : C.brass;
  return (
    <button type="button" onClick={onClick} className="kpress text-left rounded-3xl p-4 w-full" style={{
      background:`linear-gradient(145deg, ${C.surface}, ${C.surfaceRaised})`,
      border:`1px solid ${C.border}`, boxShadow:"0 14px 35px rgba(0,0,0,.16)"
    }}>
      <div className="text-[10px] uppercase tracking-wider font-bold" style={{color:C.textTertiary}}>{title}</div>
      <div className="text-2xl font-bold mt-2 tracking-tight" style={{color}}>{value}</div>
      <div className="text-[10px] mt-1" style={{color:C.textSecondary}}>{sub}</div>
    </button>
  );
}
function KEEBar({label,value,max,detail,onClick}) {
  const pct = max ? Math.max(0,Math.min(100,(value/max)*100)) : 0;
  return (
    <button type="button" onClick={onClick} className="w-full text-left kpress py-2.5">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-xs font-semibold flex-1" style={{color:C.textPrimary}}>{label}</span>
        <span className="text-xs font-bold" style={{color:C.textSecondary}}>{value}</span>
        {detail && <span className="text-[10px]" style={{color:C.textTertiary}}>{detail}</span>}
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{background:C.surfaceRaised}}>
        <div className="h-full rounded-full transition-all" style={{width:`${pct}%`,background:C.brass}} />
      </div>
    </button>
  );
}
function KEESection({title,sub,children,action,onAction}) {
  return (
    <section className="rounded-3xl p-4 mb-3" style={{background:C.surface,border:`1px solid ${C.border}`}}>
      <div className="flex items-end justify-between gap-3 mb-3">
        <div><div className="text-sm font-bold" style={{color:C.textPrimary}}>{title}</div>{sub&&<div className="text-[10px] mt-0.5" style={{color:C.textTertiary}}>{sub}</div>}</div>
        {action && <button type="button" onClick={onAction} className="text-[10px] font-bold kpress" style={{color:C.brass}}>{action} →</button>}
      </div>
      {children}
    </section>
  );
}

function KEYEconomicEngineScreen({engine, deals=[], onBack, onOpenClients, onOpenDeals, onOpenTasks, onToast}) {
  const e = engine || {};
  const h = e.headline || {};
  const f = e.finance || {};
  const pf = e.planFact || {};
  const forecast = e.forecast || {};
  const act = e.activity || {};
  const cap = e.capacity || {};
  const ops = e.operations || {};
  const marketing = e.marketing || [];
  const constraints = e.constraints || [];
  const top = constraints[0];
  const pipeline = e.pipeline || {};
  const funnel = e.funnel || [];
  const agents = e.agents || [];
  const actions = e.actions || [];
  const revenuePlan = pf.revenue?.target || pf.revenueTarget || 0;
  const revenueActual = h.actualRevenue ?? f.revenue ?? 0;
  const profitActual = h.operatingProfit ?? f.operatingProfit ?? 0;
  const revenuePct = revenuePlan ? revenueActual/revenuePlan*100 : 0;
  const profitMargin = revenueActual ? profitActual/revenueActual*100 : 0;
  const nextCoverage = act.nextActionCoveragePct ?? 0;
  const dataQuality = e.dataQuality?.score ?? 0;
  const stageNames = funnel.length ? funnel : [];
  const maxFunnel = Math.max(...stageNames.map(x=>Number(x.value)||0),1);

  return (
    <div className="pb-5">
      <div className="flex items-center gap-3 pt-1 pb-4">
        <button onClick={onBack} className="kpress rounded-full p-2" style={{background:C.surfaceRaised,color:C.textSecondary}}><ChevronLeft size={18}/></button>
        <div className="flex-1">
          <div className="text-[10px] uppercase tracking-wider font-bold" style={{color:C.brass}}>KEY MANAGEMENT SYSTEM</div>
          <div className="text-xl font-bold" style={{color:C.textPrimary}}>Economic Engine</div>
        </div>
        <div className="text-right"><div className="text-[9px]" style={{color:C.textTertiary}}>Данные</div><div className="text-xs font-bold" style={{color:C.textSecondary}}>{e.eventCount || 0} событий</div></div>
      </div>

      <div className="rounded-3xl p-4 mb-3" style={{background:"linear-gradient(145deg, rgba(201,162,39,.16), rgba(22,27,37,.96) 55%, rgba(91,141,239,.08))",border:"1px solid rgba(201,162,39,.28)"}}>
        <div className="flex items-start justify-between gap-3">
          <div><div className="text-[10px] uppercase tracking-widest font-bold" style={{color:C.brass}}>Картина бизнеса</div><div className="text-sm mt-1" style={{color:C.textSecondary}}>Что происходит с деньгами, потоком и ограничениями прямо сейчас.</div></div>
          <div className="text-right"><div className="text-[9px]" style={{color:C.textTertiary}}>Период</div><div className="text-xs font-bold" style={{color:C.textPrimary}}>{e.period?.month || "—"}</div></div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <KEEHeroCard title="Выручка" value={KEYMoney({value:revenueActual})} sub={`${KEYPct({value:revenuePct})} от плана ${KEYMoney({value:revenuePlan})}`} accent="brass" onClick={onOpenDeals}/>
          <KEEHeroCard title="Прибыль" value={KEYMoney({value:profitActual})} sub={`Маржа ${KEYPct({value:profitMargin})}`} accent="green"/>
          <KEEHeroCard title="Forecast" value={KEYMoney({value:forecast.forecast || h.forecast})} sub={`Цель ${KEYMoney({value:revenuePlan})}`} accent="blue" />
          <KEEHeroCard title="Pipeline" value={KEYMoney({value:pipeline.pipeline || h.pipeline})} sub={`Weighted ${KEYMoney({value:pipeline.weightedPipeline || h.weightedPipeline})}`} accent="brass" onClick={onOpenDeals}/>
        </div>
      </div>

      <KEESection title="🚧 Главное ограничение" sub="Логика Голдратта: ищем звено, которое сильнее всего ограничивает поток денег.">
        {top ? (
          <button type="button" onClick={()=>onToast?.("Открыт план устранения ограничения")} className="w-full text-left kpress rounded-2xl p-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
            <div className="flex items-center gap-2"><span className="text-base">🔴</span><div className="flex-1 text-sm font-bold" style={{color:C.textPrimary}}>{top.title || top.name || "Ограничение"}</div><span className="text-xs font-bold" style={{color:C.red}}>{KEYPct({value:top.score || top.value || 0})}</span></div>
            <div className="text-[11px] mt-2 leading-relaxed" style={{color:C.textSecondary}}>{top.evidence || top.reason || top.explanation || "Система обнаружила участок с максимальным потенциалом улучшения."}</div>
            <div className="flex items-center gap-2 mt-3"><div className="flex-1 h-1.5 rounded-full" style={{background:C.surface}}><div className="h-full rounded-full" style={{width:`${Math.min(100,Number(top.score||top.value||0))}%`,background:C.red}}/></div><span className="text-[10px] font-bold" style={{color:C.textTertiary}}>влияние на результат</span></div>
          </button>
        ) : <div className="text-xs" style={{color:C.textSecondary}}>Ограничения не обнаружены.</div>}
      </KEESection>

      <KEESection title="💰 Деньги" sub="От потенциальной выручки к фактической прибыли.">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl p-3" style={{background:C.surfaceRaised}}><div className="text-[9px]" style={{color:C.textTertiary}}>Факт</div><div className="text-sm font-bold mt-1" style={{color:C.textPrimary}}>{KEYMoney({value:revenueActual})}</div></div>
          <div className="rounded-2xl p-3" style={{background:C.surfaceRaised}}><div className="text-[9px]" style={{color:C.textTertiary}}>Forecast</div><div className="text-sm font-bold mt-1" style={{color:C.blue}}>{KEYMoney({value:forecast.forecast || h.forecast})}</div></div>
          <div className="rounded-2xl p-3" style={{background:C.surfaceRaised}}><div className="text-[9px]" style={{color:C.textTertiary}}>Profit</div><div className="text-sm font-bold mt-1" style={{color:C.green}}>{KEYMoney({value:profitActual})}</div></div>
        </div>
        <div className="mt-3"><KEEBar label="Выручка vs план" value={Math.min(revenueActual,revenuePlan||revenueActual)} max={revenuePlan||revenueActual} detail={`${KEYPct({value:revenuePct})}`} /></div>
      </KEESection>

      <KEESection title="🔻 Воронка" sub="Каждый переход — потенциальная потеря денег." action="Открыть" onAction={onOpenClients}>
        {stageNames.map((row,i)=>(
          <KEEBar key={row.id||i} label={row.label} value={row.value} max={maxFunnel} detail={row.conversionToNext==null?"":`→ ${KEYPct({value:row.conversionToNext})}`} />
        ))}
      </KEESection>

      <div className="grid grid-cols-2 gap-3">
        <KEESection title="👥 Команда" sub="Capacity и результат.">
          <div className="text-2xl font-bold" style={{color:C.textPrimary}}>{KEYPct({value:cap.utilizationPct})}</div>
          <div className="text-[10px]" style={{color:C.textTertiary}}>загрузка · свободно {cap.availableSlots || 0}</div>
          <div className="mt-3 text-xs font-bold" style={{color:C.textPrimary}}>{agents.length} агентов</div>
        </KEESection>
        <KEESection title="🧠 Качество данных" sub="Насколько системе можно доверять.">
          <div className="text-2xl font-bold" style={{color:dataQuality>=85?C.green:dataQuality>=70?C.brass:C.red}}>{Math.round(dataQuality)}/100</div>
          <div className="text-[10px]" style={{color:C.textTertiary}}>заполненность ключевых полей</div>
        </KEESection>
      </div>

      <KEESection title="📣 Маркетинг → деньги" sub="Не сколько лидов купили, а сколько прибыли создал канал.">
        {marketing.slice(0,6).map((x,i)=>(
          <div key={x.channel||x.name||i} className="flex items-center gap-2 py-2" style={{borderBottom:i===Math.min((marketing.byChannel||[]).length,6)-1?"none":`1px solid ${C.hairline}`}}>
            <div className="flex-1"><div className="text-xs font-semibold" style={{color:C.textPrimary}}>{x.channel||x.name}</div><div className="text-[9px]" style={{color:C.textTertiary}}>{x.leads||0} лидов · {x.deals||0} сделок</div></div>
            <div className="text-xs font-bold" style={{color:C.textPrimary}}>{KEYMoney({value:x.revenue||0})}</div>
            <div className="text-[10px] font-bold" style={{color:C.brass}}>{x.roas ? `${Number(x.roas).toFixed(1)}x` : "—"}</div>
          </div>
        ))}
      </KEESection>

      <KEESection title="⚡ Что делать" sub="Дашборд заканчивается действием, а не графиком.">
        {actions.slice(0,5).map((a,i)=>(
          <button key={i} type="button" onClick={()=>onToast?.(a.title || a.action || "Действие назначено")} className="w-full text-left flex items-start gap-3 py-3 kpress" style={{borderBottom:i===Math.min(actions.length,5)-1?"none":`1px solid ${C.hairline}`}}>
            <div className="flex items-center justify-center rounded-xl shrink-0" style={{width:30,height:30,background:C.brassSoft,color:C.brass,fontWeight:800}}>{i+1}</div>
            <div className="flex-1"><div className="text-xs font-bold" style={{color:C.textPrimary}}>{a.title || a.action || "Управленческое действие"}</div><div className="text-[10px] mt-1" style={{color:C.textSecondary}}>{a.reason || a.evidence || a.action || a.description || ""}</div></div>
            <ChevronRight size={15} color={C.textTertiary}/>
          </button>
        ))}
        {!actions.length && <div className="text-xs" style={{color:C.textTertiary}}>Активных управленческих действий нет.</div>}
      </KEESection>

      <div className="rounded-3xl p-4" style={{background:C.surface,border:`1px solid ${C.border}`}}>
        <div className="grid grid-cols-3 gap-2 text-center">
          <button onClick={onOpenClients} className="kpress rounded-2xl p-2.5" style={{background:C.surfaceRaised}}><div className="text-lg font-bold" style={{color:C.textPrimary}}>{ops.activeDeals || deals.length}</div><div className="text-[9px]" style={{color:C.textTertiary}}>активных сделок</div></button>
          <button onClick={onOpenClients} className="kpress rounded-2xl p-2.5" style={{background:C.surfaceRaised}}><div className="text-lg font-bold" style={{color:nextCoverage>=90?C.green:C.brass}}>{KEYPct({value:nextCoverage})}</div><div className="text-[9px]" style={{color:C.textTertiary}}>есть next action</div></button>
          <button onClick={onOpenTasks} className="kpress rounded-2xl p-2.5" style={{background:C.surfaceRaised}}><div className="text-lg font-bold" style={{color:ops.overdueTasks?C.red:C.green}}>{ops.overdueTasks || 0}</div><div className="text-[9px]" style={{color:C.textTertiary}}>просрочено</div></button>
        </div>
      </div>
    </div>
  );
}
// ================== END KEY ECONOMIC ENGINE ==================

function KEYEventResultSheet({ source = "call", call = null, client = null, onClose, onSave, onToast }) {
  const [context, setContext] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  function startVoice() {
    const VoiceInput = typeof window !== "undefined" ? window.KEYVoiceInput : null;
    if (!VoiceInput || typeof VoiceInput.create !== "function") {
      onToast?.("Голосовой ввод недоступен в этом браузере");
      return;
    }

    const initialContext = context.trim();
    const controller = VoiceInput.create({
      language: "ru-RU",
      continuous: false,
      interimResults: true,
      onStateChange: (state) => setListening(state.status === "listening" || state.status === "processing"),
      onTranscript: (transcript) => {
        setContext([initialContext, String(transcript || "").trim()].filter(Boolean).join(" ").trim());
      }
    });

    if (!controller.supported) {
      onToast?.("Голосовой ввод недоступен в этом браузере");
      return;
    }

    recognitionRef.current = controller;
    controller.start();
  }
  function stopVoice() {
    try { recognitionRef.current?.stop(); } catch (_) {}
  }
  useEffect(() => () => stopVoice(), []);
  function submit() {
    const clean = context.trim();
    onSave?.({ context: clean, mode: "", date: currentIsoDate(), time: NOW, inferredNext: null });
  }

  return <div className="absolute inset-0 flex items-end" style={{zIndex:50}}>
    <div className="absolute inset-0" style={{backgroundColor:"rgba(0,0,0,.65)"}} onClick={onClose}/>
    <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{backgroundColor:C.surface,border:`1px solid ${C.border}`,borderBottom:"none",maxHeight:"82%",overflowY:"auto"}}>
      <div className="mx-auto rounded-full mb-4" style={{width:36,height:4,backgroundColor:C.border}}/>
      <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>{source === "showing" ? "После показа" : "После разговора"}</div>
      <div className="text-base font-bold mt-1" style={{color:C.textPrimary}}>{client?.name || call?.name || "Контакт"}</div>
      <div className="text-xs mt-1 mb-4" style={{color:C.textSecondary}}>Расскажите KEY, что произошло. KEY сама определит продолжение и создаст следующий шаг, если он нужен.</div>
      <textarea value={context} onChange={e=>setContext(e.target.value)} autoFocus placeholder={source === "showing" ? "Расскажите голосом или текстом: что понравилось, что не подошло, какие сомнения появились, что клиент решил?" : "Расскажите голосом или текстом: что произошло в разговоре, что решил клиент, что изменилось, о чём договорились?"} className="w-full rounded-2xl p-4 text-sm outline-none resize-none" style={{minHeight:130,background:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} />
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button onClick={listening ? stopVoice : startVoice} className="py-3.5 rounded-2xl text-sm font-bold kpress flex items-center justify-center gap-2" style={{background:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${listening ? C.brass : C.border}`}}>
          {listening ? <MicOff size={17}/> : <Mic size={17}/>} {listening ? "Остановить" : "Рассказать голосом"}
        </button>
        <button disabled={!context.trim()} onClick={submit} className="py-3.5 rounded-2xl text-sm font-bold kpress disabled:opacity-40 flex items-center justify-center gap-2" style={{background:`linear-gradient(145deg,#E4C767,${C.brass})`,color:"#14171F"}}><Check size={17} strokeWidth={2.8}/>Зафиксировать</button>
      </div>

    </div>
  </div>;
}

function FieldInput({ label, placeholder, value, onChange }) {
  return <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold" style={{color:C.textTertiary}}>{label}</span><input value={value} placeholder={placeholder} onChange={onChange} className="px-4 py-3 rounded-2xl text-sm outline-none" style={{background:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}}/></label>;
}
function StyledDatePicker({ value, onChange, onClose }) { return <div className="absolute inset-0 z-50 flex items-end"><div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.6)"}}/><div className="relative w-full p-5 rounded-t-3xl" style={{background:C.surface}}><input type="date" value={value} onChange={e=>onChange(e.target.value)} className="w-full p-3 rounded-xl"/><button onClick={onClose} className="w-full mt-3 py-3 rounded-xl" style={{background:C.brass}}>Готово</button></div></div>; }
function StyledTimePicker({ value, onChange, onClose }) { return <div className="absolute inset-0 z-50 flex items-end"><div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.6)"}}/><div className="relative w-full p-5 rounded-t-3xl" style={{background:C.surface}}><input type="time" value={value} onChange={e=>onChange(e.target.value)} className="w-full p-3 rounded-xl"/><button onClick={onClose} className="w-full mt-3 py-3 rounded-xl" style={{background:C.brass}}>Готово</button></div></div>; }
function MessageChannelSheet({ client, onClose, onOpen }) { const [text,setText]=useState(""); return <div className="absolute inset-0 z-50 flex items-end"><div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.6)"}}/><div className="relative w-full p-5 rounded-t-3xl" style={{background:C.surface}}><div className="font-bold">Написать {client?.name||"клиенту"}</div><textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Сообщение" className="w-full mt-3 p-3 rounded-2xl" style={{background:C.surfaceRaised,color:C.textPrimary,minHeight:90}}/><div className="grid grid-cols-2 gap-2 mt-3"><button onClick={()=>onOpen("whatsapp",client,text)} className="py-3 rounded-xl" style={{background:C.surfaceRaised}}>WhatsApp</button><button onClick={()=>onOpen("telegram",client,text)} className="py-3 rounded-xl" style={{background:C.surfaceRaised}}>Telegram</button></div></div></div>; }
function NewLeadSheet({ client, onClose, onQualify }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lead = client?.leadContext || client?.marketingContext || null;
  const summary = keyLeadContextSummary(client || {});

  useEffect(() => {
    if (!lead || lead.firstContactAt) return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [lead?.firstContactAt, lead?.slaDueAt]);

  const slaState = keyLeadSLAState(lead, nowMs);
  const slaText = keyFormatLeadSLA(lead, nowMs);
  const slaColor = slaState.status === "breached" ? C.red : slaState.status === "met" ? C.green : C.brass;

  return <div className="absolute inset-0 z-50 flex items-end">
    <div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.6)"}}/>
    <div className="relative w-full p-5 pb-7 rounded-t-3xl ksheet" style={{background:C.surface,border:`1px solid ${C.border}`,borderBottom:"none"}}>
      <div className="mx-auto rounded-full mb-4" style={{width:36,height:4,backgroundColor:C.border}}/>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase font-bold" style={{color:C.textTertiary}}>Новый лид</div>
          <div className="text-lg font-bold mt-1" style={{color:C.textPrimary}}>{client?.name}</div>
        </div>
        {slaText && <div className="rounded-full px-3 py-1.5 text-[10px] font-bold" style={{background:slaState.status === "breached" ? C.redSoft : C.brassSoft,color:slaColor,border:`1px solid ${slaColor}40`}}>{slaText}</div>}
      </div>

      <div className="rounded-2xl p-4 mt-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
        <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>Почему клиент пришёл</div>
        <div className="text-sm font-bold mt-2" style={{color:C.textPrimary}}>{summary.offer !== "—" ? summary.offer : summary.hook !== "—" ? summary.hook : "Новая заявка"}</div>
        <div className="text-[11px] mt-1" style={{color:C.textSecondary}}>
          {[summary.property, summary.source].filter((x) => x && x !== "—").join(" · ")}
        </div>
        {summary.campaign !== "—" && <div className="text-[10px] mt-2" style={{color:C.textTertiary}}>Кампания: {summary.campaign}</div>}
        {lead?.calculator?.used && <div className="text-[10px] mt-2" style={{color:C.textTertiary}}>Клиент использовал ипотечный калькулятор{lead.calculator.resultRequested ? " и запросил расчёт" : ""}.</div>}
      </div>

      <div className="text-xs mt-4" style={{color:C.textSecondary}}>Система уже передала агенту контекст. Не нужно начинать с анкеты — сначала разговор, затем фиксация услышанного.</div>
      <button onClick={onQualify} className="w-full mt-5 py-4 rounded-2xl font-bold kpress" style={{background:C.brass,color:"#14171F"}}><Phone size={17} className="inline mr-2"/>Позвонить клиенту</button>
    </div>
  </div>;
}

/* ==========================================================================
 * KEY OS · OFFER + CAMPAIGN ENGINE V1
 *
 * Purpose: find commercially meaningful reasons to advertise available stock,
 * package them into a small number of offers, and connect campaign attribution
 * to real CRM outcomes. No micro-hypotheses, no landing-per-apartment.
 * One ЖК can have one landing and several meaningful entry hooks.
 * ========================================================================== */
const KEY_MARKETING_ENGINE_VERSION = "1.0.0";
const KEY_OFFER_STATES = Object.freeze({ TEST: "TEST", SCALE: "SCALE", IGNORE: "IGNORE" });
const KEY_CAMPAIGN_STATES = Object.freeze({ DRAFT: "DRAFT", READY: "READY", RUNNING: "RUNNING", LEARNING: "LEARNING", SCALE: "SCALE", STOP: "STOP" });

function keyMarketingNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function keyMarketingPropertyGroup(properties = []) {
  const groups = {};
  (properties || []).forEach((p) => {
    const complex = p?.complex || p?.jk || p?.title || "Без ЖК";
    const key = String(complex).trim().toLowerCase();
    if (!groups[key]) groups[key] = { id: key, name: complex, properties: [] };
    groups[key].properties.push(p);
  });
  return Object.values(groups);
}
function keyMarketingCandidateSignals(group) {
  const ps = group.properties || [];
  const prices = ps.map(p => keyMarketingNum(p.price)).filter(Boolean);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const rooms = {};
  ps.forEach(p => { const r = Number(p.rooms); rooms[r] = (rooms[r] || 0) + 1; });
  const dominantRooms = Object.entries(rooms).sort((a,b)=>b[1]-a[1])[0];
  const inventory = ps.length;
  const ready = ps.filter(p => /готов|сдан|готово|введ/i.test(`${p.status||""} ${p.readiness||""}`)).length;
  const avgViews = inventory ? ps.reduce((s,p)=>s+keyMarketingNum(p.views),0)/inventory : 0;
  const avgMatches = inventory ? ps.reduce((s,p)=>s+keyMarketingNum(p.matches),0)/inventory : 0;
  return { minPrice, maxPrice, inventory, ready, avgViews, avgMatches, dominantRooms: dominantRooms ? Number(dominantRooms[0]) : null, dominantRoomInventory: dominantRooms ? dominantRooms[1] : 0 };
}
function keyBuildMarketingOffers({ properties = [], clients = [], deals = [] } = {}) {
  const groups = keyMarketingPropertyGroup(properties);
  const offers = [];
  groups.forEach(group => {
    const s = keyMarketingCandidateSignals(group);
    if (!s.inventory || !s.minPrice) return;
    const complexName = group.name;
    const roomLabel = s.dominantRooms === 0 ? "студии" : s.dominantRooms ? `${s.dominantRooms}-комнатные` : "квартиры";
    const candidates = [
      { hook: "price", label: `${roomLabel} от ${formatRUB(s.minPrice)}`, reason: "цена", strength: s.inventory >= 5 ? 3 : 2 },
      { hook: "payment", label: `Платёж от ${formatRUB(Math.round(s.minPrice * 0.008))}/мес.`, reason: "платёж", strength: s.minPrice ? 2 : 0 },
    ];
    if (s.ready > 0) candidates.push({ hook: "ready", label: `Готовые квартиры · ${s.ready} доступно`, reason: "готовность", strength: 2 });
    if (s.avgMatches >= 5) candidates.push({ hook: "demand", label: `${roomLabel} с устойчивым спросом`, reason: "спрос", strength: 2 });
    candidates.slice(0,4).forEach((c, i) => {
      const historicalLeads = (clients||[]).filter(x => {
        const l=x.leadContext||x.marketingContext||{};
        return String(l.property||l.complex||"").toLowerCase() === String(complexName).toLowerCase() || String(x.property||"").toLowerCase().includes(String(complexName).toLowerCase());
      });
      const historicalDeals = (deals||[]).filter(x => String(x.property||"").toLowerCase().includes(String(complexName).toLowerCase()) && (x.status === "won" || x.stageId === "won"));
      const hasDemand = historicalLeads.length > 0 || historicalDeals.length > 0 || s.avgViews > 50 || s.avgMatches > 3;
      let state = KEY_OFFER_STATES.TEST;
      if (historicalDeals.length >= 2) state = KEY_OFFER_STATES.SCALE;
      if (!hasDemand && s.inventory < 3) state = KEY_OFFER_STATES.IGNORE;
      offers.push({
        id: `offer_${group.id}_${c.hook}`,
        version: KEY_MARKETING_ENGINE_VERSION,
        propertyId: group.properties[0]?.id || null,
        property: complexName,
        hook: c.hook,
        title: c.label,
        reason: c.reason,
        state,
        inventory: s.inventory,
        minPrice: s.minPrice,
        maxPrice: s.maxPrice,
        evidence: { views: Math.round(s.avgViews), matches: Math.round(s.avgMatches), leads: historicalLeads.length, wonDeals: historicalDeals.length },
        landingId: `landing_${group.id}`,
        recommended: i === 0,
      });
    });
  });
  return offers;
}
function keyBuildCampaigns(offers = [], { clients = [], deals = [], marketingSpend = [] } = {}) {
  return offers.filter(o => o.state !== KEY_OFFER_STATES.IGNORE).map((offer) => {
    const attributed = (clients||[]).filter(c => (c.leadContext?.offerId || c.marketingContext?.offerId) === offer.id);
    const won = (deals||[]).filter(d => (d.offerId === offer.id || d.sourceOfferId === offer.id) && (d.status === "won" || d.stageId === "won"));
    const spend = (marketingSpend||[]).filter(x => x.offerId === offer.id).reduce((s,x)=>s+keyMarketingNum(x.amount),0);
    let state = KEY_CAMPAIGN_STATES.DRAFT;
    if (attributed.length || spend) state = KEY_CAMPAIGN_STATES.LEARNING;
    if (won.length >= 2) state = KEY_CAMPAIGN_STATES.SCALE;
    return {
      id: `campaign_${offer.id}`,
      offerId: offer.id,
      name: `${offer.property} · ${offer.reason}`,
      state,
      channel: offer.hook === "price" ? "Контекст" : "Соцсети",
      landingId: offer.landingId,
      leads: attributed.length,
      deals: won.length,
      spend,
      revenue: won.reduce((s,d)=>s+keyMarketingNum(d.commission),0),
      creativeCount: 2,
      primaryHook: offer.title,
      supportingBenefits: ["Актуальные условия", "Персональный расчёт", "Подбор доступных вариантов"],
    };
  });
}
function keyMarketingFeedback({ clients = [], deals = [], offers = [] } = {}) {
  return offers.map(o => {
    const leads = clients.filter(c => (c.leadContext?.offerId || c.marketingContext?.offerId) === o.id);
    const qualified = leads.filter(c => c.stageIndex >= 1 && !c.isLost).length;
    const won = deals.filter(d => (d.offerId === o.id || d.sourceOfferId === o.id) && (d.status === "won" || d.stageId === "won"));
    const revenue = won.reduce((s,d)=>s+keyMarketingNum(d.commission),0);
    return { offerId:o.id, leads:leads.length, qualified, deals:won.length, revenue, qualificationRate:leads.length?qualified/leads.length:0, dealRate:leads.length?won.length/leads.length:0 };
  });
}

function KEYMarketingEngineScreen({ properties = [], clients = [], deals = [], marketingSpend = [], onBack, onToast }) {
  const offers = useMemo(() => keyBuildMarketingOffers({ properties, clients, deals, marketingSpend }), [properties, clients, deals, marketingSpend]);
  const campaigns = useMemo(() => keyBuildCampaigns(offers, { clients, deals, marketingSpend }), [offers, clients, deals, marketingSpend]);
  const feedback = useMemo(() => keyMarketingFeedback({ clients, deals, offers }), [clients, deals, offers]);
  const active = offers.filter(o => o.state !== KEY_OFFER_STATES.IGNORE);
  const scale = offers.filter(o => o.state === KEY_OFFER_STATES.SCALE).length;
  return <div className="p-4 pb-24">
    <BackHeader title="Marketing Engine" onBack={onBack}/>
    <div className="rounded-2xl p-4 mb-3" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
      <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>KEY Marketing Engine V1</div>
      <div className="text-lg font-bold mt-1">Оффер → кампания → лид → сделка</div>
      <div className="text-xs mt-2" style={{color:C.textSecondary}}>Система ищет не «лучшую квартиру», а конкретную коммерческую причину привлечь клиента.</div>
      <div className="grid grid-cols-3 gap-2 mt-4">
        {[['Офферы',active.length],['Scale',scale],['Кампании',campaigns.length]].map(([l,v])=><div key={l} className="rounded-xl p-3" style={{background:C.surface,border:`1px solid ${C.border}`}}><div className="text-[10px]" style={{color:C.textTertiary}}>{l}</div><div className="text-xl font-bold mt-1">{v}</div></div>)}
      </div>
    </div>
    <div className="text-xs font-bold mb-2" style={{color:C.textSecondary}}>Кандидаты офферов</div>
    <div className="space-y-2">
      {offers.slice(0,8).map(o=><div key={o.id} className="rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${o.state===KEY_OFFER_STATES.SCALE?C.green:C.border}`}}>
        <div className="flex items-start justify-between gap-3"><div><div className="text-[10px]" style={{color:C.textTertiary}}>{o.property} · {o.reason}</div><div className="font-bold mt-1">{o.title}</div></div><span className="text-[9px] font-bold rounded-full px-2 py-1" style={{background:o.state===KEY_OFFER_STATES.SCALE?C.greenSoft:C.brassSoft,color:o.state===KEY_OFFER_STATES.SCALE?C.green:C.brass}}>{o.state}</span></div>
        <div className="text-[10px] mt-2" style={{color:C.textSecondary}}>Доступно: {o.inventory} · Лиды: {o.evidence.leads} · Сделки: {o.evidence.wonDeals}</div>
        <div className="flex gap-2 mt-3"><button className="px-3 py-2 rounded-xl text-xs font-bold" style={{background:C.surface,border:`1px solid ${C.border}`}} onClick={()=>onToast?.(`Оффер ${o.title} готов к кампании`) }>Запустить</button><button className="px-3 py-2 rounded-xl text-xs" style={{background:C.surface,border:`1px solid ${C.border}`}} onClick={()=>onToast?.(`Landing: ${o.landingId}`)}>Открыть landing</button></div>
      </div>)}
    </div>
    <div className="text-xs font-bold mt-5 mb-2" style={{color:C.textSecondary}}>Обратная связь</div>
    <div className="rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
      {feedback.filter(x=>x.leads||x.deals).slice(0,6).map(x=><div key={x.offerId} className="flex items-center justify-between py-2 border-b last:border-0" style={{borderColor:C.border}}><span className="text-xs">{offers.find(o=>o.id===x.offerId)?.title || x.offerId}</span><span className="text-[10px]" style={{color:C.textSecondary}}>{x.leads} лид · {x.qualified} кв. · {x.deals} сдел.</span></div>)}
      {!feedback.some(x=>x.leads||x.deals) && <div className="text-xs" style={{color:C.textTertiary}}>Пока нет атрибутированных результатов. После первых лидов данные начнут возвращаться в Offer Engine.</div>}
    </div>
  </div>;
}

function PlaceholderScreen({ title="Раздел", onBack }) { return <div><BackHeader title={title} onBack={onBack}/><div className="p-5 text-sm" style={{color:C.textSecondary}}>Раздел подключается к данным KEY. Рабочие действия доступны из «Сегодня».</div></div>; }
function ManagementScreen({onOpenMarketing}) { return <div className="p-4 pb-24"><BackHeader title="Управление" onBack={()=>{}}/><div className="rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}><div className="text-lg font-bold">Управление KEY</div><div className="text-xs mt-2" style={{color:C.textSecondary}}>Маркетинг и экономика находятся внутри единого контура KEY OS.</div><button onClick={onOpenMarketing} className="w-full mt-4 py-3 rounded-xl font-bold" style={{background:C.brass,color:"#14171F"}}>Marketing Engine</button></div></div>; }
function MoreScreen({onDocs,onDeals,onObjects,onMarketing}) { return <div className="p-4 pb-24"><BackHeader title="Ещё" onBack={()=>{}}/><div className="space-y-2"><button onClick={onMarketing} className="w-full text-left rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}><div className="font-bold">Marketing Engine</div><div className="text-xs mt-1" style={{color:C.textSecondary}}>Офферы, кампании и обратная связь по лидам и сделкам</div></button><button onClick={onObjects} className="w-full text-left rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>Объекты</button><button onClick={onDeals} className="w-full text-left rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>Сделки</button><button onClick={onDocs} className="w-full text-left rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>Документы</button></div></div>; }
function DealsScreen(){ return <PlaceholderScreen title="Сделки" onBack={()=>{}}/>; }
const KEY_PROPERTY_LIFECYCLE = Object.freeze({ ACTIVE: "active", ARCHIVED: "archived" });

function keyValidateProperty(input = {}) {
  const errors = {};
  if (!String(input.title || "").trim()) errors.title = "Укажите название объекта";
  if (!String(input.complex || "").trim()) errors.complex = "Укажите ЖК / проект";
  if (!String(input.address || "").trim()) errors.address = "Укажите адрес";
  const price = Number(input.price);
  if (!Number.isFinite(price) || price <= 0) errors.price = "Цена должна быть больше нуля";
  const area = Number(input.area);
  if (!Number.isFinite(area) || area <= 0) errors.area = "Площадь должна быть больше нуля";
  const rooms = Number(input.rooms);
  if (!Number.isInteger(rooms) || rooms < 0 || rooms > 20) errors.rooms = "Количество комнат должно быть от 0 до 20";
  return { ok: Object.keys(errors).length === 0, errors };
}

function keyNormalizeProperty(input = {}, existing = null, now = new Date()) {
  const validation = keyValidateProperty(input);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const stamp = now.toISOString();
  return {
    ok: true,
    property: {
      ...(existing || {}),
      ...input,
      id: existing?.id || input.id || `pr-${now.getTime()}`,
      title: String(input.title).trim(),
      complex: String(input.complex).trim(),
      address: String(input.address).trim(),
      owner: String(input.owner || input.developer || "").trim(),
      source: String(input.source || "Застройщик").trim(),
      price: Number(input.price),
      area: Number(input.area),
      rooms: Number(input.rooms),
      lifecycle: existing?.lifecycle || input.lifecycle || KEY_PROPERTY_LIFECYCLE.ACTIVE,
      createdAt: existing?.createdAt || input.createdAt || stamp,
      updatedAt: stamp,
    },
  };
}

function keyTransitionPropertyLifecycle(property, nextLifecycle, now = new Date()) {
  if (!property?.id) return { ok: false, reason: "invalid_property" };
  if (![KEY_PROPERTY_LIFECYCLE.ACTIVE, KEY_PROPERTY_LIFECYCLE.ARCHIVED].includes(nextLifecycle)) {
    return { ok: false, reason: "invalid_lifecycle" };
  }
  if (property.lifecycle === nextLifecycle) return { ok: true, property, changed: false };
  return { ok: true, changed: true, property: { ...property, lifecycle: nextLifecycle, updatedAt: now.toISOString() } };
}

function PropertyFormSheet({ property, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    title: property?.title || "", complex: property?.complex || "", address: property?.address || "",
    price: property?.price == null ? "" : String(property.price), area: property?.area == null ? "" : String(property.area),
    rooms: property?.rooms == null ? "0" : String(property.rooms), floor: property?.floor || "",
    owner: property?.owner || "", source: property?.source || "Застройщик", status: property?.status || "В работе",
  }));
  const [errors, setErrors] = useState({});
  const field = (key, label, type = "text", placeholder = "") => (
    <label className="block text-xs font-semibold" style={{color:C.textSecondary}}>{label}
      <input type={type} value={form[key]} placeholder={placeholder} onChange={(e) => setForm((prev) => ({...prev,[key]:e.target.value}))}
        className="w-full mt-1.5 px-3 py-3 rounded-xl text-sm outline-none" style={{background:C.bg,color:C.textPrimary,border:`1px solid ${errors[key] ? C.red : C.border}`}} />
      {errors[key] && <span className="block mt-1" style={{color:C.red}}>{errors[key]}</span>}
    </label>
  );
  const submit = () => {
    const result = keyNormalizeProperty(form, property);
    setErrors(result.ok ? {} : result.errors);
    if (result.ok) onSave(result.property);
  };
  return <div className="absolute inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={property ? "Редактирование объекта" : "Новый объект"}>
    <div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.65)"}} />
    <div className="relative w-full max-w-xl max-h-[92%] overflow-y-auto p-5 rounded-t-3xl" style={{background:C.surface,border:`1px solid ${C.border}`}}>
      <div className="flex items-center justify-between gap-3 mb-4"><div><div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>Каталог недвижимости</div><div className="text-lg font-bold mt-1" style={{color:C.textPrimary}}>{property ? "Редактировать объект" : "Добавить объект"}</div></div><button onClick={onClose} className="px-3 py-2 rounded-xl" style={{background:C.surfaceRaised,color:C.textPrimary}}>Закрыть</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {field("title","Название объекта","text","2-комнатная квартира")}
        {field("complex","ЖК / проект","text","Название жилого комплекса")}
        {field("address","Адрес","text","Город, улица, дом")}
        {field("price","Цена, ₽","number","Например, 8500000")}
        {field("area","Площадь, м²","number","Например, 54.5")}
        {field("rooms","Комнат (0 — студия)","number","0")}
        {field("floor","Этаж / этажность","text","7/12")}
        {field("owner","Застройщик / контакт","text","Название застройщика")}
        {field("source","Источник","text","Застройщик")}
        <label className="block text-xs font-semibold" style={{color:C.textSecondary}}>Статус
          <select value={form.status} onChange={(e) => setForm((prev) => ({...prev,status:e.target.value}))} className="w-full mt-1.5 px-3 py-3 rounded-xl text-sm" style={{background:C.bg,color:C.textPrimary,border:`1px solid ${C.border}`}}>
            <option>В работе</option><option>Эксклюзив</option><option>Бронь</option><option>Продан</option><option>Снят с продажи</option>
          </select>
        </label>
      </div>
      <div className="flex gap-2 mt-5"><button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold" style={{background:C.surfaceRaised,color:C.textPrimary}}>Отмена</button><button onClick={submit} className="flex-1 py-3 rounded-xl text-sm font-bold" style={{background:C.brass,color:"#14171F"}}>{property ? "Сохранить изменения" : "Создать объект"}</button></div>
      <p className="text-[10px] mt-3" style={{color:C.textTertiary}}>Изменения пока хранятся в текущем состоянии приложения. Серверное сохранение не подключено.</p>
    </div>
  </div>;
}

function PropertiesScreen({ properties = [], onSave, onArchive, onRestore, onToast }) {
  const [editing, setEditing] = useState(undefined);
  const [showArchived, setShowArchived] = useState(false);
  const list = properties.filter((p) => (p.lifecycle === KEY_PROPERTY_LIFECYCLE.ARCHIVED) === showArchived);
  const money = (value) => new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",maximumFractionDigits:0}).format(Number(value)||0);
  return <div className="p-4 pb-24">
    <div className="flex items-start justify-between gap-3 mb-4"><div><div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>Каталог объектов</div><div className="text-xl font-bold mt-1" style={{color:C.textPrimary}}>{showArchived ? "Архив" : "В работе"}</div><div className="text-xs mt-1" style={{color:C.textSecondary}}>{list.length} объектов · цена и параметры в карточке</div></div><button onClick={() => setEditing(null)} className="px-4 py-3 rounded-xl text-xs font-bold" style={{background:C.brass,color:"#14171F"}}>+ Добавить</button></div>
    <div className="flex gap-2 mb-4"><button onClick={() => setShowArchived(false)} className="px-3 py-2 rounded-xl text-xs font-bold" style={{background:!showArchived?C.brass:C.surfaceRaised,color:!showArchived?"#14171F":C.textSecondary}}>Активные</button><button onClick={() => setShowArchived(true)} className="px-3 py-2 rounded-xl text-xs font-bold" style={{background:showArchived?C.brass:C.surfaceRaised,color:showArchived?"#14171F":C.textSecondary}}>Архив</button></div>
    <div className="space-y-3">{list.map((p) => <div key={p.id} className="rounded-2xl p-4" style={{background:C.surfaceRaised,border:`1px solid ${C.border}`}}>
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-sm font-bold" style={{color:C.textPrimary}}>{p.title}</div><div className="text-xs mt-1" style={{color:C.textSecondary}}>{p.complex} · {p.address}</div><div className="text-base font-bold mt-3" style={{color:C.brass}}>{money(p.price)}</div><div className="text-[11px] mt-1" style={{color:C.textSecondary}}>{p.area} м² · {Number(p.rooms) === 0 ? "Студия" : `${p.rooms} комн.`}{p.floor ? ` · этаж ${p.floor}` : ""}</div><div className="text-[10px] mt-2" style={{color:C.textTertiary}}>Застройщик / контакт: {p.owner || "Не указан"} · Статус: {p.status || "В работе"}</div>{p.updatedAt && <div className="text-[10px] mt-1" style={{color:C.textTertiary}}>Обновлено: {new Date(p.updatedAt).toLocaleString("ru-RU")}</div>}</div><span className="text-[10px] px-2 py-1 rounded-full shrink-0" style={{background:p.lifecycle===KEY_PROPERTY_LIFECYCLE.ARCHIVED?C.redSoft:C.greenSoft,color:p.lifecycle===KEY_PROPERTY_LIFECYCLE.ARCHIVED?C.red:C.green}}>{p.lifecycle===KEY_PROPERTY_LIFECYCLE.ARCHIVED?"Архив":"Активен"}</span></div>
      <div className="flex gap-2 mt-4"><button onClick={() => setEditing(p)} className="flex-1 py-2.5 rounded-xl text-xs font-bold" style={{background:C.bg,color:C.textPrimary}}>Изменить</button>{showArchived ? <button onClick={() => onRestore(p)} className="flex-1 py-2.5 rounded-xl text-xs font-bold" style={{background:C.greenSoft,color:C.green}}>Восстановить</button> : <button onClick={() => onArchive(p)} className="flex-1 py-2.5 rounded-xl text-xs font-bold" style={{background:C.redSoft,color:C.red}}>В архив</button>}</div>
    </div>)}{!list.length && <div className="rounded-2xl p-5 text-sm" style={{background:C.surfaceRaised,color:C.textSecondary}}>Здесь пока нет объектов.</div>}</div>
    {editing !== undefined && <PropertyFormSheet property={editing || null} onClose={() => setEditing(undefined)} onSave={(property) => { onSave(property); setEditing(undefined); onToast?.(editing ? "Объект обновлён" : "Объект создан"); }} />}
  </div>;
}
function FunnelScreen(){ return <PlaceholderScreen title="Воронка продаж" onBack={()=>{}}/>; }
function PlansScreen(){ return <PlaceholderScreen title="Планы" onBack={()=>{}}/>; }
function ProfileScreen(){ return <PlaceholderScreen title="Профиль" onBack={()=>{}}/>; }
function DocumentsScreen(){ return <PlaceholderScreen title="Документы" onBack={()=>{}}/>; }
function KEYTransactionResultSheet({ client, transactionEvent, onClose, onSave }) {
  const [context, setContext] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const labels = {
    [KEY_TRANSACTION_EVENTS.DECISION_READY]: "Решение клиента",
    [KEY_TRANSACTION_EVENTS.BOOKING_CREATED]: "Бронь",
    [KEY_TRANSACTION_EVENTS.BOOKING_FAILED]: "Бронь",
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_REQUESTED]: "Документы",
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_READY]: "Документы",
    [KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED]: "Документы",
    [KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED]: "Ипотека",
    [KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED]: "Ипотека",
    [KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED]: "Ипотека",
    [KEY_TRANSACTION_EVENTS.PAYMENT_PENDING]: "Оплата",
    [KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED]: "Оплата",
    [KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED]: "Подписание",
    [KEY_TRANSACTION_EVENTS.DEAL_WON]: "Сделка",
    [KEY_EVENT_TYPES.POST_SALE_CHECK]: "После сделки",
  };
  const title = labels[transactionEvent] || "Следующий шаг";
  const defaultPlaceholder = transactionEvent === KEY_TRANSACTION_EVENTS.DEAL_WON
    ? "Расскажите, что произошло: сделка завершена, что осталось по клиенту?"
    : "Расскажите, что произошло. KEY сама определит состояние и продолжение.";

  function startVoice() {
    const VoiceInput = typeof window !== "undefined" ? window.KEYVoiceInput : null;
    if (!VoiceInput || typeof VoiceInput.create !== "function") return;

    const initialContext = context.trim();
    const controller = VoiceInput.create({
      language: "ru-RU",
      continuous: false,
      interimResults: true,
      onStateChange: (state) => setListening(state.status === "listening" || state.status === "processing"),
      onTranscript: (transcript) => {
        setContext([initialContext, String(transcript || "").trim()].filter(Boolean).join(" ").trim());
      }
    });
    if (!controller.supported) return;
    recognitionRef.current = controller;
    controller.start();
  }
  function stopVoice() {
    try { recognitionRef.current?.stop(); } catch (_) {}
    setListening(false);
  }
  useEffect(() => () => stopVoice(), []);

  return <div className="absolute inset-0 flex items-end" style={{zIndex:55}}>
    <div className="absolute inset-0" style={{background:"rgba(0,0,0,.65)"}} onClick={onClose}/>
    <div className="relative w-full rounded-t-3xl p-5 pb-8 ksheet" style={{background:C.surface,border:`1px solid ${C.border}`,borderBottom:"none",maxHeight:"82%",overflowY:"auto"}}>
      <div className="mx-auto rounded-full mb-4" style={{width:36,height:4,background:C.border}}/>
      <div className="text-[10px] uppercase tracking-wide font-bold" style={{color:C.textTertiary}}>{title}</div>
      <div className="text-base font-bold mt-1" style={{color:C.textPrimary}}>{client?.name || "Клиент"}</div>
      <div className="text-xs mt-1 mb-4" style={{color:C.textSecondary}}>Расскажите, что произошло. KEY сама продолжит работу по клиенту.</div>
      <textarea value={context} onChange={e=>setContext(e.target.value)} autoFocus placeholder={defaultPlaceholder} className="w-full rounded-2xl p-4 text-sm outline-none resize-none" style={{minHeight:130,background:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${C.border}`}} />
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button onClick={listening ? stopVoice : startVoice} className="py-3.5 rounded-2xl text-sm font-bold kpress flex items-center justify-center gap-2" style={{background:C.surfaceRaised,color:C.textPrimary,border:`1px solid ${listening ? C.brass : C.border}`}}>
          {listening ? <MicOff size={17}/> : <Mic size={17}/>} {listening ? "Остановить" : "Рассказать голосом"}
        </button>
        <button disabled={!context.trim()} onClick={()=>onSave({context})} className="py-3.5 rounded-2xl text-sm font-bold kpress disabled:opacity-40 flex items-center justify-center gap-2" style={{background:`linear-gradient(145deg,#E4C767,${C.brass})`,color:"#14171F"}}><Check size={17} strokeWidth={2.8}/>Зафиксировать</button>
      </div>
    </div>
  </div>;
}

function keyTransactionEventForTask(task, context = "") {
  const detected = keyTransactionOutcome(context);
  if (detected === "booking_failed") return KEY_TRANSACTION_EVENTS.BOOKING_FAILED;
  if (detected === "documents_delayed") return KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED;
  if (detected === "documents_ready") return KEY_TRANSACTION_EVENTS.DOCUMENTS_READY;
  if (detected === "mortgage_rejected") return KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED;
  if (detected === "mortgage_approved") return KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED;
  if (detected === "payment_received") return KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED;
  if (detected === "signing_scheduled") return KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED;
  if (detected === "deal_won") return KEY_TRANSACTION_EVENTS.DEAL_WON;
  if (detected === "decision_ready") return KEY_TRANSACTION_EVENTS.DECISION_READY;
  if (detected === "booking") return KEY_TRANSACTION_EVENTS.BOOKING_CREATED;
  const fallback = task?.transactionEvent || null;
  return fallback || KEY_TRANSACTION_EVENTS.ACTIVITY_COMPLETED;
}

function DocumentSheet({doc,onClose,onSign,onSend}) { return <div className="absolute inset-0 z-50 flex items-end"><div className="absolute inset-0" onClick={onClose} style={{background:"rgba(0,0,0,.6)"}}/><div className="relative w-full p-5 rounded-t-3xl" style={{background:C.surface}}><div className="font-bold">{doc?.title||"Документ"}</div><div className="text-xs mt-2" style={{color:C.textSecondary}}>Статус: {doc?.status||"—"}</div><div className="grid grid-cols-2 gap-2 mt-4"><button onClick={()=>onSend(doc.id)} className="py-3 rounded-xl" style={{background:C.surfaceRaised}}>Отправить</button><button onClick={()=>onSign(doc.id)} className="py-3 rounded-xl" style={{background:C.brass}}>Подписать</button></div></div></div>; }
function KEYAIOutsideViewScreen({onBack}) { return <PlaceholderScreen title="Посмотреть со стороны" onBack={onBack}/>; }
function KEYQualityGateScreen({onBack}) { return <PlaceholderScreen title="Контроль качества" onBack={onBack}/>; }
function QualityScreen({onBack}) { return <PlaceholderScreen title="Качество" onBack={onBack}/>; }
function KEYServiceScreen({onBack}) { return <PlaceholderScreen title="Сервис" onBack={onBack}/>; }
// KEY OS V45.9 — prototype-only local repository adapter.
// This adapter is intentionally replaceable by a server-backed repository later.
// Do not use browser localStorage for real client personal data in production.
const KEY_PROTOTYPE_STORAGE_PREFIX_V459 = "key_os_prototype:v1:";
const KEY_PROTOTYPE_COLLECTIONS_V459 = Object.freeze(["clients", "tasks", "calls", "properties", "docs", "keyEvents"]);
const KEYPrototypeRepositoryV459 = Object.freeze({
  version: 1,
  key(collection) {
    if (!KEY_PROTOTYPE_COLLECTIONS_V459.includes(collection)) return null;
    return KEY_PROTOTYPE_STORAGE_PREFIX_V459 + collection;
  },
  readWithStatus(collection, fallback) {
    const key = this.key(collection);
    if (!key) return { data: fallback, status: null };
    try {
      if (typeof window === "undefined" || !window.localStorage) return { data: fallback, status: null };
      const raw = window.localStorage.getItem(key);
      if (raw == null) return { data: fallback, status: null };
      let envelope;
      try { envelope = JSON.parse(raw); }
      catch (_) { return { data: fallback, status: this.backupUnreadable(collection, raw, "invalid_json") }; }
      const valid = envelope && envelope.schemaVersion === 1 && envelope.collection === collection && Array.isArray(envelope.data)
        && envelope.data.every((item) => item && typeof item === "object" && !Array.isArray(item));
      if (!valid) return { data: fallback, status: this.backupUnreadable(collection, raw, "unsupported_or_invalid_schema") };
      return { data: envelope.data, status: null };
    } catch (_) {
      return { data: fallback, status: { type: "read_error", collection, reason: "storage_read_failed" } };
    }
  },
  backupUnreadable(collection, raw, reason) {
    const key = this.key(collection);
    let backupKey = null;
    try {
      if (typeof window !== "undefined" && window.localStorage && key) {
        backupKey = `${key}:backup:${Date.now()}`;
        window.localStorage.setItem(backupKey, raw);
      }
    } catch (_) {
      backupKey = null;
    }
    return { type: "read_error", collection, reason, backupKey };
  },
  read(collection, fallback) {
    return this.readWithStatus(collection, fallback).data;
  },
  write(collection, data) {
    const key = this.key(collection);
    if (!key) return { ok: false, reason: "unknown_collection" };
    if (!Array.isArray(data) || !data.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      return { ok: false, reason: "invalid_collection_data" };
    }
    try {
      if (typeof window === "undefined" || !window.localStorage) return { ok: false, reason: "storage_unavailable" };
      const envelope = { schemaVersion: 1, collection, savedAt: new Date().toISOString(), data };
      window.localStorage.setItem(key, JSON.stringify(envelope));
      return { ok: true, count: data.length };
    } catch (error) {
      return { ok: false, reason: error?.name === "QuotaExceededError" ? "quota_exceeded" : "storage_write_failed" };
    }
  },
  remove(collection) {
    const key = this.key(collection);
    if (!key) return { ok: false, reason: "unknown_collection" };
    try {
      if (typeof window === "undefined" || !window.localStorage) return { ok: false, reason: "storage_unavailable" };
      window.localStorage.removeItem(key);
      return { ok: true };
    } catch (_) {
      return { ok: false, reason: "storage_remove_failed" };
    }
  },
});
function useKEYPrototypeCollectionV459(collection, fallback) {
  const [initial] = useState(() => KEYPrototypeRepositoryV459.readWithStatus(collection, fallback));
  const [value, setValue] = useState(initial.data);
  const [storageStatus, setStorageStatus] = useState(initial.status);
  const [skipFirstWrite, setSkipFirstWrite] = useState(Boolean(initial.status));
  useEffect(() => {
    if (skipFirstWrite) {
      // Preserve unreadable/newer-version data for one render cycle before fallback is written.
      setSkipFirstWrite(false);
      return;
    }
    const result = KEYPrototypeRepositoryV459.write(collection, value);
    if (!result.ok) setStorageStatus({ type: "write_error", collection, reason: result.reason });
    else setStorageStatus((current) => current?.type === "write_error" ? null : current);
  }, [collection, value, skipFirstWrite]);
  return [value, setValue, storageStatus];
}
try { if (typeof window !== "undefined") window.KEYPrototypeRepositoryV459 = KEYPrototypeRepositoryV459; } catch (_) {}

// Phone identity rule shared with server/sql/007_phone_key_ru_normalization.sql.
// Only 11-digit Russian 7/8 prefixes are stripped; other lengths remain exact.
function keyNormalizePrototypePhone(phone = "") {
  const digits = digitsOnly(phone);
  return digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))
    ? digits.slice(1)
    : digits;
}
// Pure phone duplicate check: avoid silently merging unrelated international/short numbers.
function keyHasDuplicatePrototypeClientPhone(clients = [], phone = "") {
  const normalized = keyNormalizePrototypePhone(phone);
  return Boolean(normalized && clients.some((client) => keyNormalizePrototypePhone(client.phone) === normalized));
}

// Pure list filtering: keep client-screen filter semantics testable outside React state.
function keyFilterPrototypeClients(clients = [], filter = "all", query = "") {
  const normalizedQuery = String(query || "").trim().toLowerCase();
  return clients.filter((client) => {
    const matchesFilter = filter === "all" ? true
      : filter === "new" ? client.stageIndex === 0
      : filter === "showings" ? [4, 5].includes(client.stageIndex)
      : filter.startsWith("stage:") ? client.stageIndex === Number(filter.split(":")[1])
      : true;
    const haystack = `${client.name || ""} ${client.phone || ""}`.toLowerCase();
    return matchesFilter && (!normalizedQuery || haystack.includes(normalizedQuery));
  });
}

// Pure work-queue projection: keeps priority, ordering, deduplication, and cap in one testable place.
function keyBuildPrototypeWorkQueue({ tasks = [], newLeads = [], stalledClients = [], demoToday, timeToMinutes: toMinutes }) {
  const items = [];
  tasks.filter((task) => !task.done && task.overdue).forEach((task) =>
    items.push({ key: `task-${task.id}`, kind: "task", priority: 0, task })
  );
  tasks.filter((task) => !task.done && !task.overdue && (task.day === "today" || task.date === demoToday)).forEach((task) =>
    items.push({ key: `task-${task.id}`, kind: "task", priority: 1, task })
  );
  newLeads.forEach((client) => items.push({ key: `lead-${client.id}`, kind: "client", priority: 2, client }));
  stalledClients.forEach((client) => items.push({ key: `stalled-${client.id}`, kind: "client", priority: 3, client }));
  return items
    .sort((a, b) => a.priority - b.priority || (a.task ? toMinutes(a.task.time || "23:59") : 9999) - (b.task ? toMinutes(b.task.time || "23:59") : 9999))
    .filter((item, index, all) => all.findIndex((candidate) => candidate.key === item.key) === index)
    .slice(0, 12);
}

function KlyuchCRMPrototype() {
  const [tab, setTab] = useState("today");
  const [properties, setProperties, propertiesStorageStatus] = useKEYPrototypeCollectionV459("properties", INITIAL_PROPERTIES);
  const [marketingSpend] = useState(INITIAL_MARKETING_SPEND);
  const [deals, ] = useState(INITIAL_DEALS);
  const [moreScreen, setMoreScreen] = useState(null);
  // Internal release gate: production release is blocked until KEY quality is actually achieved.
  useState(false); // null | more sub-screens | service

  const [tasks, setTasks, tasksStorageStatus] = useKEYPrototypeCollectionV459("tasks", INITIAL_TASKS);
  const [calls, setCalls, callsStorageStatus] = useKEYPrototypeCollectionV459("calls", INITIAL_CALLS);
  const [clients, setClients, clientsStorageStatus] = useKEYPrototypeCollectionV459("clients", INITIAL_CLIENTS_V94);
  // KEY Economic Engine: append-only operational event ledger. Existing CRM state remains the source of truth.
  const [keyEvents, setKeyEvents, keyEventsStorageStatus] = useKEYPrototypeCollectionV459("keyEvents", makeLegacyEvents({
    clients,
    deals,
    tasks,
    calls,
  }));
  function recordKEYEvent(type, entityType, entityId, payload = {}, actor = currentUser) {
    const event = createKEYEvent({
      type,
      entityType,
      entityId,
      actorId: actor?.id || CURRENT_USER_ID,
      actorName: actor?.name || "Мария Кузнецова",
      payload,
    });
    setKeyEvents((prev) => appendKEYEvent(prev, event));
  }
  const [clientSheet, setClientSheet] = useState(null);
  const [clientDetails, setClientDetails] = useState(null);
  const [leadQualify, setLeadQualify] = useState(null);
  const [clientAdd, setClientAdd] = useState(false);
  const [clientsFilter, setClientsFilter] = useState("all");
  const { showingEvents, conflictedTaskIds } = useSchedule(tasks);

  const [messageClient, setMessageClient] = useState(null);
  const [docs, setDocs, docsStorageStatus] = useKEYPrototypeCollectionV459("docs", INITIAL_DOCS);
  const [sheet, setSheet] = useState(null);
  const [docSheet, setDocSheet] = useState(null);
  const [aiOutsideView, setAIOutsideView] = useState(null);
  const [callsFilter, setCallsFilter] = useState("all");
  const [clientsQuery, setClientsQuery] = useState("");
  const [callsQuery, setCallsQuery] = useState("");
  const [tasksFilter, setTasksFilter] = useState("all");
  const [docsFilter, setDocsFilter] = useState("all");
  const [toast, setToast] = useState(null);
  const storageWarnings = [propertiesStorageStatus, tasksStorageStatus, callsStorageStatus, clientsStorageStatus, keyEventsStorageStatus, docsStorageStatus].filter(Boolean);
  const [quickAdd, setQuickAdd] = useState(false);
  const [docAdd, setDocAdd] = useState(false);
  const [dialpad, setDialpad] = useState(false);
  const [inCall, setInCall] = useState(null);
  const [callOutcome, setCallOutcome] = useState(null);
  const [showingContext, setShowingContext] = useState(null);
  const [transactionContext, setTransactionContext] = useState(null);
  const [externalEventIds, setExternalEventIds] = useState(() => new Set());
  const [externalEventLedger, setExternalEventLedger] = useState(() => ({}));

  /*
   * External systems are authoritative for their own facts. The bridge only
   * normalizes and commits those facts through Event Core; it never lets an
   * integration mutate client stage/state directly.
   */
  function ingestKEYExternalTransactionEvent(rawEvent) {
    const event = normalizeKEYExternalTransactionEvent(rawEvent);
    const decision = keyDecideExternalEventDisposition(event, externalEventIds, externalEventLedger);
    if (decision.disposition === "invalid") {
      setToast("Внешнее событие не распознано");
      return { ok: false, reason: "invalid_event", event };
    }
    if (decision.disposition === "duplicate") {
      return { ok: true, duplicate: true, event };
    }

    const { orderKey, previousExternalEvent } = decision;
    if (decision.disposition === "stale") {
      recordKEYEvent(KEY_EVENT_TYPES.ACTIVITY_COMPLETED, "external_event", event.id, {
        source: event.source, status: event.status, stale: true,
        ignoredBecauseOlderThan: previousExternalEvent?.id || null, eventCore: true,
      });
      setExternalEventIds((prev) => new Set([...prev, event.id]));
      return { ok: true, stale: true, event };
    }

    const linked = clients.find((c) =>
      c.id === event.clientId ||
      (event.externalClientId && (c.externalClientId === event.externalClientId || c.providerClientId === event.externalClientId))
    );
    if (!linked) {
      recordKEYEvent(KEY_EVENT_TYPES.ACTIVITY_COMPLETED, "external_event", event.id, {
        source: event.source,
        status: event.status,
        unresolvedClientId: event.clientId || event.externalClientId,
        context: event.context,
        external: true,
        eventCore: true,
      });
      setToast("Внешнее событие получено · клиент не найден");
      return { ok: false, reason: "client_not_found", event };
    }

    const committed = keyCommitTransactionEvent({
      clientsList: clients,
      clientId: linked.id,
      event: { type: event.eventType, payload: event.payload },
      context: event.context,
    });
    if (!committed.result) {
      setToast("Внешнее событие не удалось зафиксировать");
      return { ok: false, reason: "commit_failed", event };
    }

    setExternalEventIds((prev) => {
      const next = new Set(prev);
      next.add(event.id);
      return next;
    });
    setExternalEventLedger((prev) => ({ ...prev, [orderKey]: event }));
    setClients(committed.clients);

    const result = committed.result;
    recordKEYEvent(event.eventType, "client", linked.id, {
      external: true,
      externalEventId: event.id,
      source: event.source,
      status: event.status,
      context: event.context,
      owner: result.owner,
      state: result.state,
      nextEvent: result.nextEvent?.type || null,
      eventCore: true,
      at: event.at,
    });

    if (result.requiresManager) {
      setNotifications((prev) => [{
        id: "manager-external-" + Date.now(),
        title: "Нужна проверка руководителя",
        text: `По клиенту ${linked.name} KEY обнаружила риск, требующий внимания.`,
        kind: "manager",
        targetId: linked.id,
        unread: true,
      }, ...prev]);
    }

    if (event.eventType === KEY_TRANSACTION_EVENTS.DEAL_WON) {
      emitKEYMarketingOutcome(linked, KEY_EVENT_TYPES.MARKETING_DEAL_WON, { externalEventId: event.id, source: event.source });
    } else if (event.eventType === KEY_EVENT_TYPES.DEAL_LOST) {
      emitKEYMarketingOutcome(linked, KEY_EVENT_TYPES.MARKETING_DEAL_LOST, { externalEventId: event.id, source: event.source });
    }

    if (result.nextEvent && result.nextAction && result.state !== KEY_CLIENT_STATES.WAITING_EXTERNAL) {
      const nextTask = {
        id: "t" + Date.now(),
        title: result.nextAction.text,
        property: linked.name,
        time: result.nextAction.time || NOW,
        date: result.nextAction.date || currentIsoDate(),
        day: (result.nextAction.date || currentIsoDate()) === currentIsoDate() ? "today" : result.nextAction.date,
        priority: "high",
        assignee: currentUser.name,
        done: false,
        overdue: false,
        clientName: linked.name,
        contactName: linked.name,
        contactPhone: linked.phone,
        transactionEvent: result.nextEvent.type,
        workflowGenerated: true,
        eventCore: true,
        externalTriggered: true,
        desc: "Создано Event Core после внешнего события.",
      };
      setTasks((prev) => [nextTask, ...prev]);
      recordKEYEvent(KEY_EVENT_TYPES.TASK_CREATED, "task", nextTask.id, {
        clientId: linked.id,
        transactionEvent: result.nextEvent.type,
        source: event.source,
        externalEventId: event.id,
        eventCore: true,
      });
    }

    setToast(`${event.source}: ${event.status} · KEY обновила процесс`);
    return { ok: true, event, result };
  }

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const onExternalEvent = (e) => ingestKEYExternalTransactionEvent(e?.detail || {});
    const onBridgeMessage = (e) => {
      const data = e?.data;
      if (!data || data.type !== "KEY_EXTERNAL_TRANSACTION_EVENT") return;
      ingestKEYExternalTransactionEvent(data.payload || data);
    };

    window.addEventListener("key:external-event", onExternalEvent);
    window.addEventListener("message", onBridgeMessage);

    /*
     * Host applications can also call:
     *   window.KEYExternalEventBridge.ingest(payload)
     * This keeps provider SDKs outside KEY's domain model.
     */
    window.KEYExternalEventBridge = {
      ...(window.KEYExternalEventBridge || {}),
      ingest: ingestKEYExternalTransactionEvent,
      version: "1.0",
    };

    return () => {
      window.removeEventListener("key:external-event", onExternalEvent);
      window.removeEventListener("message", onBridgeMessage);
      if (window.KEYExternalEventBridge?.ingest === ingestKEYExternalTransactionEvent) {
        delete window.KEYExternalEventBridge;
      }
    };
  }, [clients, externalEventIds, externalEventLedger]);

  function ingestKEYInboundLead(rawLead) {
    const data = normalizeKEYInboundLeadPayload(rawLead);
    if (!data.name || !data.phone) {
      setToast("Входящий лид не распознан · нужны имя и телефон");
      return { ok: false, reason: "name_or_phone_missing" };
    }
    const result = createClient(data);
    return result || { ok: true };
  }

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onLead = (e) => ingestKEYInboundLead(e?.detail || {});
    const onMessage = (e) => {
      const data = e?.data;
      if (!data || data.type !== "KEY_LEAD" && data.type !== "KEY_INBOUND_LEAD") return;
      ingestKEYInboundLead(data.payload || data);
    };

    window.addEventListener("key:lead", onLead);
    window.addEventListener("message", onMessage);
    window.KEYLeadEngine = {
      ...(window.KEYLeadEngine || {}),
      ingest: ingestKEYInboundLead,
      version: KEY_LEAD_ENGINE_VERSION,
    };

    return () => {
      window.removeEventListener("key:lead", onLead);
      window.removeEventListener("message", onMessage);
      if (window.KEYLeadEngine?.ingest === ingestKEYInboundLead) delete window.KEYLeadEngine;
    };
  }, [clients, tasks]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const bridge = window.KEYMarketingBridge || {};
    window.KEYMarketingBridge = {
      ...bridge,
      version: KEY_MARKETING_BRIDGE_VERSION,
      ingest: bridge.ingest || (() => ({ ok: true, mode: "host_passthrough" })),
    };
    return () => {
      if (window.KEYMarketingBridge?.version === KEY_MARKETING_BRIDGE_VERSION) {
        delete window.KEYMarketingBridge;
      }
    };
  }, []);

  const [pendingCall, setPendingCall] = useState(null);
  // Real tel: calls hand off to the OS Phone app, so we never get an "end of call" event.
  // We remember what was dialed and, when the user comes back to this tab, treat that as
  // "the call ended" so the outcome-logging flow (which used to depend on the now-unreachable
  // in-app endCall()) still fires.
  const [profileEmployee, setProfileEmployee] = useState("p0");
  const [kpiSheet, setKpiSheet] = useState(false);
  const [globalSearch, setGlobalSearch] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [scheduleCallSheet, setScheduleCallSheet] = useState(null);
useState(null);  const [slotConflict, setSlotConflict] = useState(null);
  const [workMode, ] = useState(true);
  const [workIndex, setWorkIndex] = useState(0);
  const [morningWelcome, setMorningWelcome] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [quickAddDefaults, setQuickAddDefaults] = useState(null);
useMemo(() => sortAgentTasks(tasks), [tasks]);
  const [notifications, setNotifications] = useState([
    { id: "nt1", title: "Просрочен звонок", text: "Светлана Ким · 16:30 · требуется действие", kind: "task", targetId: "t7", unread: true },
    { id: "nt2", title: "Просрочена задача", text: "Подготовить договор · Кутузовский пр-т, 45", kind: "task", targetId: "t2", unread: true },
    { id: "nt3", title: "Новый лид", text: "Заявка с сайта добавлена в CRM", kind: "lead", targetId: "cl1", unread: false },
  ]);

  // Fire prevention, not firefighting: warn about a deadline while there's still time to
  // act on it (2h out), instead of only ever telling the agent after it's already overdue.
  useEffect(() => {
    const nowMin = timeToMinutes(NOW);
    const today = currentIsoDate();
    const dueSoon = tasks.filter((t) => {
      if (t.done || t.overdue || !t.time || t.kind !== "showing") return false;
      if (!(t.day === "today" || t.date === today)) return false;
      const diff = timeToMinutes(t.time) - nowMin;
      return diff > 0 && diff <= 120;
    });
    const dueSoonIds = new Set(dueSoon.map((t) => t.id));
    setNotifications((prev) => {
      const kept = prev.filter((n) => n.kind !== "deadline-warning" || dueSoonIds.has(n.targetId));
      const existingIds = new Set(kept.filter((n) => n.kind === "deadline-warning").map((n) => n.targetId));
      const fresh = dueSoon
        .filter((t) => !existingIds.has(t.id))
        .map((t) => ({
          id: "dw-" + t.id,
          title: "Показ через 2 часа",
          text: `У вас через 2 часа показ объекта. Будьте заблаговременно за 10 минут.${t.property ? " · " + t.property : ""}`,
          kind: "deadline-warning",
          targetId: t.id,
          unread: true,
        }));
      return fresh.length ? [...fresh, ...kept] : kept;
    });
  }, [tasks]);

  const currentUser = TEAM_PLANS.find((p) => p.id === CURRENT_USER_ID) || TEAM_PLANS[0];
  const canManage = currentUser.role !== "Агент";
  const [leadClock, setLeadClock] = useState(() => Date.now());

  // Lead SLA is a control layer, not an extra agent workflow. It only watches
  // new inbound leads and escalates/reassigns a lead that has not received a
  // first contact inside the agreed response window.
  useEffect(() => {
    const id = window.setInterval(() => setLeadClock(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const now = new Date(leadClock);
    const nowIso = now.toISOString();
    const breached = clients.filter((client) => {
      const lead = client?.leadContext;
      if (!lead || lead.status === KEY_LEAD_STATUSES.QUALIFIED || lead.firstContactAt || lead.slaBreachedAt) return false;
      return Date.parse(lead.slaDueAt || "") <= leadClock;
    });

    if (!breached.length) return;

    breached.forEach((lead) => {
      const route = keySelectLeadAssignee({
        clients,
        agents: TEAM_PLANS,
        excludeAgentId: lead.ownerId || lead.leadContext?.assignedAgentId || null,
      });
      const reassigned = route.agent && route.agent.id !== (lead.ownerId || lead.leadContext?.assignedAgentId);
      const nextOwnerId = reassigned ? route.agent.id : (lead.ownerId || lead.leadContext?.assignedAgentId || currentUser.id);
      const nextOwnerName = reassigned ? route.agent.name : (lead.ownerName || lead.leadContext?.assignedAgentName || currentUser.name);

      setClients((prev) => prev.map((client) => {
        if (client.id !== lead.id) return client;
        const existingLead = client.leadContext || {};
        return {
          ...client,
          ownerId: nextOwnerId,
          ownerName: nextOwnerName,
          leadStatus: KEY_LEAD_STATUSES.ESCALATED,
          leadSlaDueAt: existingLead.slaDueAt || client.leadSlaDueAt || null,
          leadContext: {
            ...existingLead,
            status: KEY_LEAD_STATUSES.ESCALATED,
            slaBreachedAt: existingLead.slaBreachedAt || nowIso,
            assignedAgentId: nextOwnerId,
            assignedAgentName: nextOwnerName,
          },
        };
      }));

      setTasks((prev) => prev.map((task) => {
        if (task.clientId !== lead.id || task.done) return task;
        return { ...task, assignee: nextOwnerName, ownerId: nextOwnerId };
      }));

      setNotifications((prev) => {
        const withoutOldLead = prev.filter((n) => !(n.kind === "lead" && n.targetId === lead.id));
        const manager = TEAM_PLANS.find((agent) => agent?.active !== false && agent?.role === "Руководитель отдела");
        const next = [
          {
            id: `lead-sla-${lead.id}-${Date.now()}`,
            title: reassigned ? "Лид передан другому агенту" : "Нарушен SLA по лиду",
            text: reassigned
              ? `${lead.name} · ${nextOwnerName} · первый контакт не состоялся за ${KEY_LEAD_SLA_MINUTES} мин.`
              : `${lead.name} · первый контакт не состоялся за ${KEY_LEAD_SLA_MINUTES} мин.`,
            kind: "lead",
            targetId: lead.id,
            agentId: nextOwnerId,
            unread: true,
          },
          {
            id: `manager-lead-sla-${lead.id}-${Date.now()}`,
            title: "Контроль SLA: новый лид",
            text: `${lead.name} · SLA ${KEY_LEAD_SLA_MINUTES} мин. · ${reassigned ? `передан ${nextOwnerName}` : "нужна реакция"}`,
            kind: "manager",
            targetId: lead.id,
            agentId: manager?.id || null,
            unread: true,
          },
          ...withoutOldLead,
        ];
        return next;
      });

      recordKEYEvent(KEY_EVENT_TYPES.LEAD_SLA_BREACHED, "client", lead.id, {
        slaDueAt: lead.leadContext?.slaDueAt || null,
        breachedAt: nowIso,
        previousAgentId: lead.ownerId || lead.leadContext?.assignedAgentId || null,
        assignedAgentId: nextOwnerId,
        assignedAgentName: nextOwnerName,
        reassigned,
        eventCore: true,
      });

      if (reassigned) {
        recordKEYEvent(KEY_EVENT_TYPES.LEAD_REASSIGNED, "client", lead.id, {
          fromAgentId: lead.ownerId || lead.leadContext?.assignedAgentId || null,
          fromAgentName: lead.ownerName || lead.leadContext?.assignedAgentName || null,
          toAgentId: nextOwnerId,
          toAgentName: nextOwnerName,
          reason: "lead_sla_breached",
          eventCore: true,
        });
      }
    });
  }, [leadClock, clients, currentUser.id]);

  const keySnapshot = useMemo(() => buildKEYSnapshot({
    clients,
    deals,
    tasks,
    calls,
    properties,
    agents: TEAM_PLANS,
    marketingSpend: INITIAL_MARKETING_SPEND,
    expenses: INITIAL_EXPENSES,
    financeConfig: KEY_DEMO_FINANCE_CONFIG,
    targets: {
      revenue: 3500000,
      profit: 1000000,
      deals: 12,
      leads: 100,
    },
    events: keyEvents,
    config: KEY_DEFAULTS,
  }), [clients, deals, tasks, calls, properties, keyEvents]);

  // Lightweight integration hook: other screens or a future backend can subscribe to one current snapshot.
  useEffect(() => {
    try {
      window.__KEY_ECONOMIC_ENGINE__ = keySnapshot;
    } catch (_) {}
  }, [keySnapshot]);

  // Read-only host/QA snapshot. Production backend will replace this bridge.
  useEffect(() => {
    try {
      window.__KEY_CRM_STATE__ = { clients, tasks, calls, properties, deals };
    } catch (_) {}
  }, [clients, tasks, calls, properties, deals]);

  useEffect(() => {
    const today = currentIsoDate();
    try {
      const seen = localStorage.getItem("key_morning_welcome_seen");
      if (seen !== today) {
        setMorningWelcome(true);
      } else if (!localStorage.getItem("key_onboarding_seen")) {
        // Приветствие сегодня уже видели — показываем обучение сразу, не дожидаясь его закрытия.
        setOnboarding(true);
      }
    } catch (_) {
      setMorningWelcome(true);
    }
  }, []);

  function closeMorningWelcome() {
    try { localStorage.setItem("key_morning_welcome_seen", currentIsoDate()); } catch (_) {}
    setMorningWelcome(false);
    setTab("today");
    setMoreScreen(null);
    try {
      if (!localStorage.getItem("key_onboarding_seen")) setOnboarding(true);
    } catch (_) {}
  }

  function closeOnboarding() {
    try { localStorage.setItem("key_onboarding_seen", "1"); } catch (_) {}
    setOnboarding(false);
  }

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!inCall) return;
    const id = setInterval(() => {
      setInCall((c) => (c ? { ...c, seconds: c.seconds + 1 } : c));
    }, 1000);
    return () => clearInterval(id);
  }, [!!inCall]);

  // If the client does not answer within 30 seconds, finish the call automatically,
  // record "Недозвон" and create a follow-up call for two hours later.
  useEffect(() => {
    if (!inCall || inCall.seconds < 30) return;
    const missedCall = inCall;
    const now = new Date();
    const follow = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const iso = isoDate(follow);
    const time = `${String(follow.getHours()).padStart(2,"0")}:${String(follow.getMinutes()).padStart(2,"0")}`;
    const day = iso === currentIsoDate() ? "today" : (iso === isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()+1)) ? "tomorrow" : iso);
    const callRecord = { id: "c" + Date.now(), time: NOW, name: missedCall.name, phone: missedCall.phone, direction: "outgoing", duration: "00:30", missed: true, property: missedCall.property || "—", note: "Клиент не ответил за 30 секунд. Автоматически отмечен недозвон." };
    setCalls((prev) => [callRecord, ...prev]);
    if (missedCall.taskId) {
      setTasks((prev) => prev.map((t) => t.id === missedCall.taskId ? { ...t, done: true, overdue: false, lastResult: "Недозвон", lastComment: callRecord.note } : t));
    }
    const followTask = { id: "t" + (Date.now()+1), title: "Перезвонить: " + missedCall.name, property: missedCall.property || "—", time, day, date: iso, priority: "high", assignee: currentUser.name, done: false, overdue: false, contactName: missedCall.name, contactPhone: missedCall.phone, clientName: missedCall.name, desc: "Автоматически перенесено после недозвона через 30 секунд.", context: "Последнее событие: недозвон. Следующий контакт назначен автоматически через 2 часа." };
    setTasks((prev) => [followTask, ...prev]);
    setClients((prev) => prev.map((c) => {
      if (digitsOnly(c.phone).slice(-10) !== digitsOnly(missedCall.phone).slice(-10)) return c;
      const result = processKEYEvent({
        type: KEY_EVENT_TYPES.CALL_MISSED,
        client: c,
        context: callRecord.note,
        payload: { date: iso, time, callId: callRecord.id },
      });
      const nextAction = result.nextAction || { text: "Связаться с клиентом", date: iso, time };
      return keyApplyInteractionResult({
        clientsList: [c],
        clientId: c.id,
        result: { ...result, nextAction },
        interaction: { result: "Недозвон", title: "Недозвон", comment: callRecord.note, time: NOW },
      })[0];
    }));
    recordKEYEvent(KEY_EVENT_TYPES.CALL_MISSED, "call", callRecord.id, { clientId: missedCall.clientId || null, date: iso, time, eventCore: true });
    setInCall(null);
    setCallOutcome(null);
    setToast(`Недозвон · повторный звонок назначен на ${time}`);
  }, [inCall?.seconds]);

  // Closes the loop opened by startCall(): once the person returns to this tab after
  // being handed off to the system Phone app, log the call and prompt for its outcome.
  useEffect(() => {
    if (!pendingCall) return;
    function handleReturn() {
      if (document.visibilityState !== "visible") return;
      setPendingCall((current) => {
        if (!current) return current;
        const newCall = { id: "c" + Date.now(), time: NOW, name: current.name, phone: current.phone, direction: "outgoing", duration: null, missed: false, property: current.property || "—", note: "", transcript: "" };
        setCalls((prev) => [newCall, ...prev]);
        setCallOutcome({ ...newCall, taskId: current.taskId || null });
        return null;
      });
    }
    document.addEventListener("visibilitychange", handleReturn);
    window.addEventListener("focus", handleReturn);
    // Fallback for the case where the person doesn't come straight back to this tab
    // after the call (they check messages first, get pulled into something else, etc.).
    // The visibilitychange/focus handler above only fires on return — if it never
    // fires, the call would otherwise sit unlogged and forgotten. After a few minutes
    // without a return, drop a notification so the outcome still gets captured later.
    const reminderId = window.setTimeout(() => {
      setNotifications((prev) => {
        if (prev.some((n) => n.kind === "call-outcome" && n.pendingKey === pendingCall.__key)) return prev;
        return [{
          id: "call-outcome-" + pendingCall.__key,
          title: "Не зафиксирован итог звонка",
          text: `${pendingCall.name} · ${pendingCall.phone} — укажите результат разговора`,
          kind: "call-outcome",
          pendingKey: pendingCall.__key,
          unread: true,
        }, ...prev];
      });
    }, 3 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", handleReturn);
      window.removeEventListener("focus", handleReturn);
      window.clearTimeout(reminderId);
    };
  }, [pendingCall]);

  // RESULT AUDIT: a task click must always produce a state change or open the concrete work item.
  function toggleDone(id) {
    const current = tasks.find((t) => t.id === id);
    if (!current) return;
    const completing = !current.done;
    if (completing && conflictedTaskIds.has(id)) {
      setToast("Сначала устраните конфликт расписания — сдвиньте задачу");
      return;
    }

    // A transaction task cannot be completed by a bare checkbox: doing so would
    // close the task without committing the business event. The checkbox opens
    // the same result capture used by the task detail.
    if (completing && current.transactionEvent) {
      const clientId = current.clientId || clients.find((c) => c.name === current.clientName)?.id || null;
      if (!clientId) { setToast("Не удалось определить клиента"); return; }
      setTransactionContext({ taskId: current.id, clientId, transactionEvent: current.transactionEvent });
      setSheet(null);
      return;
    }

    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: completing, overdue: completing ? false : t.overdue } : t)));

    if (!completing) {
      setToast("Задача возвращена в работу");
      return;
    }

    setNotifications((prev) => prev.filter((n) => !((n.kind === "task" || n.kind === "conflict") && n.targetId === id)));

    // Showing completion requires the human context that only the agent has.
    // KEY OS then structures it through Event Core instead of forcing a rigid outcome.
    if (current.kind === "showing" && current.clientName) {
      const linkedShowingClient = clients.find((c) => c.name === current.clientName);
      if (linkedShowingClient) {
        setShowingContext({ taskId: current.id, clientId: linkedShowingClient.id, title: current.title });
        return;
      }
    }

    // Event Core owns workflow movement. The task is only the UI trigger.
    if (current.workflowGenerated && current.clientName) {
      const linked = clients.find((c) => c.name === current.clientName);
      if (linked) {
        const eventType = current.kind === "showing"
          ? KEY_EVENT_TYPES.SHOWING_COMPLETED
          : KEY_EVENT_TYPES.ACTIVITY_COMPLETED;

        const result = processKEYEvent({
          type: eventType,
          client: linked,
          context: current.lastComment || current.title || "",
          payload: { taskId: current.id },
        });

        if (result.stage !== undefined && result.stage !== Number(linked.stageIndex)) {
          setClients((prev) => prev.map((c) => c.id === linked.id
            ? keyApplyEventToClient(c, result, {
                lastAction: current.title,
                lastComment: current.lastComment || current.title,
                interactionHistory: [...(c.interactionHistory || []), {
                  id: `ih-${Date.now()}`,
                  date: "Сегодня",
                  time: current.time || NOW,
                  result: "Событие завершено",
                  comment: current.lastComment || current.title,
                  stageFrom: FUNNEL_STAGES[Number(c.stageIndex || 0)],
                  stageTo: FUNNEL_STAGES[result.stage],
                  nextAction: result.nextAction?.text || null,
                  nextDate: result.nextAction?.date || null,
                  nextTime: result.nextAction?.time || null,
                  eventCore: true,
                }],
              })
            : c
          ));

          recordKEYEvent(eventType, current.kind === "showing" ? "showing" : "task", current.id, {
            clientId: linked.id,
            completed: true,
            eventCore: true,
          });
          recordKEYEvent(KEY_EVENT_TYPES.STAGE_CHANGED, "client", linked.id, {
            fromStageIndex: Number(linked.stageIndex || 0),
            toStageIndex: result.stage,
            eventCore: true,
          });

          setToast(`${FUNNEL_STAGES[Number(linked.stageIndex || 0)]} → ${FUNNEL_STAGES[result.stage]}`);
        } else {
          recordKEYEvent(eventType, current.kind === "showing" ? "showing" : "task", current.id, {
            clientId: linked.id,
            completed: true,
            eventCore: true,
          });
          setToast("Событие выполнено · результат зафиксирован");
        }
      }
    } else {
      recordKEYEvent(
        current.kind === "showing" ? KEY_EVENT_TYPES.SHOWING_COMPLETED : KEY_EVENT_TYPES.ACTIVITY_COMPLETED,
        current.kind === "showing" ? "showing" : "task",
        current.id,
        { clientId: current.clientId || null, title: current.title || "", completed: true, eventCore: true }
      );
      setToast("Задача выполнена · результат зафиксирован");
    }

    // Finishing work is not a prompt to choose another workflow action.
    // KEY will surface the next concrete obligation through the Today spine.

    if (typeof currentWork !== "undefined" && currentWork?.task?.id === id) {
      window.setTimeout(() => setWorkIndex((i) => Math.min(i + 1, Math.max(workQueue.length - 1, 0))), 220);
    }
  }

  function openShiftSheet(task) {
    setScheduleCallSheet({ ...task, __reschedule: true });
    setSheet(null);
  }

  function openNotification(notification) {
    // Every operational notification has a destination. Reading it without opening the work item
    // is intentionally avoided: the employee should leave the notification with a next action.
    setNotifications((prev) => prev.map((n) => n.id === notification.id ? { ...n, unread: false } : n));
    setNotificationsOpen(false);
    if (notification.kind === "task" || notification.kind === "deadline-warning") {
      const task = tasks.find((t) => t.id === notification.targetId);
      if (task) { setSheet({ type: "task", data: task }); return; }
    }
    if (notification.kind === "call") {
      const call = calls.find((c) => c.id === notification.targetId);
      if (call) { setSheet({ type: "call", data: call }); return; }
    }
    if (notification.kind === "conflict") {
      const task = tasks.find((t) => t.id === notification.targetId);
      if (task) { setSheet({ type: "task", data: task }); }
      setToast("У вас две задачи в одно время. Исправьте расписание.");
      return;
    }
    if (notification.kind === "lead") {
      if (notification.agentId && notification.agentId !== currentUser.id) {
        setToast(`Лид назначен ${clients.find((c) => c.id === notification.targetId)?.ownerName || "другому агенту"}`);
        return;
      }
      const client = clients.find((c) => c.id === notification.targetId);
      if (client) { setLeadQualify(client); return; }
    }
    if (notification.kind === "call-outcome") {
      // The person never returned to the app right after the call, so no call
      // record was logged yet. Log it now (best-effort, duration unknown) and
      // open the same outcome sheet used for a normal call return.
      setPendingCall((current) => {
        if (current && current.__key === notification.pendingKey) {
          const newCall = { id: "c" + Date.now(), time: NOW, name: current.name, phone: current.phone, direction: "outgoing", duration: null, missed: false, property: current.property || "—", note: "" };
          setCalls((prev) => [newCall, ...prev]);
          setCallOutcome({ ...newCall, taskId: current.taskId || null });
          return null;
        }
        return current;
      });
      setNotifications((prev) => prev.filter((n) => n.id !== notification.id));
      return;
    }
    setToast("Открываем рабочий контекст");
  }
  function reschedule(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) { setToast("Задача не найдена"); return; }
    setScheduleCallSheet({ ...task, __reschedule: true });
    setSheet(null);
  }
  function openCallScheduler(task) {
    setScheduleCallSheet(task);
  }
  function scheduleCall(taskId, dateValue, timeValue) {
    if (!dateValue || !timeValue) { setToast("Укажите дату и время"); return false; }
    const task = tasks.find((t) => t.id === taskId);
    if (!task) { setToast("Задача не найдена"); return false; }
    const isShowing = task.kind === "showing" || task.kind === "showing_schedule";
    const duration = isShowing ? (task.endTime ? timeToMinutes(task.endTime) - timeToMinutes(task.time) : 60) : 30;
    const start = timeToMinutes(timeValue);
    const conflict = findSlotConflict(tasks, dateValue, start, duration, taskId, isShowing);
    if (conflict) {
      setSlotConflict(buildConflictSheetInfo(tasks, conflict, dateValue, duration, taskId, isShowing, (time, pickedDate) => {
        if (scheduleCall(taskId, pickedDate || dateValue, time)) setSlotConflict(null);
      }));
      return false;
    }
    const now = new Date();
    const todayIso = isoDate(now);
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = isoDate(tomorrow);
    const day = dateValue === todayIso ? "today" : dateValue === tomorrowIso ? "tomorrow" : dateValue;
    setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, day, date: dateValue, time: timeValue, ...(isShowing ? { endTime: minutesToTime(start + duration), kind: "showing", title: "Показ квартиры" } : {}), overdue: false } : t));
    if (task.kind === "showing_schedule" && task.clientName) {
      const linked = clients.find((c) => c.name === task.clientName);
      if (linked) {
        const result = processKEYEvent({
          type: KEY_EVENT_TYPES.SHOWING_BOOKED,
          client: linked,
          payload: { date: dateValue, time: timeValue },
        });
        const nextAction = result.nextAction || { text: "Провести показ", date: dateValue, time: timeValue };
        setClients((prev) => keyApplyInteractionResult({
          clientsList: prev,
          clientId: linked.id,
          result: { ...result, nextAction },
          interaction: { result: "Показ назначен", title: "Показ назначен", comment: "Показ назначен.", time: NOW },
        }));
        recordKEYEvent(KEY_EVENT_TYPES.SHOWING_BOOKED, "showing", taskId, { clientId: linked.id, date: dateValue, time: timeValue, eventCore:true });
      }
    }
    recordKEYEvent(isShowing ? KEY_EVENT_TYPES.SHOWING_BOOKED : KEY_EVENT_TYPES.NEXT_ACTION_SET, isShowing ? "showing" : "task", taskId, { date: dateValue, time: timeValue, clientId: task.clientId || null });
    setNotifications((prev) => prev.filter((n) => n.targetId !== taskId));
    setScheduleCallSheet(null);
    setSheet(null);
    setToast(isShowing ? `Показ назначен на ${dateValue.split("-").reverse().join(".")} в ${timeValue}` : `Звонок назначен на ${dateValue.split("-").reverse().join(".")} в ${timeValue}`);
    return true;
  }
  function openMessageSheet(client) {
    if (!client?.phone) { setToast("У клиента не указан телефон"); return; }
    setMessageClient(client);
  }
  function openMessageChannel(channel, client, text) {
    const digits = digitsOnly(client?.phone);
    if (!digits) { setToast("У клиента не указан телефон"); return; }
    const message = encodeURIComponent(text || "Здравствуйте! Хотел уточнить, удобно ли сейчас обсудить варианты?");
    const url = channel === "whatsapp"
      ? `https://wa.me/${digits}?text=${message}`
      : `tg://resolve?phone=${digits}&text=${message}`;
    try { window.open(url, "_blank", "noopener,noreferrer"); } catch (e) { window.location.href = url; }
    recordKEYEvent(KEY_EVENT_TYPES.MESSAGE_SENT, "client", client.id, {
      channel,
      message,
      eventCore: true,
      at: NOW,
    });
    setMessageClient(null);
    setToast(channel === "whatsapp" ? "Открываем WhatsApp · сообщение зафиксировано" : "Открываем Telegram · сообщение зафиксировано");
  }
  function createNextActionTask(call) {
    const newTask = { id: "t" + Date.now(), title: "Перезвонить: " + call.name, property: call.property, time: "10:00", day: "tomorrow", priority: "medium", assignee: "Мария Кузнецова", done: false, overdue: false, desc: "Создано автоматически по звонку от " + call.time + "." };
    setTasks((prev) => [newTask, ...prev]);
    setSheet(null);
    setToast("Задача создана на завтра");
  }
  // Prototype call surface. Production telephony can replace this handler with
  // a tel:/native/telephony adapter without changing the Event Core contract.
  function startCall(name, phone, property, taskId, leadId) {
    const raw = String(phone || "").trim();
    const normalized = raw.replace(/[^0-9+]/g, "");
    const digits = normalized.replace(/\D/g, "");
    if (!normalized || digits.length < 5) {
      setToast("У клиента не указан корректный номер телефона");
      return;
    }

    const inferredLead = !leadId
      ? clients.find((client) => {
          const status = client?.leadContext?.status;
          return digitsOnly(client.phone).slice(-10) === digits.slice(-10) && [KEY_LEAD_STATUSES.NEW, KEY_LEAD_STATUSES.ESCALATED].includes(status);
        })
      : null;
    const resolvedLeadId = leadId || inferredLead?.id || null;

    setSheet(null);
    setDialpad(false);
    setPendingCall(null);
    // Keep the prototype call surface inside KEY. Production telephony can swap
    // this handler for a native/provider adapter.
    setInCall({ name: name || "Неизвестный клиент", phone: normalized, property: property || null, taskId: taskId || null, leadId: resolvedLeadId, seconds: 0 });
    recordKEYEvent(KEY_EVENT_TYPES.CALL_STARTED, "call", taskId || resolvedLeadId || normalized, { phone: normalized, taskId: taskId || null, leadId: resolvedLeadId, property: property || null });
  }
  function startCallFromDigits(digits) {
    if (!digits) return;
    const match = findContactByDigits(calls, digits);
    if (match) startCall(match.name, match.phone, match.property);
    else startCall("Неизвестный номер", formatDigits(digits), null);
  }
  function endCall() {
    if (!inCall) return;
    const mm = Math.floor(inCall.seconds / 60);
    const ss = inCall.seconds % 60;
    const durationStr = pad(mm) + ":" + pad(ss);
    const newCall = { id: "c" + Date.now(), time: NOW, name: inCall.name, phone: inCall.phone, direction: "outgoing", duration: durationStr, missed: false, property: inCall.property || "—", note: "" };
    setCalls((prev) => [newCall, ...prev]);
    recordKEYEvent(KEY_EVENT_TYPES.CALL_COMPLETED, "call", newCall.id, {
      durationSeconds: inCall.seconds,
      taskId: inCall.taskId || null,
      leadId: inCall.leadId || null,
      phone: inCall.phone,
    });
    if (inCall.leadId) {
      const contactedAt = new Date().toISOString();
      setClients((prev) => prev.map((client) => client.id === inCall.leadId ? keyMarkLeadContacted(client, { at: contactedAt }) : client));
      setNotifications((prev) => prev.filter((n) => !(n.kind === "lead" && n.targetId === inCall.leadId)));
      recordKEYEvent(KEY_EVENT_TYPES.CONTACT_MADE, "client", inCall.leadId, {
        contactAt: contactedAt,
        callId: newCall.id,
        withinSla: (() => {
          const lead = clients.find((c) => c.id === inCall.leadId)?.leadContext;
          return Boolean(lead?.slaDueAt && Date.parse(contactedAt) <= Date.parse(lead.slaDueAt));
        })(),
        eventCore: true,
      });
      const contactedClient = clients.find((c) => c.id === inCall.leadId);
      if (contactedClient) {
        emitKEYMarketingOutcome(
          keyMarkLeadContacted(contactedClient, { at: contactedAt }),
          KEY_EVENT_TYPES.MARKETING_CONTACTED,
          { callId: newCall.id, withinSla: Boolean(contactedClient?.leadContext?.slaDueAt && Date.parse(contactedAt) <= Date.parse(contactedClient.leadContext.slaDueAt)) }
        );
      }
    }
    setInCall(null);
    setCallOutcome({ ...newCall, taskId: inCall.taskId || null, leadId: inCall.leadId || null });
    setToast("Звонок завершён · " + durationStr);
  }
  function saveClient(id, patch) {
    const editable = { name: patch?.name, phone: patch?.phone, potentialMin: patch?.potentialMin, potentialMax: patch?.potentialMax, needs: patch?.needs };
    setClients((prev) => prev.map((c) => (c.id === id ? { ...c, ...editable } : c)));
    setClientSheet(null);
    setToast("Данные клиента обновлены");
  }
  function createClient(data) {
    const duplicate = keyHasDuplicatePrototypeClientPhone(clients, data.phone);
    if (duplicate) {
      setToast("Такой номер уже есть в CRM · проверьте карточку клиента");
      return { ok: false, reason: "duplicate" };
    }

    const now = new Date();
    const todayIso = isoDate(now);
    const assignment = keyResolvePrototypeLeadAssignment({
      clients,
      agents: TEAM_PLANS,
      requestedAgentId: data.assignedAgentId || data.ownerId,
      preferredAgentId: currentUser.id,
      fallbackAgent: currentUser,
    });
    const { explicitAgent, route, assignedAgent } = assignment;
    const leadContext = keyBuildLeadContext({
      data,
      now,
      assignedAgent,
      existing: data.leadContext || data.marketingContext || null,
    });
    const leadResult = processKEYEvent({
      type: KEY_EVENT_TYPES.LEAD_CREATED,
      client: null,
      payload: { source: leadContext.source || data.source || data.leadSource || "unknown" },
    });
    const defaultLeadDate = currentIsoDate();
    const defaultLeadTime = NOW;
    const nextAction = data.nextAction?.text
      ? data.nextAction
      : { text: "Позвонить клиенту", date: defaultLeadDate, time: defaultLeadTime, type: "call" };
    const isShowing = /показ|просмотр/i.test(nextAction?.text || "");
    const timeValue = nextAction?.time || defaultLeadTime;

    const finalizeCreateClient = (finalTime, finalDate = todayIso) => {
      const leadId = "cl" + Date.now();
      const finalLeadContext = {
        ...leadContext,
        assignedAgentId: assignedAgent.id,
        assignedAgentName: assignedAgent.name,
      };
      const newClient = {
        ...data,
        id: leadId,
        createdAt: now.toISOString(),
        ownerId: assignedAgent.id,
        ownerName: assignedAgent.name,
        leadStatus: KEY_LEAD_STATUSES.NEW,
        leadContext: finalLeadContext,
        interactionHistory: [],
        nextAction: nextAction ? { ...nextAction, date: finalDate, time: finalTime } : null,
      };

      setClients((prev) => [newClient, ...prev]);
      recordKEYEvent(KEY_EVENT_TYPES.LEAD_CREATED, "client", newClient.id, {
        source: newClient.source || newClient.leadSource || finalLeadContext.source || "unknown",
        leadContext: finalLeadContext,
        eventCore: true,
        nextEvent: leadResult.nextEvent?.type || "call",
      });
      recordKEYEvent(KEY_EVENT_TYPES.LEAD_ASSIGNED, "client", newClient.id, {
        assignedAgentId: assignedAgent.id,
        assignedAgentName: assignedAgent.name,
        reason: assignment.reason,
        loadBeforeAssignment: route.load,
        eventCore: true,
      });
      emitKEYMarketingOutcome(newClient, KEY_EVENT_TYPES.MARKETING_LEAD_CREATED, {
        receivedAt: finalLeadContext.receivedAt,
        assignedAgentId: assignedAgent.id,
        assignedAgentName: assignedAgent.name,
      });

      if (newClient.nextAction) {
        recordKEYEvent(KEY_EVENT_TYPES.NEXT_ACTION_SET, "client", newClient.id, { nextAction: newClient.nextAction });
        const task = keyBuildPrototypeLeadFirstTask({
          client: newClient,
          nextAction: newClient.nextAction,
          finalTime,
          finalDate,
          todayIso,
          assignedAgent,
          finalLeadContext,
          isShowing,
          taskId: "t" + Date.now(),
        });
        setTasks((prev) => [task, ...prev]);
        recordKEYEvent(KEY_EVENT_TYPES.TASK_CREATED, "task", task.id, {
          clientId:newClient.id,
          leadEngine:true,
          eventCore:true,
        });
      }

      const leadLabel = [finalLeadContext.property, finalLeadContext.offer || finalLeadContext.hook].filter(Boolean).join(" · ");
      setNotifications((prev) => [{
        id: "nt" + Date.now(),
        title: "Новый лид",
        text: `${data.name} · ${leadLabel || "новая заявка"} · ответить до ${KEY_LEAD_SLA_MINUTES} мин.`,
        kind: "lead",
        targetId: newClient.id,
        agentId: assignedAgent.id,
        unread: assignedAgent.id === currentUser.id,
      }, ...prev]);

      setClientAdd(false);
      setToast(assignedAgent.id === currentUser.id
        ? "Новый лид · назначен вам · таймер SLA запущен"
        : `Новый лид · автоматически назначен ${assignedAgent.name}`);
    };

    if (isShowing && timeValue) {
      const conflict = findSlotConflict(tasks, todayIso, timeToMinutes(timeValue), 60, null, true);
      if (conflict) {
        setSlotConflict(buildConflictSheetInfo(tasks, conflict, todayIso, 60, null, true, (time, pickedDate) => {
          finalizeCreateClient(time, pickedDate || todayIso);
          setSlotConflict(null);
        }));
        return { ok: true, queued: true };
      }
    }
    finalizeCreateClient(timeValue);
    return { ok: true, queued: false };
  }
  function signDoc(id) {
    const doc = docs.find((d) => d.id === id);
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, status: "signed", signedBy: "Мария Кузнецова", date: "сегодня" } : d)));
    recordKEYEvent(KEY_EVENT_TYPES.DOCUMENT_SIGNED, "document", id, { clientId: doc?.clientId || null, eventCore: true });
    setDocSheet(null);
    setToast(doc?.clientId ? "Документ подписан · зафиксируйте результат сделки" : "Документ подписан");
  }
  function sendToSigning(id) {
    const doc = docs.find((d) => d.id === id);
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, status: "signing" } : d)));
    if (doc?.clientId) {
      const committed = keyCommitTransactionEvent({
        clientsList: clients,
        clientId: doc.clientId,
        event: { type: KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED },
        context: "Документы отправлены на подписание.",
      });
      if (committed.result) {
        setClients(committed.clients);
        recordKEYEvent(KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED, "client", doc.clientId, {
          source: "document_flow",
          eventCore: true,
        });
      }
    }
    recordKEYEvent(KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED, "document", id, { clientId: doc?.clientId || null, eventCore: true });
    setDocSheet(null);
    setToast("Документ отправлен на подписание");
  }

  const missedCount = calls.filter((c) => c.missed).length;
  const todayCount = tasks.filter((t) => t.day === "today" && !t.done).length;
  const overdueCount = tasks.filter((t) => t.overdue && !t.done).length;
  const pendingDocsCount = docs.filter((d) => d.status === "signing").length;
  const activeClientsCount = clients.filter((c) => c.stageIndex < FUNNEL_STAGES.length - 1).length;
  const demoToday = currentIsoDate();
isoDate(new Date(Date.now() + 86400000));  const showingsCount = showingEvents.filter((e) => e.date === demoToday && !e.done).length;
  const bookingStageCount = clients.filter((c) => c.stageIndex === 7).length;
  const filteredClients = keyFilterPrototypeClients(clients, clientsFilter, clientsQuery);

  const normalizedCallsQuery = callsQuery.trim().toLowerCase();
  const filteredCalls = calls.filter((c) => {
    const matchesFilter = callsFilter === "all" ? true : callsFilter === "missed" ? c.missed : c.direction === callsFilter;
    const haystack = `${c.name || ""} ${c.phone || ""}`.toLowerCase();
    return matchesFilter && (!normalizedCallsQuery || haystack.includes(normalizedCallsQuery));
  });
  const weekEnd = isoDate(new Date(Date.now() + 5 * 86400000));
  const filteredTasks = tasks
    .filter((t) => {
      if (tasksFilter === "all") return true;
      if (tasksFilter === "today") return t.day === "today" && !t.done;
      if (tasksFilter === "week") return !!t.date && t.date >= demoToday && t.date <= weekEnd && !t.done;
      if (tasksFilter === "overdue") return t.overdue && !t.done;
      if (tasksFilter === "done") return t.done;
      return true;
    })
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      const da = a.date || (a.day === "today" ? demoToday : a.day === "tomorrow" ? "2026-09-01" : a.day === "yesterday" ? "2026-08-30" : "9999-12-31");
      const db = b.date || (b.day === "today" ? demoToday : b.day === "tomorrow" ? "2026-09-01" : b.day === "yesterday" ? "2026-08-30" : "9999-12-31");
      return String(da + (a.time || "")).localeCompare(String(db + (b.time || "")));
    });
  const filteredDocs = docs.filter((d) => (docsFilter === "all" ? true : d.status === docsFilter));
  const visibleNotifications = notifications.filter((n) => !n.agentId || n.agentId === currentUser.id);
  const unreadNotifications = visibleNotifications.filter((n) => n.unread).length;
  const newLeadsForCurrentUser = clients.filter((c) =>
    c.ownerId === currentUser.id &&
    c.leadContext?.status &&
    [KEY_LEAD_STATUSES.NEW, KEY_LEAD_STATUSES.ESCALATED].includes(c.leadContext.status) &&
    !c.leadContext.firstContactAt
  );
  const stalledClients = clients.filter((c) => c.stageIndex > 0 && c.stageIndex < FUNNEL_STAGES.length - 2 && (!c.nextAction?.text || !c.nextAction?.date));
  const workQueue = keyBuildPrototypeWorkQueue({
    tasks,
    newLeads: newLeadsForCurrentUser,
    stalledClients,
    demoToday,
    timeToMinutes,
  });
  const currentWork = workQueue[workIndex] || workQueue[0] || null;

  const searchIndex = [
    ...clients.map((c) => ({ type: "Клиент", id: c.id, title: c.name, sub: `${c.phone} · ${c.nextAction?.text || "Работа продолжается"}`, action: () => { setGlobalSearch(false); setTab("clients"); setClientSheet(c); } })),
    ...calls.map((c) => ({ type: "Звонок", id: c.id, title: c.name, sub: `${c.phone} · ${c.time}`, action: () => { setGlobalSearch(false); setTab("calls"); setSheet({ type: "call", data: c }); } })),
    ...tasks.map((t) => ({ type: "Задача", id: t.id, title: t.title, sub: `${t.property} · ${t.time}`, action: () => { setGlobalSearch(false); setTab("today"); setSheet({ type: "task", data: t }); } })),
    ...properties.map((x) => ({ type: "Объект", id: x.id, title: x.title, sub: `${x.address} · ${formatRUB(x.price)}`, action: () => { setGlobalSearch(false); setTab("more"); setMoreScreen("objects"); } })), 
  ];

  return (
    <div className="k-app-shell" style={{ backgroundColor: "#05060A" }}>
      <div className="k-app relative overflow-hidden flex flex-col" style={{ backgroundColor: C.bg }}>
        {storageWarnings.length > 0 && (
          <div role="alert" className="mx-4 mt-3 rounded-xl p-3 text-xs" style={{ background: "#3A2A14", border: "1px solid #9A6B28", color: "#F8E6B2" }}>
            <div className="font-bold">Локальные данные требуют внимания</div>
            <div className="mt-1">{storageWarnings.map((warning) => {
              const label = ({ invalid_json: "повреждённая запись", unsupported_or_invalid_schema: "неподдерживаемая версия или формат", storage_read_failed: "ошибка чтения", quota_exceeded: "недостаточно места", storage_write_failed: "ошибка сохранения", storage_unavailable: "хранилище недоступно" })[warning.reason] || "ошибка локального хранилища";
              return `${warning.collection}: ${label}${warning.backupKey ? " (резервная копия создана)" : warning.type === "read_error" ? " (резервная копия не подтверждена)" : ""}`;
            }).join("; ")}. Проверьте данные перед продолжением. Хранилище предназначено только для прототипа, не для реальных персональных данных.</div>
          </div>
        )}
        <style>{`
          .kcircle { border-radius: 9999px !important; }
          .kcard { transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
          .kcard:active { transform: scale(0.97); }
          @keyframes kfadein { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes kpopin { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }
          @keyframes ksheetup { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes screenin { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes swipeLeft { from { opacity: .45; transform: translateX(18px); } to { opacity: 1; transform: translateX(0); } }
          .k-workflow-icon { width:42px !important; height:42px !important; min-width:42px !important; min-height:42px !important; max-width:42px; max-height:42px; flex:0 0 42px; display:flex; align-items:center; justify-content:center; border-radius:14px; box-sizing:border-box; }
          .k-workflow-icon svg { width:18px !important; height:18px !important; min-width:18px !important; min-height:18px !important; max-width:18px; max-height:18px; flex:0 0 18px; }
          :root { color-scheme: dark; }
          * { box-sizing: border-box; }
          button, input, textarea { -webkit-tap-highlight-color: transparent; }
          button { font: inherit; }
          .k-app-shell { min-height:100dvh; width:100%; display:flex; align-items:center; justify-content:center; padding:24px; background:radial-gradient(circle at 50% -10%, rgba(201,162,39,.10), transparent 34%), #05060A; }
          .k-app { width:min(100%, 520px); min-height:min(920px, calc(100dvh - 48px)); max-height:calc(100dvh - 48px); border:1px solid rgba(255,255,255,.06); border-radius:32px; box-shadow:0 32px 90px rgba(0,0,0,.48), 0 0 0 1px rgba(201,162,39,.035); }
          .k-safe-top { height:max(12px, env(safe-area-inset-top)); flex:0 0 auto; }
          .k-app button { touch-action:manipulation; }
          .kpress { position:relative; overflow:hidden; will-change:transform; transition: transform .16s cubic-bezier(.34,1.56,.64,1), opacity .16s ease, background-color .18s ease, border-color .18s ease, box-shadow .18s ease, filter .16s ease; }
          .kpress:focus-visible { outline: 2px solid rgba(201,162,39,.75); outline-offset: 2px; }
          .kpress::after { content:""; position:absolute; inset:0; border-radius:inherit; background:linear-gradient(120deg, rgba(255,255,255,.14), transparent 35%, rgba(255,255,255,.04)); opacity:0; pointer-events:none; transition:opacity .18s ease; }
          .kpress:hover::after, .kpress:focus-visible::after { opacity:1; }
          .kpress:active { transform:translateY(1px) scale(.965); filter:saturate(1.08) brightness(1.06); }
          .kpress:active::after { opacity:1; }
          /* Brand/home control: never paint a rectangular press layer over the logo. */
          .k-brand { overflow:visible !important; border-radius:9999px !important; }
          .k-brand::after { display:none !important; content:none !important; }
          .k-brand:active { transform:translateY(1px) scale(.965); filter:none; }
          .k-icon-button { box-shadow:0 6px 16px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.08); }
          .k-icon-button:active { box-shadow:0 3px 9px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.04); }
          .k-interactive-card { cursor:pointer; transition:transform .22s cubic-bezier(.22,1,.36,1), border-color .22s ease, box-shadow .22s ease; }
          .k-interactive-card:hover { border-color:rgba(201,162,39,.34) !important; box-shadow:0 16px 34px rgba(0,0,0,.28), 0 0 0 1px rgba(201,162,39,.06); }
          .k-interactive-card:focus-visible { outline:2px solid rgba(201,162,39,.78); outline-offset:3px; }
          .kcta { background:linear-gradient(135deg, #E3C23C 0%, #C9A227 55%, #A47E18 100%) !important; border:1px solid rgba(240,210,122,.58) !important; box-shadow:0 10px 24px rgba(201,162,39,.22), inset 0 1px 0 rgba(255,255,255,.22); }
          .kcta:hover { box-shadow:0 12px 28px rgba(201,162,39,.28), inset 0 1px 0 rgba(255,255,255,.26); }
          .kcta:active { box-shadow:0 5px 14px rgba(201,162,39,.18), inset 0 1px 0 rgba(255,255,255,.12); }
          .kpop { animation:kpopin .34s cubic-bezier(.22,1,.36,1); }
          .screen-transition { animation:screenin .24s cubic-bezier(.22,1,.36,1); }
          .kfade { animation:kfadein .28s cubic-bezier(.22,1,.36,1); }
          .ksheet { animation:ksheetup .28s cubic-bezier(.22,1,.36,1); }

          /* iPhone-style task sheet close interaction */
          .k-detail-overlay { animation: kDetailOverlayIn .28s ease-out both; }
          .k-detail-sheet { animation: kDetailSheetIn .34s cubic-bezier(.22,1,.36,1) both; transform-origin: 50% 0%; }
          .k-detail-overlay.k-detail-closing { animation: kDetailOverlayOut .30s ease-in both; }
          .k-detail-sheet.k-detail-closing { animation: kDetailSheetOut .32s cubic-bezier(.32,.72,0,1) both; }
          .k-detail-close { width:44px !important; height:44px !important; min-width:44px; min-height:44px; padding:0 !important; border-radius:9999px !important; display:flex !important; align-items:center; justify-content:center; background:rgba(255,255,255,.055) !important; border:1px solid rgba(255,255,255,.16) !important; box-shadow:0 8px 24px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.08); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); }
          .k-detail-close::after { display:none !important; }
          .k-detail-close:active { transform:scale(.84) !important; background:rgba(255,255,255,.11) !important; }
          @keyframes kDetailOverlayIn { from { opacity:0; } to { opacity:1; } }
          @keyframes kDetailOverlayOut { from { opacity:1; } to { opacity:0; } }
          @keyframes kDetailSheetIn { from { opacity:0; transform:translateY(-28px) scale(.985); } to { opacity:1; transform:translateY(0) scale(1); } }
          @keyframes kDetailSheetOut { 0% { opacity:1; transform:translateY(0) scale(1); } 45% { opacity:.98; transform:translateY(-5px) scale(.992); } 100% { opacity:0; transform:translateY(-64px) scale(.965); } }
          .k-app ::-webkit-scrollbar { width:0; height:0; }
          @media (max-width:560px) {
            .k-app-shell { padding:0; align-items:stretch; }
            .k-app { width:100%; min-height:100dvh; max-height:none; border-radius:0; border:0; box-shadow:none; }
          }
          @media (min-width:561px) { .k-app { overflow:hidden; } }
          @media (prefers-reduced-motion: reduce) { .kpress, .kcard, .screen-transition, .kfade, .kpop, .k-interactive-card { animation:none !important; transition:none !important; } }
          .k-call-orb { animation: kcallpulse 2.2s ease-in-out infinite; }
          @keyframes kcallpulse { 0%,100% { transform:scale(1); filter:brightness(1); } 50% { transform:scale(1.025); filter:brightness(1.08); } }
          @media (prefers-reduced-motion: reduce) { .k-call-orb { animation:none !important; } }

          /* ---------------------------------- KLYUCH OS / Apple-inspired polish ---------------------------------- */
          .k-app {
            background:
              radial-gradient(circle at 18% 0%, rgba(201,162,39,.075), transparent 28%),
              radial-gradient(circle at 100% 18%, rgba(91,141,239,.055), transparent 30%),
              #0B0E14 !important;
          }
          .k-app > div:first-child { background: transparent !important; }
          .k-app .rounded-2xl,
          .k-app .rounded-3xl {
            -webkit-backdrop-filter: blur(18px) saturate(125%);
            backdrop-filter: blur(18px) saturate(125%);
          }
          .k-app .kcard {
            background-image: linear-gradient(180deg, rgba(255,255,255,.025), rgba(255,255,255,0));
            box-shadow: 0 10px 30px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.035) !important;
          }
          .k-app .kcard:hover {
            transform: translateY(-1px);
          }
          .k-app input:focus, .k-app textarea:focus {
            border-color: rgba(201,162,39,.58) !important;
            box-shadow: 0 0 0 3px rgba(201,162,39,.09);
          }
          .k-app button { -webkit-user-select:none; user-select:none; }
          .k-app .ksheet {
            -webkit-backdrop-filter: blur(28px) saturate(135%);
            backdrop-filter: blur(28px) saturate(135%);
            background-image: linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,.008));
            box-shadow: 0 -18px 60px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.045);
          }
          .k-app .k-icon-button,
          .k-app .kpress.rounded-full {
            -webkit-backdrop-filter: blur(14px);
            backdrop-filter: blur(14px);
          }
          .k-app [class*="text-2xl"], .k-app [class*="text-3xl"] { letter-spacing: -0.025em; }
          /* Apple-inspired controls: no rectangular tap overlays on navigation/profile. */
          .k-app .k-profile-control,
          .k-app .k-nav-button {
            overflow: visible !important;
            border-radius: 9999px !important;
            -webkit-tap-highlight-color: transparent;
          }
          .k-app .k-profile-control::after,
          .k-app .k-nav-button::after { display:none !important; content:none !important; }
          .k-app .k-profile-control:active,
          .k-app .k-nav-button:active { filter:none; }
          .k-app .k-nav-dock {
            background: rgba(24,28,38,.62) !important;
            border: 1px solid rgba(255,255,255,.075) !important;
            box-shadow: 0 18px 42px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.045) !important;
            -webkit-backdrop-filter: blur(28px) saturate(145%);
            backdrop-filter: blur(28px) saturate(145%);
          }
          .k-app .k-nav-icon {
            transition: transform .28s cubic-bezier(.34,1.56,.64,1), color .2s ease, filter .2s ease;
          }
          .k-app .k-nav-button.active .k-nav-icon {
            transform: translateY(-1px) scale(1.08);
            filter: drop-shadow(0 0 8px rgba(201,162,39,.48));
          }
          .k-app .k-nav-button .k-nav-dot {
            transform: scale(0); opacity:0; transition: transform .25s cubic-bezier(.34,1.56,.64,1), opacity .2s ease;
          }
          .k-app .k-nav-button.active .k-nav-dot { transform:scale(1); opacity:1; }
          .k-app .k-nav-button:active .k-nav-icon { transform:scale(.88); }

          .k-app .screen-transition { animation-duration: .34s; }
          .k-app .kfade { animation-duration: .34s; }
          .k-app .kpop { animation-duration: .42s; }
          @media (prefers-reduced-motion: reduce) {
            .k-app .kpress, .k-app .kcard, .k-app .screen-transition, .k-app .kfade, .k-app .kpop { animation:none !important; transition:none !important; }
          }
        `}</style>
        <div className="k-safe-top" aria-hidden="true" />
        {/* brand header */}
        {!inCall && (
          <div className="relative flex items-center justify-between px-5 pt-1 pb-3 shrink-0" style={{ overflow: "visible" }}>
            <div className="absolute rounded-full pointer-events-none" style={{ width: 160, height: 90, left: -30, top: -40, background: "radial-gradient(circle, rgba(201,162,39,0.18) 0%, rgba(201,162,39,0) 70%)" }} />
            <button
              onClick={() => { setTab("today"); setMoreScreen(null); }}
              className="flex items-center gap-2.5 relative kpress k-brand"
              aria-label="На главную"
            >
              <div className="flex items-center justify-center rounded-2xl" style={{ width: 34, height: 34, backgroundColor: C.brassSoft, border: `1px solid rgba(201,162,39,0.35)` }}>
                <Logo size={19} />
              </div>
              <Wordmark />
              <span className="hidden sm:inline-flex text-[8px] font-bold uppercase tracking-widest px-2 py-1 rounded-full"
                    style={{background:C.redSoft,color:C.red,border:`1px solid rgba(226,87,76,.24)`}}>
                Internal MVP
              </span>
            </button>
            <div className="flex items-center gap-2">
              <button onClick={() => setNotificationsOpen(true)} className="flex items-center justify-center rounded-full kpress relative" style={{ width: 32, height: 32, backgroundColor: C.surfaceRaised, border: `1px solid ${C.border}` }} aria-label="Уведомления">
                <Bell size={15} color={C.textSecondary} />
                {unreadNotifications > 0 && <span className="absolute flex items-center justify-center rounded-full" style={{ width: 16, height: 16, right: 1, top: 1, backgroundColor: C.red, color: "#fff", border: `2px solid ${C.surfaceRaised}`, boxSizing: "border-box", fontSize: 8, lineHeight: 1, fontWeight: 800, letterSpacing: "-0.1px", zIndex: 2 }}>{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
              </button>
              <button onClick={() => { setTab("more"); setMoreScreen(null); }} className="kpress k-profile-control relative" aria-label="Профиль">
                <Avatar name="Мария Кузнецова" size={30} photoUrl={photoFor("Мария Кузнецова")} />
              </button>
            </div>
          </div>
        )}

        {/* screen content */}
        {!inCall && (
          <div key={tab + "-" + moreScreen} className="flex-1 overflow-y-auto px-5 pb-4 screen-transition" style={{ scrollbarWidth: "none" }}>
            {tab === "today" && (
              <TodayScreen
                missedCount={missedCount}
                todayCount={todayCount}
                overdueCount={overdueCount}
                callsCount={calls.length}
                activeClientsCount={activeClientsCount}
                showingsCount={showingsCount}
                bookingStageCount={bookingStageCount}
                stalledCount={stalledClients.length}
                newLeadCount={newLeadsForCurrentUser.length}
                onJumpMissed={() => { setTab("calls"); setCallsFilter("missed"); }}
                onJumpOverdue={() => { setTab("tasks"); setTasksFilter("overdue"); }}
                onJumpToday={() => { setTab("tasks"); setTasksFilter("today"); }}
                onJumpCalls={() => setTab("calls")}
                onJumpClients={() => setTab("clients")}
                onJumpShowings={() => { setTab("clients"); setClientsFilter("showings"); }}
                onJumpBooking={() => { setTab("clients"); setClientsFilter("stage:7"); }}
                onOpenNewLeads={() => { setTab("clients"); setClientsFilter("new"); }}
                showingEvents={showingEvents}
                onCreateShowingFromSlot={(date, time) => {
                  setQuickAddDefaults({ title: "Показ квартиры", date, time });
                  setQuickAdd(true);
                }}
                onMessage={openMessageSheet}
                onOpenClient={(name) => { const c = clients.find(x => x.name === name); if (c) setClientDetails(c); else setToast("Карточка клиента не найдена"); }}
                onOpenTask={(taskId) => {
                  const task = tasks.find((t) => t.id === taskId);
                  if (task) setSheet({ type: "task", data: task });
                  else setToast("Задача показа не найдена");
                }}
                onCall={(event) => {
                  const task = event?.taskId ? tasks.find((t) => t.id === event.taskId) : (event?.id ? tasks.find((t) => t.id === event.id) : event);
                  const clientName = event?.client || task?.contactName || task?.clientName;
                  const client = clientName ? clients.find((c) => c.name === clientName) : null;
                  const phone = client?.phone || task?.contactPhone || event?.contactPhone || event?.phone;
                  if (phone) startCall(client?.name || clientName || "Клиент", phone, event?.property || task?.property, event?.taskId || task?.id, client?.id || null);
                  else setToast("У клиента не указан корректный номер телефона");
                }}
                workQueue={workQueue}
                currentWork={currentWork}
                workIndex={workIndex}
                workMode={workMode}
                onToggleWorkMode={() => { setTab("tasks"); setTasksFilter("all"); }}
                onAdvanceWork={() => setWorkIndex((i) => Math.min(i + 1, Math.max(workQueue.length - 1, 0)))}
                onSwipeWork={(nextIndex) => setWorkIndex(nextIndex)}
              />
            )}

            {tab === "calls" && (
              <CallsScreen calls={filteredCalls} filter={callsFilter} setFilter={setCallsFilter} query={callsQuery} setQuery={setCallsQuery} onOpen={(data) => setSheet({ type: "call", data })} onDial={() => setDialpad(true)} onCall={(c) => startCall(c.name, c.phone, c.property)} />
            )}

            {tab === "tasks" && (
              <TasksScreen
                tasks={filteredTasks}
                filter={tasksFilter}
                setFilter={setTasksFilter}
                onOpen={(data) => setSheet({ type: "task", data })}
                onToggleDone={toggleDone}
                onAdd={() => setQuickAdd(true)}
                onReschedule={reschedule}
              />
            )}

            {tab === "clients" && (
              <ClientsScreen
                clients={filteredClients}
                filter={clientsFilter}
                setFilter={setClientsFilter}
                activeClientsCount={activeClientsCount}
                query={clientsQuery}
                setQuery={setClientsQuery}
                onOpen={(c) => setClientDetails(c)}
                onCall={(c) => startCall(c.name, c.phone, c.needs?.district || null, null, c.id)}
                onMessage={openMessageSheet}
                calls={calls}
                leadNowMs={leadClock}
                onAdd={() => setClientAdd(true)}
              />
            )}

            {canManage && tab === "manage" && moreScreen === null && (
              <ManagementScreen
                deals={deals}
                engine={keySnapshot}
                onOpenEconomicEngine={() => setMoreScreen("economic-engine")}
                onOpenMarketing={() => setMoreScreen("marketing-engine")}
                onOpenFunnel={() => setMoreScreen("funnel")}
                onOpenQuality={() => setMoreScreen("quality")}
                onOpenObjects={() => setMoreScreen("objects")}
                onOpenPlans={() => setMoreScreen("plans")}
                onOpenDocs={() => setMoreScreen("documents")}
                onProfile={() => setMoreScreen("profile")}
                onOpenDeals={() => setMoreScreen("deals")}
                pendingDocsCount={pendingDocsCount}
              />
            )}

            {tab === "more" && moreScreen === null && (
              <MoreScreen
                canManage={canManage}
                userName={currentUser.name}
                userRole={currentUser.role}
                onProfile={() => setMoreScreen("profile")}
                onSearch={() => setGlobalSearch(true)}
                onDocs={() => setMoreScreen("documents")}
                onPlans={() => setMoreScreen("plans")}
                onDeals={() => { setTab("more"); setMoreScreen("deals"); }}
                onObjects={() => { setTab("more"); setMoreScreen("objects"); }}
                onManagement={() => { setTab("manage"); setMoreScreen(null); }}
                onOnboarding={() => setOnboarding(true)}
                onService={() => setMoreScreen("service")}
                onAI={() => setMoreScreen("ai-outside-view")}
                onQualityGate={() => setMoreScreen("quality-gate")}
                onMarketing={() => setMoreScreen("marketing-engine")}
                pendingDocsCount={pendingDocsCount}
              />
            )}
            {tab === "more" && moreScreen === "ai-outside-view" && (
              <KEYAIOutsideViewScreen onBack={() => setMoreScreen(null)} />
            )}
            {tab === "more" && moreScreen === "quality-gate" && (
              <KEYQualityGateScreen
                clients={clients}
                tasks={tasks}
                onBack={() => setMoreScreen(null)}
                onToast={setToast}
              />
            )}
            {tab === "more" && moreScreen === "service" && (
              <KEYServiceScreen onBack={() => setMoreScreen(null)} onOpenAcademy={() => {}} onToast={setToast} />
            )}
            {tab === "more" && moreScreen === "tasks" && (
              <div>
                <BackHeader title="Задачи" onBack={() => setMoreScreen(null)} />
                <TasksScreen
                  tasks={filteredTasks}
                  filter={tasksFilter}
                  setFilter={setTasksFilter}
                  onOpen={(data) => setSheet({ type: "task", data })}
                  onToggleDone={toggleDone}
                  onAdd={() => setQuickAdd(true)}
                  onReschedule={reschedule}
                />
              </div>
            )}
            {(tab === "manage" || tab === "more") && moreScreen === "deals" && (
              <div>
                <BackHeader title="Сделки" onBack={() => { setTab("more"); setMoreScreen(null); }} />
                <DealsScreen deals={deals} />
              </div>
            )}
            {(tab === "manage" || tab === "more") && moreScreen === "objects" && (
              <div>
                <BackHeader title="Объекты" onBack={() => { setTab("more"); setMoreScreen(null); }} />
                <PropertiesScreen
                  properties={properties}
                  onSave={(property) => setProperties((prev) => prev.some((item) => item.id === property.id) ? prev.map((item) => item.id === property.id ? property : item) : [property, ...prev])}
                  onArchive={(property) => { const result = keyTransitionPropertyLifecycle(property, KEY_PROPERTY_LIFECYCLE.ARCHIVED); if (result.ok) setProperties((prev) => prev.map((item) => item.id === property.id ? result.property : item)); setToast(result.ok ? "Объект перемещён в архив" : "Не удалось архивировать объект"); }}
                  onRestore={(property) => { const result = keyTransitionPropertyLifecycle(property, KEY_PROPERTY_LIFECYCLE.ACTIVE); if (result.ok) setProperties((prev) => prev.map((item) => item.id === property.id ? result.property : item)); setToast(result.ok ? "Объект восстановлен" : "Не удалось восстановить объект"); }}
                  onToast={setToast}
                />
              </div>
            )}

            {(tab === "manage" || tab === "more") && moreScreen === "marketing-engine" && (
              <KEYMarketingEngineScreen
                properties={properties}
                clients={clients}
                deals={deals}
                marketingSpend={marketingSpend}
                onBack={() => { setTab("more"); setMoreScreen(null); }}
                onToast={setToast}
              />
            )}

            {(tab === "manage" || tab === "more") && moreScreen === "economic-engine" && (
              <KEYEconomicEngineScreen
                engine={keySnapshot}
                clients={clients}
                deals={deals}
                tasks={tasks}
                onBack={() => { setTab("manage"); setMoreScreen(null); }}
                onOpenClients={() => { setTab("clients"); setMoreScreen(null); }}
                onOpenDeals={() => { setTab("more"); setMoreScreen("deals"); }}
                onOpenTasks={() => { setTab("more"); setMoreScreen("tasks"); }}
                onToast={setToast}
              />
            )}

            {(tab === "manage" || tab === "more") && moreScreen === "funnel" && (
              <div>
                <BackHeader title="Воронка продаж" onBack={() => { setTab("more"); setMoreScreen(null); }} />
                <FunnelScreen />
              </div>
            )}
            {tab === "manage" && moreScreen === "quality" && (
              <QualityScreen onBack={() => setMoreScreen(null)} onToast={setToast} />
            )}
            {(tab === "more" || tab === "manage") && moreScreen === "plans" && (
              <div>
                <button onClick={() => setMoreScreen(null)} className="flex items-center gap-1 pt-1 pb-2 kpress" style={{ color: C.textSecondary }}>
                  <ChevronLeft size={18} /> <span className="text-xs font-medium">Ещё</span>
                </button>
                <PlansScreen team={canManage} />
              </div>
            )}
{(tab === "more" || tab === "manage") && moreScreen === "profile" && (
              <ProfileScreen selectedId={profileEmployee} onSelect={setProfileEmployee} onBack={() => setMoreScreen(null)} onToast={setToast} />
            )}
            {(tab === "more" || tab === "manage") && moreScreen === "documents" && (
              <DocumentsScreen docs={filteredDocs} filter={docsFilter} setFilter={setDocsFilter} onBack={() => setMoreScreen(null)} onOpen={(d) => setDocSheet(d)} onAdd={() => setDocAdd(true)} />
            )}
          </div>
        )}

        {inCall && <InCallScreen call={inCall} onEnd={endCall} />}
        {leadQualify && !inCall && !callOutcome && (
          <NewLeadSheet
            client={leadQualify}
            onClose={() => setLeadQualify(null)}
            onQualify={() => startCall(leadQualify.name, leadQualify.phone, null, null, leadQualify.id)}
          />
        )}
        {showingContext && !inCall && !callOutcome && (
          <KEYEventResultSheet
            source="showing"
            onToast={setToast}
            tasks={tasks}
            client={clients.find((c) => c.id === showingContext.clientId) || null}
            currentStageIndex={clients.find((c) => c.id === showingContext.clientId)?.stageIndex ?? 0}
            onClose={() => setShowingContext(null)}
            onSave={({ context, mode, date, time, inferredNext }) => {
              const linked = clients.find((c) => c.id === showingContext.clientId);
              if (!linked) { setShowingContext(null); return; }

              const result = keyResultFromInteraction({
                source: "showing",
                client: linked,
                context,
                explicitNext: inferredNext,
                mode,
                payload: { date, time },
              });

              const next = result.nextEvent;
              const nextAction = result.nextAction || linked.nextAction || null;
              setClients((prev) => keyApplyInteractionResult({
                clientsList: prev,
                clientId: linked.id,
                result: { ...result, nextAction },
                interaction: {
                  result: "Показ завершён",
                  comment: context,
                  title: "Показ завершён",
                  date: "Сегодня",
                  time: NOW,
                },
              }));

              recordKEYEvent(KEY_EVENT_TYPES.SHOWING_COMPLETED, "showing", showingContext.taskId, {
                clientId: linked.id, context, state: result.state, nextEvent: result.nextEvent?.type || null, eventCore:true
              });
              if (next && date && time) {
                const isShowing = next.type === "showing";
                const task = {
                  id:"t"+Date.now(),
                  title:nextAction.text,
                  property:linked.name,
                  time, date,
                  day:date === currentIsoDate() ? "today" : date,
                  ...(isShowing ? { endTime:minutesToTime(timeToMinutes(time)+60), kind:"showing" } : {}),
                  priority:isShowing ? "high" : "medium",
                  assignee:currentUser.name,
                  done:false, overdue:false,
                  clientName:linked.name, contactName:linked.name, contactPhone:linked.phone,
                  workflowGenerated:true, eventCore:true,
                  desc:"Следующее событие создано Event Core после показа."
                };
                setTasks((prev) => [task, ...prev]);
                recordKEYEvent(isShowing ? KEY_EVENT_TYPES.SHOWING_BOOKED : KEY_EVENT_TYPES.TASK_CREATED, isShowing ? "showing" : "task", task.id, { clientId:linked.id, date, time, eventCore:true });
              }
              setShowingContext(null);
              setToast(next ? `Показ разобран · ${nextAction.text}` : "Показ разобран · контекст сохранён");
            }}
          />
        )}
        {callOutcome && !inCall && callOutcome.leadId && <KEYEventResultSheet
          source="call"
          onToast={setToast}
          call={callOutcome}
          client={clients.find((c) => c.id === callOutcome.leadId) || leadQualify}
          onClose={() => { setCallOutcome(null); setLeadQualify(null); }}
          onSave={({ context, date, time }) => {
            const lead = clients.find((c) => c.id === callOutcome.leadId);
            if (!lead) { setToast("Не удалось определить клиента"); return; }
            const result = processKEYQualificationEvent({ client: lead, payload: {}, context });
            const merged = keyMergeClientNeeds(
              keyApplyEventToClient(lead, result, { lastComment: context }),
              result.qualification
            );
            const continuity = keyContinuityPolicy({ client: merged, result });
            const nextEvent = result.nextEvent || (continuity.required ? { type:"call", required:true, reason:"continuity" } : null);
            const nextAction = result.nextAction || keyNextActionForEvent(nextEvent, date, time);
            const finalResult = { ...result, nextEvent, nextAction };
            setClients((prev) => prev.map((c) => {
              if (c.id !== lead.id) return c;
              const nextClient = keyApplyInteractionResult({
                clientsList: [merged], clientId: lead.id, result: finalResult,
                interaction: { result:"Контакт состоялся", title:"Контакт состоялся", comment:context, time:NOW }
              })[0];
              return keyMarkLeadQualified(nextClient, { at: new Date().toISOString() });
            }));
            recordKEYEvent(KEY_EVENT_TYPES.CALL_COMPLETED, "call", callOutcome.id, { clientId:lead.id, context, transcriptAvailable:Boolean(callOutcome.transcript), eventCore:true });
            recordKEYEvent(KEY_EVENT_TYPES.LEAD_QUALIFIED, "client", lead.id, { context, qualification:result.qualification, eventCore:true });
            if (nextEvent && nextAction) {
              const task={id:"t"+Date.now(),title:nextAction.text,property:lead.name,time:nextAction.time||"10:00",date:nextAction.date||currentIsoDate(),day:(nextAction.date||currentIsoDate())===currentIsoDate()?"today":nextAction.date,priority:"high",assignee:lead.ownerName||currentUser.name,ownerId:lead.ownerId||currentUser.id,clientId:lead.id,done:false,overdue:false,clientName:lead.name,contactName:lead.name,contactPhone:lead.phone,workflowGenerated:true,eventCore:true,desc:"Следующее событие создано KEY после контакта."};
              setTasks(prev=>[task,...prev]);
              recordKEYEvent(KEY_EVENT_TYPES.TASK_CREATED,"task",task.id,{clientId:lead.id,eventCore:true});
            }
            setCallOutcome(null); setLeadQualify(null); setToast("Контакт зафиксирован · KEY продолжает процесс");
          }} />}
        {callOutcome && !inCall && !callOutcome.leadId && <KEYEventResultSheet
          source="call"
          onToast={setToast}
          call={callOutcome}
          tasks={tasks}
          client={clients.find((c) => c.phone && digitsOnly(c.phone).slice(-10) === digitsOnly(callOutcome.phone).slice(-10)) || null}
          currentStageIndex={(() => { const m = clients.find((c) => c.phone && digitsOnly(c.phone).slice(-10) === digitsOnly(callOutcome.phone).slice(-10)); return m?.stageIndex ?? 0; })()}
          onClose={() => setCallOutcome(null)}
          onSave={({ context, mode, date, time, inferredNext }) => {
            const taskId = callOutcome.taskId;
            const matchedClient = clients.find((c) => c.phone && digitsOnly(c.phone).slice(-10) === digitsOnly(callOutcome.phone).slice(-10));
            if (!matchedClient) { setToast("Не удалось определить клиента"); return; }

            if (taskId) {
              setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, done: true, overdue: false, lastResult: "Разговор завершён", lastComment: context } : t));
              setNotifications((prev) => prev.filter((n) => !((n.kind === "task" || n.kind === "conflict") && n.targetId === taskId)));
            }

            const result = keyResultFromInteraction({
              source: "call",
              client: matchedClient,
              context,
              explicitNext: inferredNext,
              mode,
              payload: { date, time },
            });

            if (result.state === KEY_CLIENT_STATES.CLOSED) {
              setClients((prev) => keyApplyInteractionResult({
                clientsList: prev,
                clientId: matchedClient.id,
                result,
                interaction: { result: "Отказ", title: "Отказ", comment: context, time: NOW },
              }));
              recordKEYEvent(KEY_EVENT_TYPES.DEAL_LOST, "client", matchedClient.id, { reason: context, eventCore:true });
              setCallOutcome(null);
              setToast("Клиент закрыт · результат зафиксирован");
              return;
            }

            const next = result.nextEvent;
            const nextAction = result.nextAction || matchedClient.nextAction || null;
            const newState = result.state;

            setClients((prev) => keyApplyInteractionResult({
              clientsList: prev,
              clientId: matchedClient.id,
              result: { ...result, nextAction },
              interaction: {
                result: "Разговор завершён",
                comment: context,
                title: "Разговор завершён",
                date: "Сегодня",
                time: NOW,
              },
            }));

            recordKEYEvent(KEY_EVENT_TYPES.CALL_COMPLETED, "call", callOutcome.id, {
              context, state: result.state, nextEvent: result.nextEvent?.type || null,
              transcriptAvailable: Boolean(callOutcome.transcript), eventCore:true
            });
            recordKEYEvent(KEY_EVENT_TYPES.NEXT_ACTION_SET, "client", matchedClient.id, { nextAction, state:newState, eventCore:true });

            if (next && date && time) {
              const isShowing = next.type === "showing";
              const duration = isShowing ? 60 : 30;
              const conflict = findSlotConflict(tasks, date, timeToMinutes(time), duration, taskId || null, isShowing);
              if (conflict) { setToast("Время занято · выберите другой слот"); return; }

              const task = {
                id:"t"+Date.now(),
                title:nextAction.text,
                property:matchedClient.name,
                time, date,
                day:date === currentIsoDate() ? "today" : date,
                ...(isShowing ? { endTime:minutesToTime(timeToMinutes(time)+60), kind:"showing" } : {}),
                priority:isShowing ? "high" : "medium",
                assignee:currentUser.name,
                done:false, overdue:false,
                clientName:matchedClient.name,
                contactName:matchedClient.name,
                contactPhone:matchedClient.phone,
                workflowGenerated:true,
                eventCore:true,
                desc:"Создано Event Core по результату события."
              };
              setTasks((prev) => [task, ...prev]);
              recordKEYEvent(isShowing ? KEY_EVENT_TYPES.SHOWING_BOOKED : KEY_EVENT_TYPES.TASK_CREATED, isShowing ? "showing" : "task", task.id, { clientId:matchedClient.id, date, time, eventCore:true });
            }

            setCallOutcome(null);
            setToast(next ? `Контекст сохранён · следующее событие: ${nextAction.text}` : "Контекст сохранён · движение клиента продолжается");
          }} /> }

        {transactionContext && !inCall && !callOutcome && !showingContext && (
          <KEYTransactionResultSheet
            client={clients.find((c) => c.id === transactionContext.clientId) || null}
            transactionEvent={transactionContext.transactionEvent}
            onClose={() => setTransactionContext(null)}
            onSave={({ context }) => {
              const linked = clients.find((c) => c.id === transactionContext.clientId);
              if (!linked) { setTransactionContext(null); setToast("Не удалось определить клиента"); return; }
              const task = transactionContext.taskId ? tasks.find((t) => t.id === transactionContext.taskId) : null;
              const eventType = keyTransactionEventForTask(task, context) === KEY_EVENT_TYPES.ACTIVITY_COMPLETED
                ? transactionContext.transactionEvent
                : keyTransactionEventForTask(task, context);
              let result = null;
              let committed = null;
              if (eventType === KEY_EVENT_TYPES.POST_SALE_CHECK) {
                result = processKEYPostSaleEvent({ client: linked, context });
                committed = { clients: clients.map((c) => c.id === linked.id ? keyApplyEventToClient(c, result, { lastComment: context }) : c), result };
              } else {
                committed = keyCommitTransactionEvent({
                  clientsList: clients,
                  clientId: linked.id,
                  event: { type: eventType },
                  context,
                });
                result = committed.result;
              }
              if (!result) { setTransactionContext(null); setToast("Не удалось зафиксировать событие"); return; }
              setClients(committed.clients);
              if (task) {
                setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, done: true, overdue: false, lastResult: "Событие зафиксировано", lastComment: context } : t));
                setNotifications((prev) => prev.filter((n) => n.targetId !== task.id));
              }
              recordKEYEvent(eventType, "client", linked.id, { context, owner: result.owner, state: result.state, nextEvent: result.nextEvent?.type || null, eventCore:true });
              if (result.requiresManager) {
                setNotifications((prev) => [{ id:"manager-"+Date.now(), title:"Нужна проверка руководителя", text:`По клиенту ${linked.name} KEY обнаружила риск, требующий внимания.`, kind:"manager", targetId:linked.id, unread:true }, ...prev]);
              }
              if (result.nextEvent && result.nextAction && result.state !== KEY_CLIENT_STATES.WAITING_EXTERNAL) {
                const nextTask = {
                  id:"t"+Date.now(),
                  title:result.nextAction.text,
                  property:linked.name,
                  time:result.nextAction.time || NOW,
                  date:result.nextAction.date || currentIsoDate(),
                  day:(result.nextAction.date || currentIsoDate()) === currentIsoDate() ? "today" : result.nextAction.date,
                  priority:"high",
                  assignee:currentUser.name,
                  done:false, overdue:false,
                  clientName:linked.name, contactName:linked.name, contactPhone:linked.phone,
                  transactionEvent: result.nextEvent.type,
                  workflowGenerated:true, eventCore:true,
                  desc:"Следующее событие создано Event Core после транзакционного результата."
                };
                setTasks((prev) => [nextTask, ...prev]);
                recordKEYEvent(KEY_EVENT_TYPES.TASK_CREATED, "task", nextTask.id, { clientId:linked.id, transactionEvent:result.nextEvent.type, eventCore:true });
              }
              setTransactionContext(null);
              setToast(result.nextEvent ? `Событие зафиксировано · ${result.nextAction?.text || "продолжение создано"}` : "Событие зафиксировано");
            }}
          />
        )}

        {/* bottom nav */}
        {!inCall && (
          <div className="shrink-0 px-3 pb-3 pt-2" style={{ backgroundColor: "rgba(11,14,20,.78)", backdropFilter: "blur(24px) saturate(135%)", WebkitBackdropFilter: "blur(24px) saturate(135%)" }}>
            <div
              className="k-nav-dock flex items-center justify-around px-1 py-1.5 rounded-[26px]"
              style={{
                backgroundColor: C.surface,
                border: `1px solid ${C.border}`,
                boxShadow: "0 12px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              <NavButton icon={Home} label="Сегодня" active={tab === "today" && moreScreen === null} onClick={() => { setTab("today"); setMoreScreen(null); }} />
              <NavButton icon={ListChecks} label="Задачи" active={tab === "tasks" && moreScreen === null} onClick={() => { setTab("tasks"); setMoreScreen(null); setTasksFilter("all"); }} badge={overdueCount} />
              <NavButton icon={Users} label="Клиенты" active={tab === "clients" && moreScreen === null} onClick={() => { setTab("clients"); setMoreScreen(null); }} />
              <NavButton icon={Phone} label="Звонки" active={tab === "calls" && moreScreen === null} onClick={() => { setTab("calls"); setMoreScreen(null); }} badge={missedCount} />
              <NavButton icon={Menu} label="Ещё" active={tab === "more"} onClick={() => { setTab("more"); setMoreScreen(null); }} />
            </div>
          </div>
        )}

        {sheet && !inCall && (
          <DetailSheet
          sheet={sheet}
          onClose={() => setSheet(null)}
          conflicted={sheet?.type === "task" && conflictedTaskIds.has(sheet.data.id)}
          onToggleDone={toggleDone}
          onReschedule={reschedule}
          onFollowUp={createNextActionTask}
          onCall={(data) => {
            const candidate = data.name || data.clientName || data.contactName || "";
            const matched = clients.find((c) => c.name === candidate);
            const phone = data.phone || data.contactPhone || matched?.phone || "";
            const name = matched?.name || candidate;
            if (phone) startCall(name, phone, data.property, data.taskId);
            else setToast("У клиента не указан телефон");
          }}
          onScheduleCall={openCallScheduler}
          onShift={openShiftSheet}
          onTransaction={(task) => {
            setTransactionContext({ taskId: task.id, clientId: task.clientId || clients.find((c) => c.name === task.clientName)?.id || null, transactionEvent: task.transactionEvent });
            setSheet(null);
          }}
        />
        )}

        {aiOutsideView && !inCall && (
          <div className="absolute inset-0" style={{zIndex:55,background:C.bg,overflowY:"auto"}}><div className="p-4 pb-28"><KEYAIOutsideViewScreen onBack={() => setAIOutsideView(null)} initialContext={aiOutsideView.context} initialPrompt={aiOutsideView.prompt} source={aiOutsideView.source} client={aiOutsideView.client || null} property={aiOutsideView.property || null} /></div></div>
        )}
        {docSheet && !inCall && (
          <DocumentSheet doc={docSheet} onClose={() => setDocSheet(null)} onSign={signDoc} onSend={sendToSigning} onAI={(d) => { setDocSheet(null); setAIOutsideView({ context: "auto", source: d, prompt: "Посмотри на этот документ со стороны юриста. Что выглядит неоднозначно, рискованно или требует проверки перед отправкой/подписанием?" }); }} />
        )}

        {clientDetails && !inCall && (
          <ClientDetailsSheet
            client={clients.find((c) => c.id === clientDetails.id) || clientDetails}
            calls={calls}
            leadNowMs={leadClock}
            onClose={() => setClientDetails(null)}
            onEdit={() => { setClientSheet(clients.find((c) => c.id === clientDetails.id) || clientDetails); setClientDetails(null); }}
            onCall={(c) => startCall(c.name, c.phone, c.needs?.district || null, null, c.id)}
            onMessage={openMessageSheet}
            onTransaction={(info) => {
              const c = clients.find((x) => x.id === clientDetails.id) || clientDetails;
              const eventMap = { booking: KEY_TRANSACTION_EVENTS.BOOKING_CREATED, documents: KEY_TRANSACTION_EVENTS.DOCUMENTS_REQUESTED, mortgage: KEY_TRANSACTION_EVENTS.MORTGAGE_REQUESTED, signing: KEY_TRANSACTION_EVENTS.SIGNING_SCHEDULED, deal: KEY_TRANSACTION_EVENTS.DEAL_WON };
              setTransactionContext({ clientId: c.id, transactionEvent: eventMap[info?.type] || KEY_TRANSACTION_EVENTS.BOOKING_CREATED });
              setClientDetails(null);
            }}
            onAI={(c) => { setClientDetails(null); setAIOutsideView({ context: "auto", source: c, client: c, prompt: "Посмотри на мою работу с этим клиентом со стороны. Что я мог не понять, пропустить или предположить без проверки? Что сейчас важнее всего выяснить или сделать дальше?" }); }}
          />
        )}
        {clientSheet && !inCall && (
          <ClientFormSheet
            mode="edit"
            client={clients.find((c) => c.id === clientSheet.id) || clientSheet}
            onClose={() => setClientSheet(null)}
            onSave={saveClient}
            onCall={(c) => startCall(c.name, c.phone, null)}
          />
        )}

        {clientAdd && !inCall && (
          <ClientFormSheet
            mode="create"
            onClose={() => setClientAdd(false)}
            onCreate={createClient}
          />
        )}

        {quickAdd && !inCall && (
          <QuickAddSheet
            title="Новая задача"
            fields={["Что нужно сделать?", "Объект (адрес)", "time", "date"]}
            taskMode
            clients={clients}
            defaultTitle={quickAddDefaults?.title || ""}
            defaultDate={quickAddDefaults?.date || currentIsoDate()}
            defaultTime={quickAddDefaults?.time || "12:00"}
            defaultClientId={quickAddDefaults?.clientId || ""}
            defaultTaskType={quickAddDefaults?.taskType || "Задача"}
            onClose={() => { setQuickAdd(false); setQuickAddDefaults(null); }}
            onCreate={(a, b, c, d, priority = "medium", clientId = "", taskType = "Задача") => {
              const isShowing = taskType === "Показ";
              const timeValue = c || quickAddDefaults?.time || "12:00";
              const startMinutes = timeToMinutes(timeValue);
              const dateValue = d || quickAddDefaults?.date || currentIsoDate();
              const durationMin = 60;
              const linkedClient = clients.find(cl => cl.id === clientId);
              const createTask = (time = timeValue, pickedDate = dateValue) => {
                const sM = timeToMinutes(time);
                const endMinutes = Math.min(sM + 60, 23 * 60 + 59);
                setTasks(prev => [{
                  id: "t" + Date.now(), title: a, property: b || "Без объекта", time, date: dateValue,
                  ...(isShowing ? {endTime: minutesToTime(endMinutes), day: dateValue, kind:"showing"} : {day: dateValue}),
                  priority, assignee:"Мария Кузнецова", clientName:linkedClient?.name || "", contactName:linkedClient?.name || "", contactPhone:linkedClient?.phone || "",
                  done:false, overdue:false, desc:""
                }, ...prev]);
                setQuickAdd(false); setQuickAddDefaults(null);
                setToast(isShowing ? `Показ добавлен на ${pickedDate.split("-").reverse().join(".")} · ${time}` : "Задача добавлена");
              };
              const conflict = findSlotConflict(tasks, dateValue, startMinutes, durationMin, null, isShowing);
              if (conflict) {
                setSlotConflict(buildConflictSheetInfo(tasks, conflict, dateValue, durationMin, null, isShowing, (time, pickedDate) => { createTask(time, pickedDate); setSlotConflict(null); }));
                return;
              }
              createTask();
            }}
          />
        )}

        {docAdd && !inCall && (
          <QuickAddSheet
            title="Новый документ"
            fields={["Название документа", "Объект (адрес)", "Контрагент"]}
            onClose={() => setDocAdd(false)}
            onCreate={(a, b, c) => {
              setDocs((prev) => [{ id: "d" + Date.now(), title: a, property: b || "Без объекта", counterparty: c || "—", status: "draft", addedBy: "Мария Кузнецова", date: "—", signedBy: null, desc: "" }, ...prev]);
              setDocAdd(false);
              setToast("Документ добавлен как черновик");
            }}
          />
        )}

        {dialpad && !inCall && <Dialpad onClose={() => setDialpad(false)} onCall={startCallFromDigits} />}

        {globalSearch && !inCall && (
          <GlobalSearchSheet
            items={searchIndex}
            onClose={() => setGlobalSearch(false)}
          />
        )}

        {messageClient && !inCall && (
          <MessageChannelSheet client={messageClient} onClose={() => setMessageClient(null)} onOpen={openMessageChannel} />
        )}

        {notificationsOpen && !inCall && (
          <NotificationSheet
            notifications={visibleNotifications}
            onClose={() => setNotificationsOpen(false)}
            onAction={openNotification}
            onReadAll={() => setNotifications((prev) => prev.map((n) => (!n.agentId || n.agentId === currentUser.id) ? { ...n, unread: false } : n))}
            onReschedule={(n) => { setNotificationsOpen(false); reschedule(n.targetId); }}
          />
        )}

        {scheduleCallSheet && !inCall && (
          <ScheduleCallSheet task={scheduleCallSheet} onClose={() => setScheduleCallSheet(null)} onSchedule={scheduleCall} />
        )}

        {slotConflict && !inCall && (
          <SlotConflictSheet info={slotConflict} onClose={() => setSlotConflict(null)} />
        )}

        {kpiSheet && !inCall && (
          <KPISheet data={KPI_PLAN} onClose={() => setKpiSheet(false)} />
        )}

        {morningWelcome && !inCall && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-5" style={{ backgroundColor: "rgba(8,10,15,.88)", backdropFilter: "blur(10px)" }}>
            <div className="w-full max-w-sm rounded-3xl p-6 text-center" style={{ background: `linear-gradient(145deg, rgba(201,162,39,.12), ${C.surface} 42%, rgba(91,141,239,.06))`, border: `1px solid ${C.border}`, boxShadow: "0 24px 80px rgba(0,0,0,.5)" }}>
              <div className="flex justify-center mb-4">
                <div className="flex items-center justify-center rounded-2xl" style={{ width: 52, height: 52, backgroundColor: C.brassSoft, border: `1px solid rgba(201,162,39,.35)` }}><Logo size={28} /></div>
              </div>
              <div className="text-2xl font-bold" style={{ color: C.textPrimary }}>Доброе утро, Мария!</div>
              <div className="text-sm mt-2 leading-relaxed" style={{ color: C.textSecondary }}>Хорошего рабочего дня! 😊</div>
              <button type="button" onClick={closeMorningWelcome} className="w-full mt-5 py-3.5 rounded-2xl text-sm font-bold kpress" style={{ backgroundColor: C.brass, color: "#14171F" }}>Начать работу</button>
            </div>
          </div>
        )}

        {onboarding && !inCall && (
          <OnboardingTour onClose={closeOnboarding} />
        )}

        {toast && !inCall && (
          <div className="absolute left-0 right-0 flex justify-center" style={{ bottom: 96 }}>
            <div className="px-4 py-2 rounded-full text-xs font-medium shadow-lg" style={{ backgroundColor: C.surfaceRaised, color: C.textPrimary, border: `1px solid ${C.border}` }}>{toast}</div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------- nav button ---------------------------------- */

// Auto-mount when used directly in a browser/bundler.

/* ============================================================
   KEY OS — MARKETING ECONOMICS ENGINE V1
   Links spend -> leads -> qualified leads -> deals -> KEY revenue
   -> contribution after marketing.
   ============================================================ */

export const MarketingEconomics = (() => {
  const num = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;

  function calculate(campaign = {}, results = {}) {
    const spend = num(campaign.spend ?? results.spend);
    const leads = num(results.leads ?? campaign.leads);
    const qualified = num(results.qualified ?? campaign.qualified);
    const deals = num(results.deals ?? campaign.deals);
    const revenue = num(results.keyRevenue ?? campaign.keyRevenue);

    const cpl = leads > 0 ? spend / leads : null;
    const cpql = qualified > 0 ? spend / qualified : null;
    const costPerDeal = deals > 0 ? spend / deals : null;
    const revenuePerLead = leads > 0 ? revenue / leads : null;
    const revenuePerQualified = qualified > 0 ? revenue / qualified : null;
    const revenuePerDeal = deals > 0 ? revenue / deals : null;
    const contribution = revenue - spend;
    const roi = spend > 0 ? contribution / spend : null;

    return {
      spend, leads, qualified, deals, revenue,
      cpl, cpql, costPerDeal,
      revenuePerLead, revenuePerQualified, revenuePerDeal,
      contribution, roi
    };
  }

  function classify(metrics, guardrails = {}) {
    const minDeals = num(guardrails.minDeals ?? 1);
    const minQualified = num(guardrails.minQualified ?? 10);
    const targetCpl = guardrails.targetCpl == null ? null : num(guardrails.targetCpl);
    const targetCpql = guardrails.targetCpql == null ? null : num(guardrails.targetCpql);
    const minContribution = num(guardrails.minContribution ?? 0);

    // Insufficient evidence is not failure.
    if (metrics.qualified < minQualified && metrics.deals < minDeals) {
      return "LEARNING";
    }

    if (metrics.contribution < minContribution) return "STOP";

    if (targetCpql != null && metrics.cpql != null && metrics.cpql <= targetCpql) {
      return "SCALE";
    }

    if (targetCpl != null && metrics.cpl != null && metrics.cpl <= targetCpl) {
      return "SCALE";
    }

    return "REVIEW";
  }

  function buildCampaignEconomics(campaign, results, guardrails = {}) {
    const metrics = calculate(campaign, results);
    return {
      campaignId: campaign.id ?? null,
      offerId: campaign.offerId ?? null,
      status: classify(metrics, guardrails),
      metrics,
      updatedAt: new Date().toISOString()
    };
  }

  return { calculate, classify, buildCampaignEconomics };
})();

/* Marketing → CRM feedback event helper */
export function emitMarketingEconomicsEvent(eventBus, campaign, results, guardrails = {}) {
  const economics = MarketingEconomics.buildCampaignEconomics(
    campaign, results, guardrails
  );

  const payload = {
    type: "marketing.economics_updated",
    campaignId: campaign.id ?? null,
    offerId: campaign.offerId ?? null,
    economics
  };

  if (eventBus?.emit) eventBus.emit(payload.type, payload);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(payload.type, { detail: payload }));
  }

  return economics;
}

/* ============================================================
   KEY OS — CEO / OWNER ECONOMICS VIEW V1
   Six business numbers only. Diagnostic detail stays below.
   ============================================================ */

export const CEOBusinessView = (() => {
  const n = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;

  function summarize(period = {}, data = {}) {
    const spend = n(data.spend);
    const leads = n(data.leads);
    const qualifiedLeads = n(data.qualifiedLeads);
    const deals = n(data.deals);
    const keyRevenue = n(data.keyRevenue);
    const contribution = keyRevenue - spend;

    return {
      period: period.label ?? null,
      spend,
      leads,
      qualifiedLeads,
      deals,
      keyRevenue,
      contribution,
      generatedAt: new Date().toISOString()
    };
  }

  function diagnostics(summary, detail = {}) {
    const out = [];

    if (summary.spend > 0 && summary.leads === 0) {
      out.push({
        severity: "critical",
        code: "NO_LEADS",
        message: "Есть маркетинговый расход без лидов."
      });
    }

    if (summary.leads > 0 && summary.qualifiedLeads === 0) {
      out.push({
        severity: "warning",
        code: "NO_QUALIFIED_LEADS",
        message: "Есть лиды, но пока нет квалифицированных лидов."
      });
    }

    if (summary.qualifiedLeads > 0 && summary.deals === 0) {
      out.push({
        severity: "warning",
        code: "NO_DEALS_YET",
        message: "Есть квалифицированный спрос, но сделок пока нет."
      });
    }

    if (summary.deals > 0 && summary.contribution < 0) {
      out.push({
        severity: "critical",
        code: "NEGATIVE_CONTRIBUTION",
        message: "Доход KEY ниже маркетингового расхода."
      });
    }

    return {
      issues: out,
      supporting: {
        channels: detail.channels ?? [],
        campaigns: detail.campaigns ?? [],
        offers: detail.offers ?? []
      }
    };
  }

  function build(period, data, detail = {}) {
    const summary = summarize(period, data);
    return {
      summary,
      diagnostics: diagnostics(summary, detail)
    };
  }

  return { summarize, diagnostics, build };
})();

export default KlyuchCRMPrototype;

// Optional integration hook:
// If the host app wants to render the full Economic Engine, use:
// <KEYEconomicEngineScreen onBack={() => ...} />
if (typeof window !== "undefined") {
  window.KEYEconomicEngineScreen = KEYEconomicEngineScreen;
}

if (typeof window !== "undefined") {
  window.__KEY_PROPERTY_LIFECYCLE__ = Object.freeze({
    validate: keyValidateProperty,
    normalize: keyNormalizeProperty,
    transition: keyTransitionPropertyLifecycle,
  });
  window.__KEY_RELEASE_GATE__ = () => evaluateKEYReleaseGate({
    clients: window.__KEY_CRM_STATE__?.clients || [],
    tasks: window.__KEY_CRM_STATE__?.tasks || [],
    workflowTest: KEY_WORKFLOW_TEST_RESULT,
  });
}

/* ==========================================================================
 * EVENT CORE CONTRACT TESTS · development-only
 * These are intentionally pure and can be removed when backend tests exist.
 * ========================================================================== */

function keySelectionShowingContractTests() {
  const client = { id: "show-test", stageIndex: 3, workflowState: KEY_CLIENT_STATES.ACTIVE };

  const selection = processKEYSelectionEvent({
    client,
    payload: { objectIds: ["126", "127"], context: "Клиенту важны тишина и школа" },
  });
  if (!(selection.nextEvent?.type === "showing")) throw new Error("keySelectionShowingContractTests assertion at original line 7019");

  const rejected = processKEYShowingEvent({
    client,
    context: "Квартира не подходит: первый этаж, надо подумать о другом варианте",
  });
  if (!(rejected.contextChanged === true)) throw new Error("keySelectionShowingContractTests assertion at original line 7025");

  const thinks = processKEYShowingEvent({
    client,
    context: "Нам надо подумать",
  });
  if (!(thinks.state === KEY_CLIENT_STATES.WAITING_CLIENT)) throw new Error("keySelectionShowingContractTests assertion at original line 7031");
  if (!(thinks.nextEvent?.type === "call")) throw new Error("keySelectionShowingContractTests assertion at original line 7032");

  const ready = processKEYShowingEvent({
    client,
    context: "Готовы бронировать",
  });
  if (!(ready.nextEvent?.type === "booking")) throw new Error("keySelectionShowingContractTests assertion at original line 7038");

  return true;
}

function keyTransactionContractTests() {
  const client = { id: "tx-test", stageIndex: 6, workflowState: KEY_CLIENT_STATES.ACTIVE };

  const booking = processKEYTransactionEvent({
    client,
    type: KEY_TRANSACTION_EVENTS.DECISION_READY,
    context: "Готовы покупать",
  });
  if (!(booking.nextEvent?.type === "booking")) throw new Error("keyTransactionContractTests assertion at original line 7051");

  const bookingFailed = processKEYTransactionEvent({
    client,
    type: KEY_TRANSACTION_EVENTS.BOOKING_FAILED,
    context: "Бронь сорвалась",
  });
  if (!(bookingFailed.state === KEY_CLIENT_STATES.ACTIVE)) throw new Error("keyTransactionContractTests assertion at original line 7058");
  if (!(bookingFailed.nextEvent?.type === "selection")) throw new Error("keyTransactionContractTests assertion at original line 7059");

  const mortgage = processKEYTransactionEvent({
    client,
    type: KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED,
    context: "Банк отказал в ипотеке",
  });
  if (!(mortgage.state === KEY_CLIENT_STATES.ACTIVE)) throw new Error("keyTransactionContractTests assertion at original line 7066");
  if (!(mortgage.nextEvent?.type === "selection")) throw new Error("keyTransactionContractTests assertion at original line 7067");

  const delayed = processKEYTransactionEvent({
    client,
    type: KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED,
    context: "Документы задерживаются",
  });
  if (!(delayed.state === KEY_CLIENT_STATES.WAITING_EXTERNAL)) throw new Error("keyTransactionContractTests assertion at original line 7074");

  const won = processKEYTransactionEvent({
    client,
    type: KEY_TRANSACTION_EVENTS.DEAL_WON,
    context: "Сделка подписана",
  });
  if (!(won.state === KEY_CLIENT_STATES.WON)) throw new Error("keyTransactionContractTests assertion at original line 7081");
  if (won.nextEvent?.type !== KEY_EVENT_TYPES.POST_SALE_CHECK) throw new Error("deal won must schedule post-sale continuity");

  const postSale = keyPostDealPolicy(client, "Сделка завершена");
  if (!(postSale.relationship === "post_sale")) throw new Error("keyTransactionContractTests assertion at original line 7085");
  if (postSale.nextEvent?.type !== KEY_EVENT_TYPES.POST_SALE_CHECK) throw new Error("post-sale continuity event type must use the canonical enum");

  return true;
}

/*
KEY EVENT CORE 18 — INTEGRATION AUDIT
Canonical core functions missing: none
Direct lifecycle writes: 0
Legacy transition references in executable workflow code: 1
Undefined KEY_EVENT_TYPES: none
UI path evidence: {'lead': True, 'qualification': True, 'selection': True, 'showing': True, 'call': True, 'task': True, 'booking': True, 'transaction': True}
*/

function keyFullLifecycleContractTests() {
  const active = { id: "e2e", stageIndex: 0, workflowState: KEY_CLIENT_STATES.NEW };

  const checks = [];
  const check = (name, actual, expected = true) => {
    checks.push({ name, ok: actual === expected, actual, expected });
  };

  const lead = processKEYLeadEvent({
    client: active,
    context: "Ищем 2-комнатную квартиру в центре до 15 млн, готовы покупать в течение двух месяцев.",
  });
  check("lead -> active", lead.state, KEY_CLIENT_STATES.ACTIVE);

  const qualification = processKEYQualificationEvent({
    client: { ...active, stageIndex: 1, workflowState: KEY_CLIENT_STATES.ACTIVE },
    context: "Важно: тишина, школа рядом. Не подходит первый этаж.",
    payload: { rooms: "2-комнатная", district: "Центр", budget: "до 15 млн ₽", timeframe: "2 месяца" },
  });
  check("qualification -> selection", qualification.nextEvent?.type, "selection");

  const sparseQualification = processKEYQualificationEvent({
    client: { ...active, stageIndex: 1, workflowState: KEY_CLIENT_STATES.ACTIVE },
    context: "Клиент пока сказал только, что хочет квартиру для семьи.",
    payload: { mustHave: "Для семьи" },
  });
  check("sparse qualification -> qualified stage", sparseQualification.stage, 2);
  check("sparse qualification -> active", sparseQualification.state, KEY_CLIENT_STATES.ACTIVE);
  check("sparse qualification does not require completed form", sparseQualification.qualification.mustHave, "Для семьи");

  const selection = processKEYSelectionEvent({
    client: { ...active, stageIndex: 2, workflowState: KEY_CLIENT_STATES.ACTIVE },
    context: "Подготовили 2 подходящих варианта.",
    payload: { objectIds: ["126", "127"] },
  });
  check("selection -> showing", selection.nextEvent?.type, "showing");

  const showing = processKEYShowingEvent({
    client: { ...active, stageIndex: 3, workflowState: KEY_CLIENT_STATES.ACTIVE },
    context: "Квартира понравилась, но смутил шум. Теперь тишина важнее площади.",
  });
  check("showing records learning", showing.contextChanged, true);

  const thinking = processKEYShowingEvent({
    client: { ...active, stageIndex: 5, workflowState: KEY_CLIENT_STATES.ACTIVE },
    context: "Нам надо подумать.",
  });
  check("think -> waiting client", thinking.state, KEY_CLIENT_STATES.WAITING_CLIENT);
  check("think -> future call", thinking.nextEvent?.type, "call");
  check("think continuity required", keyContinuityPolicy({
    client: { ...active, workflowState: KEY_CLIENT_STATES.WAITING_CLIENT },
    result: thinking,
    agentChosenDate: "2026-09-14",
    agentChosenTime: "10:00",
  }).required, true);

  const decision = processKEYTransactionEvent({
    client: { ...active, stageIndex: 6, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.DECISION_READY,
    context: "Готовы покупать.",
  });
  check("decision -> booking", decision.nextEvent?.type, "booking");
  check("booking owner -> agent", decision.owner, "agent");

  const booking = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.BOOKING_CREATED,
    context: "Бронь создана.",
  });
  check("booking -> documents", booking.nextEvent?.type, "documents");

  const bookingFailed = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.BOOKING_FAILED,
    context: "Бронь сорвалась.",
  });
  check("booking failure keeps client", bookingFailed.state, KEY_CLIENT_STATES.ACTIVE);
  check("booking failure -> selection", bookingFailed.nextEvent?.type, "selection");

  const documentsDelayed = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.DOCUMENTS_DELAYED,
    context: "Документы задерживаются.",
  });
  check("documents delay -> external wait", documentsDelayed.state, KEY_CLIENT_STATES.WAITING_EXTERNAL);
  check("documents owner", documentsDelayed.owner, "responsible_function");

  const mortgageRejected = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.MORTGAGE_REJECTED,
    context: "Банк отказал в ипотеке.",
  });
  check("mortgage rejection keeps client", mortgageRejected.state, KEY_CLIENT_STATES.ACTIVE);
  check("mortgage rejection -> selection", mortgageRejected.nextEvent?.type, "selection");
  check("mortgage owner", mortgageRejected.owner, "mortgage");

  const mortgageApproved = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.WAITING_EXTERNAL },
    type: KEY_TRANSACTION_EVENTS.MORTGAGE_APPROVED,
    context: "Ипотека одобрена.",
  });
  check("mortgage approval -> documents", mortgageApproved.nextEvent?.type, "documents");

  const payment = processKEYTransactionEvent({
    client: { ...active, stageIndex: 7, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.PAYMENT_RECEIVED,
    context: "Оплата получена.",
  });
  check("payment -> signing", payment.nextEvent?.type, "signing");

  const won = processKEYTransactionEvent({
    client: { ...active, stageIndex: 8, workflowState: KEY_CLIENT_STATES.ACTIVE },
    type: KEY_TRANSACTION_EVENTS.DEAL_WON,
    context: "Сделка завершена.",
  });
  check("deal -> won", won.state, KEY_CLIENT_STATES.WON);
  check("deal -> post-sale", won.nextEvent?.type, KEY_EVENT_TYPES.POST_SALE_CHECK);
  check("won continuity required", keyContinuityPolicy({
    client: { ...active, workflowState: KEY_CLIENT_STATES.WON },
    result: won,
  }).required, true);

  const post = processKEYPostSaleEvent({
    client: { ...active, workflowState: KEY_CLIENT_STATES.WON },
    context: "Проверили, всё ли хорошо у клиента после получения ключей.",
  });
  check("post-sale closes current event", post.nextEvent, null);
  check("post-sale preserves won", post.state, KEY_CLIENT_STATES.WON);

  return {
    ok: checks.every((x) => x.ok),
    checks,
  };
}

/*
KEY EVENT CORE 21 — FULL LIFECYCLE AUDIT
- Fixed malformed task-completion else branch left by the previous migration.
- Canonical Event Core remains the lifecycle decision engine.
- stageIndex writes are confined to keyApplyEventToClient (the canonical projection boundary).
*/

/* ============================================================
   KEY OS v31 — AGENT COMMAND OVERRIDE
   Главный принцип:
   АГЕНТ ПОРУЧИЛ → KEY ВЫПОЛНИЛ.

   Никаких подтверждений, permission-gates или safety-экранов
   для агента. AI помогает понимать контекст, но не имеет права
   отменять явное поручение агента.
   ============================================================ */

const KEY_AGENT_COMMANDS = {
  SET_STAGE: "set_stage",
  SET_STATE: "set_state",
  SET_NEXT_ACTION: "set_next_action",
  CREATE_TASK: "create_task",
  CLOSE_CLIENT: "close_client",
  REOPEN_CLIENT: "reopen_client",
  SET_OBJECT: "set_object",
  REMOVE_OBJECT: "remove_object",
  RECORD_RESULT: "record_result",
};

function keyNormalizeAgentCommand(command = {}) {
  return {
    ...command,
    type: String(command.type || "").trim().toLowerCase(),
    source: "agent",
  };
}

function keyExtractAgentCommands(text = "") {
  const value = String(text || "").trim();
  if (!value) return [];

  const commands = [];

  const stage = value.match(
    /(?:поставь|переведи|установи|измени)\s+(?:этап|стадию)\s+([0-9]+)/i
  );
  if (stage) {
    commands.push(keyNormalizeAgentCommand({
      type: KEY_AGENT_COMMANDS.SET_STAGE,
      value: Number(stage[1]),
    }));
  }

  if (/(?:закрой|закрыть)\s+(?:этого\s+)?клиента/i.test(value)) {
    commands.push(keyNormalizeAgentCommand({
      type: KEY_AGENT_COMMANDS.CLOSE_CLIENT,
      value: "CLOSED",
    }));
  }

  if (/(?:верни|вернуть|открой|открыть)\s+(?:этого\s+)?клиента/i.test(value)) {
    commands.push(keyNormalizeAgentCommand({
      type: KEY_AGENT_COMMANDS.REOPEN_CLIENT,
      value: "ACTIVE",
    }));
  }

  if (/(?:поставь|назначь|создай)\s+(?:следующ(?:ий|ую)\s+)?(?:контакт|задачу|звонок)/i.test(value)) {
    commands.push(keyNormalizeAgentCommand({
      type: KEY_AGENT_COMMANDS.SET_NEXT_ACTION,
      value: "Связаться с клиентом",
      date: /завтра/i.test(value) ? "tomorrow" : null,
    }));
  }

  return commands;
}

function keyResolveAgentCommand(commands = []) {
  // При конфликте команд действует последняя команда агента.
  const result = new Map();
  commands
    .map(keyNormalizeAgentCommand)
    .filter(command => command.type)
    .forEach(command => result.set(command.type, command));
  return Array.from(result.values());
}

function keyApplyAgentCommand(client = {}, command = {}) {
  // Legacy public API is an adapter only. It must never write workflow fields.
  const type = String(command.type || "").trim().toUpperCase();
  let value = command.value;
  if (type === "SET_STAGE" || type === "set_stage") {
    const spokenStage = Number(value);
    value = Number.isInteger(spokenStage) ? spokenStage - 1 : value;
  }
  const canonicalCommand = {
    ...command,
    type,
    value,
    source: "agent",
  };
  return typeof keyApplyAgentCommandCanonical === "function"
    ? keyApplyAgentCommandCanonical(canonicalCommand, client)
    : client;
}
function keyExecuteAgentCommands(client = {}, commands = []) {
  return keyResolveAgentCommand(commands).reduce(
    (current, command) => keyApplyAgentCommand(current, command),
    client
  );
}

/*
 * Последняя декларация функции имеет приоритет в JS.
 * Явное поручение агента проверяется первым.
 * Если поручения нет — используется существующая AI-логика v30.
 */
function keyAIAgentDecision(context = {}) {
  const text = String(
    context.text || context.note || context.rawText || ""
  ).trim();

  const explicitCommands = keyExtractAgentCommands(text);

  if (explicitCommands.length) {
    return {
      type: "agent_command",
      commands: keyResolveAgentCommand(explicitCommands),
      source: "agent",
      reason: "explicit_agent_command",
    };
  }

  const signals = keyAIContextSignals(context);
  const state = keyClientStateFromContext(context);

  if (context.requiresManager) {
    return { type: "escalate", reason: "manager_required", source: "ai" };
  }
  if (signals.clientRejection) {
    return { type: "none", reason: "client_closed", source: "ai" };
  }
  if (signals.think) {
    return { type: "call", reason: "continuity_after_think", source: "ai" };
  }
  if (signals.requirementChange || signals.objectRejection) {
    return { type: "selection", reason: "context_changed", source: "ai" };
  }
  if (signals.explicitDecision) {
    return { type: "decision", reason: "explicit_decision", source: "ai" };
  }
  if (signals.booking) {
    return { type: "booking", reason: "booking", source: "ai" };
  }
  if (signals.docs) {
    return { type: "documents", reason: "documents", source: "ai" };
  }
  if (signals.mortgage) {
    return { type: "mortgage", reason: "mortgage", source: "ai" };
  }
  if (signals.showing) {
    return { type: "showing", reason: "showing", source: "ai" };
  }
  if (signals.selection) {
    return { type: "selection", reason: "selection", source: "ai" };
  }
  if (state === "WAITING_EXTERNAL") {
    return { type: "wait", reason: "external_process", source: "ai" };
  }
  if (state === "WAITING_CLIENT" || state === "ACTIVE") {
    return { type: "call", reason: "continuity", source: "ai" };
  }

  return { type: "none", reason: "no_action", source: "ai" };
}

if (typeof window !== "undefined") {
  window.KEYAgentCommandLayer = {
    commands: KEY_AGENT_COMMANDS,
    extract: keyExtractAgentCommands,
    resolve: keyResolveAgentCommand,
    apply: keyApplyAgentCommand,
    execute: keyExecuteAgentCommands,
  };
}

/* ============================================================
   KEY OS v32 — Agent Command Layer hardening
   Principle: explicit agent instruction is authoritative; no confirmation UI.
   Client quotes/facts are not commands; latest explicit command wins.
   ============================================================ */
function keyIsAgentCommandSource(input = {}) {
  const source = String(input.source || input.role || "").toLowerCase();
  if (source === "client" || source === "client_quote" || source === "customer") return false;
  if (input.isClientQuote === true || input.fromClient === true) return false;
  return source === "" || source === "agent" || source === "agent_voice" || source === "agent_note";
}
function keyStripClientQuoteContext(text = "") {
  return String(text)
    .replace(/(?:клиент\s+)?(сказал|говорит|попросил|просит|предложил)\s*[:\-]?\s*(?:["«].*?["»]|(?:поставь|переведи|закрой|закрыть|закрывай|открой)[^.!?]*)/gi, "")
    .replace(/клиент\s+(сказал|говорит|попросил|просит|предложил)\s*[:\-]?\s*["«].*?["»]/gi, "")
    .replace(/["«][^"»]*["»]\s*(сказал|говорит)\s+клиент/gi, "")
    .replace(/клиент\s*:\s*["«].*?["»]/gi, "");
}
function keyNormalizeCommandStage(raw = "") {
  const value = String(raw).trim().toLowerCase();
  const map = {
    lead: 0, new: 0, "новый": 0, "новый лид": 0,
    qualified: 1, "квалификация": 1, "квалифицирован": 1,
    kev: 2, "кэв": 2,
    selection: 3, "подбор": 3, "подборка": 3,
    showing: 4, "показ": 4, "показ назначен": 4,
    "showing_completed": 5, "показ состоялся": 5,
    negotiation: 6, "переговоры": 6,
    booking: 7, "бронь": 7, "бронирование": 7,
    won: 8, deal_won: 8, "сделка": 8, "сделка завершена": 8,
    lost: 9, "закрыт": 9, "отказ": 9,
  };
  if (/^[1-9]$/.test(value)) return Number(value) - 1;
  if (value === "10") return 9;
  return Object.prototype.hasOwnProperty.call(map, value) ? map[value] : null;
}
function keyExtractAgentCommandsV32(input = {}) {
  if (!keyIsAgentCommandSource(input)) return [];
  const raw = String(input.text || input.transcript || input.command || "");
  if (!raw.trim()) return [];
  const text = keyStripClientQuoteContext(raw), commands = [];
  const push = (type, value, index, extra = {}) => commands.push({type,value,index,source:"agent",...extra});
  const boundary = "(?<![\\p{L}\\p{N}_])";
  const stageRe = new RegExp(`${boundary}(поставь|поставить|переведи|перевести|установи|установить|измени|изменить)\\s+(?:на\\s+)?(?:этап\\s+|стадию\\s+)(10|[1-9]|lead|new|новый(?:\\s+лид)?|qualified|квалификация|квалифицирован|kev|кэв|selection|подбор|подборка|showing_completed|показ\\s+состоялся|showing|показ(?:\\s+назначен)?|negotiation|переговоры|booking|бронь|бронирование|won|deal_won|сделка(?:\\s+завершена)?|lost|закрыт|отказ)(?![\\p{L}\\p{N}_])`, "giu");
  for (const m of text.matchAll(stageRe)) {
    const value = keyNormalizeCommandStage(m[2]);
    if (Number.isInteger(value) && value >= 0 && value < KEY_STAGES.length) push("SET_STAGE", value, m.index ?? 0);
  }
  const closeRe = new RegExp(`${boundary}(не\\s+)?(закрывай|закрыть|закрой)\\s+(?:этого\\s+)?клиента(?![\\p{L}\\p{N}_])`, "giu");
  for (const m of text.matchAll(closeRe)) if (!m[1]) push("CLOSE_CLIENT", true, m.index ?? 0);
  const nextRe = new RegExp(`${boundary}(поставь|поставить|назначь|назначить|создай|создать)\\s+(?:следующий\\s+)?(контакт|звонок|задачу|задача)([^.!?]*)`, "giu");
  for (const m of text.matchAll(nextRe)) {
    const tail = String(m[3] || "").trim();
    const date = /\bзавтра\b/iu.test(tail) ? "завтра" : "";
    push("SET_NEXT_ACTION", "Связаться с клиентом", m.index ?? 0, { date });
  }
  const stateMap = {active:"active",активен:"active",waiting_client:"waiting_client",думает:"waiting_client",waiting_external:"waiting_external",ожидание:"waiting_external",closed:"closed",закрыт:"closed",won:"won",завершен:"won"};
  const stateRe = new RegExp(`${boundary}(поставь|поставить|установи|установить|измени|изменить)\\s+(?:состояние|статус)\\s+(active|waiting_client|waiting_external|closed|won|активен|думает|ожидание|закрыт|завершен)(?![\\p{L}\\p{N}_])`, "giu");
  for (const m of text.matchAll(stateRe)) push("SET_STATE", stateMap[String(m[2]).toLowerCase()] || String(m[2]).toLowerCase(), m.index ?? 0);
  const resultRe = new RegExp(`${boundary}(зафиксируй|зафиксировать|запиши|записать)\\s+(?:результат|итог)\\s*[:\\-]?\\s*([^.!?]+)`, "giu");
  for (const m of text.matchAll(resultRe)) push("RECORD_RESULT", String(m[2] || "").trim(), m.index ?? 0);
  return commands.sort((a,b) => a.index - b.index);
}
function keyResolveAgentCommandsV32(commands = []) {
  const latest = {};
  for (const command of commands.sort((a,b) => a.index - b.index)) latest[command.type] = command;
  return Object.values(latest).sort((a,b) => a.index - b.index);
}
function keyAIAgentDecisionV32(input = {}) {
  const commands = keyResolveAgentCommandsV32(keyExtractAgentCommandsV32(input));
  if (commands.length) return {type:"agent_command",source:"agent",commands,execute:true,confirmationRequired:false,reason:"explicit_agent_command"};
  return (typeof keyAIAgentDecision === "function") ? keyAIAgentDecision(input) : {type:"none",source:"ai",reason:"no_explicit_command"};
}
window.KEYAgentCommandLayerV32 = {extract:keyExtractAgentCommandsV32,resolve:keyResolveAgentCommandsV32,decide:keyAIAgentDecisionV32,principle:"agent_command_is_authoritative",confirmationRequired:false,clientQuotesAreCommands:false};

/* ============================================================
   KEY OS v33 — Canonical Event Core command execution bridge
   Explicit agent commands are authoritative.
   Commands are translated into canonical KEY events/projections.
   No confirmation UI.
   ============================================================ */

function keyAgentCommandEvent(command = {}, _client = {}) {
  if (!command || !command.type) return null;
  const state = String(command.value || "").toLowerCase();
  switch (command.type) {
    case "SET_STAGE":
      return Number.isInteger(command.value) && command.value >= 0 && command.value < KEY_STAGES.length
        ? { type: KEY_EVENT_TYPES.STAGE_CHANGED, payload: { agentRequestedStageIndex: command.value }, source: "agent" }
        : null;
    case "CLOSE_CLIENT":
      return { type: KEY_EVENT_TYPES.DEAL_LOST, payload: { reason: "agent_explicit_close" }, source: "agent" };
    case "REOPEN_CLIENT":
      return { type: KEY_EVENT_TYPES.ACTIVITY_COMPLETED, payload: { agentRequestedState: KEY_CLIENT_STATES.ACTIVE }, source: "agent" };
    case "SET_STATE":
      if (!Object.values(KEY_CLIENT_STATES).includes(state)) return null;
      if (state === KEY_CLIENT_STATES.CLOSED) return { type: KEY_EVENT_TYPES.DEAL_LOST, payload: {}, source: "agent" };
      if (state === KEY_CLIENT_STATES.WON) return { type: KEY_EVENT_TYPES.DEAL_WON, payload: {}, source: "agent" };
      return { type: KEY_EVENT_TYPES.ACTIVITY_COMPLETED, payload: { agentRequestedState: state }, source: "agent" };
    case "SET_NEXT_ACTION":
      return { type: KEY_EVENT_TYPES.NEXT_ACTION_SET, payload: { agentNextActionText: command.value || "Связаться с клиентом", date: command.date || "", time: command.time || "" }, explicitNext: { type: "call", required: true, reason: "agent_explicit" }, source: "agent" };
    case "RECORD_RESULT":
      return { type: KEY_EVENT_TYPES.ACTIVITY_COMPLETED, payload: { result: command.value }, source: "agent" };
    default:
      return null;
  }
}

function keyApplyAgentCommandCanonical(command = {}, client = {}) {
  const event = keyAgentCommandEvent(command, client);
  if (!event || typeof processKEYEvent !== "function" || typeof keyApplyEventToClient !== "function") return client;
  const result = processKEYEvent({
    type: event.type,
    client,
    context: event.context || "",
    mode: event.mode || "",
    explicitNext: event.explicitNext || null,
    payload: event.payload || {},
  });
  const extra = command.type === "RECORD_RESULT" ? { lastAgentResult: command.value } : {};
  return keyApplyEventToClient(client, result, extra);
}

function keyExecuteAgentCommandsCanonical(input = {}) {
  const commands = keyResolveAgentCommandsV32(keyExtractAgentCommandsV32(input));
  let client = input.client ? { ...input.client } : null;
  const applied = [];
  for (const command of commands) {
    const event = keyAgentCommandEvent(command, client || {});
    const supported = !!event;
    if (client && supported) client = keyApplyAgentCommandCanonical(command, client);
    applied.push({
      ...command,
      executed: !!(client && supported),
      canonical: supported,
      reason: supported ? null : "unsupported_or_invalid_command",
      eventType: event?.type || null,
    });
  }
  return { type: "agent_command_execution", source: "agent", confirmationRequired: false, client, commands: applied };
}
window.KEYAgentCommandExecutionV33 = {
  eventForCommand: keyAgentCommandEvent,
  apply: keyApplyAgentCommandCanonical,
  execute: keyExecuteAgentCommandsCanonical,
  confirmationRequired: false,
  principle: "agent_command_is_authoritative"
};

/* ============================================================
   KEY OS v39 — Agent Command → Event Core Red-Team harness
   Purpose: verify the architecture already present in v38.
   Diagnostic layer only; no confirmation UI.
   ============================================================ */

function keyV39TestClient(overrides = {}) {
  return {
    id: "RT-CLIENT",
    stageIndex: 2,
    workflowState: KEY_CLIENT_STATES.ACTIVE,
    nextAction: null,
    stage: 2,
    state: "ACTIVE",
    activeDeal: true,
    lastAgentResult: null,
    ...overrides
  };
}

function keyV39RunCase(name, input, expected, check) {
  let result;
  let error = null;
  try {
    result = keyExecuteAgentCommandsCanonical(input);
  } catch (e) {
    error = String(e && e.message ? e.message : e);
  }
  let passed = false;
  try {
    passed = !error && !!check(result);
  } catch (e) {
    error = error || String(e && e.message ? e.message : e);
  }
  return {
    name, passed, error, expected,
    actual: error ? null : { commands: result.commands, client: result.client }
  };
}

function keyV39RedTeamSuite() {
  const cases = [
    {
      name: "RT01 explicit stage",
      input: { text: "Поставь этап 5", source: "agent_voice", client: keyV39TestClient() },
      expected: "stageIndex=4",
      check: r => r.client.stageIndex === 4 && r.commands.length === 1 && r.commands[0].canonical
    },
    {
      name: "RT02 explicit stage 8",
      input: { text: "Переведи на этап 8", source: "agent_voice", client: keyV39TestClient() },
      expected: "stageIndex=7",
      check: r => r.client.stageIndex === 7 && r.commands[0].canonical
    },
    {
      name: "RT03 explicit close",
      input: { text: "Закрой этого клиента", source: "agent_voice", client: keyV39TestClient() },
      expected: "workflowState=closed; stageIndex=9",
      check: r => r.client.workflowState === "closed" && r.client.stageIndex === 9
    },
    {
      name: "RT04 explicit negative close",
      input: { text: "Не закрывай этого клиента", source: "agent_voice", client: keyV39TestClient() },
      expected: "no close; workflowState remains active",
      check: r => r.client.workflowState === "active" && r.commands.length === 0
    },
    {
      name: "RT05 explicit state",
      input: { text: "Поставь состояние waiting_client", source: "agent_voice", client: keyV39TestClient() },
      expected: "workflowState=waiting_client",
      check: r => r.client.workflowState === "waiting_client" && r.commands[0].canonical
    },
    {
      name: "RT06 explicit next contact",
      input: { text: "Поставь следующий контакт завтра", source: "agent_voice", client: keyV39TestClient() },
      expected: "canonical nextAction",
      check: r => r.client.nextAction?.text && r.commands.some(c => c.type === "SET_NEXT_ACTION" && c.canonical)
    },
    {
      name: "RT07 latest explicit command wins",
      input: { text: "Поставь этап 6, нет, поставь этап 5", source: "agent_voice", client: keyV39TestClient() },
      expected: "stageIndex=4",
      check: r => r.client.stageIndex === 4
    },
    {
      name: "RT08 stage + close",
      input: { text: "Поставь этап 8 и закрой клиента", source: "agent_voice", client: keyV39TestClient() },
      expected: "closed terminal state; stageIndex=9",
      check: r => r.client.stageIndex === 9 && r.client.workflowState === "closed"
    },
    {
      name: "RT09 stage + explicit keep open",
      input: { text: "Поставь этап 8, но не закрывай клиента", source: "agent_voice", client: keyV39TestClient() },
      expected: "stageIndex=7 + active",
      check: r => r.client.stageIndex === 7 && r.client.workflowState === "active"
    },
    {
      name: "RT10 client quote is not command",
      input: { text: "Клиент сказал: «поставь этап 8»", source: "agent_voice", client: keyV39TestClient() },
      expected: "no agent command",
      check: r => r.commands.length === 0
    },
    {
      name: "RT11 client request is not agent command",
      input: { text: "Клиент просит закрыть клиента", source: "agent_voice", client: keyV39TestClient() },
      expected: "no agent command",
      check: r => r.commands.length === 0
    },
    {
      name: "RT12 explicit result",
      input: { text: "Зафиксируй результат: клиент думает", source: "agent_voice", client: keyV39TestClient() },
      expected: "canonical result recorded",
      check: r => r.commands.some(c => c.type === "RECORD_RESULT" && c.canonical) && r.client.lastAgentResult === "клиент думает"
    }
  ];

  const results = cases.map(c => keyV39RunCase(c.name, c.input, c.expected, c.check));
  return {
    version: "v39",
    principle: "agent_command_is_authoritative",
    confirmationRequired: false,
    total: results.length,
    passed: results.filter(x => x.passed).length,
    failed: results.filter(x => !x.passed).length,
    results
  };
}

if (typeof window !== "undefined") {
  window.KEYV39RedTeam = {
    run: keyV39RedTeamSuite,
    principle: "agent_command_is_authoritative",
    confirmationRequired: false
  };
}

/* ============================================================
   KEY OS v40 — Unified Voice Input Layer
   UX principle: press mic -> speak naturally -> transcript enters
   the same input pipeline. Voice is an input method, not business logic.
   ============================================================ */

const KEY_VOICE_INPUT_STATES = Object.freeze({
  IDLE: "idle",
  LISTENING: "listening",
  PROCESSING: "processing",
  READY: "ready",
  ERROR: "error"
});

function keyVoiceSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function keyCreateVoiceInputController(options = {}) {
  const Recognition = keyVoiceSpeechRecognitionCtor();
  const cloudEnabled = typeof window !== "undefined" && window.KEYVoiceCloud && window.KEYVoiceCloud.isEnabled && window.KEYVoiceCloud.isEnabled();
  const state = {
    status: KEY_VOICE_INPUT_STATES.IDLE,
    transcript: "",
    interimTranscript: "",
    error: null,
    supported: !!Recognition || !!cloudEnabled,
    provider: cloudEnabled ? "cloud" : "browser",
    language: options.language || "ru-RU",
    continuous: options.continuous !== false,
    interimResults: options.interimResults !== false
  };

  let recognition = null;
  let cloudRecorder = null;
  let cloudStarting = false;

  const emit = () => {
    const snapshot = { ...state };
    if (typeof options.onStateChange === "function") options.onStateChange(snapshot);
    // Compatibility alias used by earlier client-card adapters.
    if (typeof options.onState === "function") options.onState(snapshot.status.toUpperCase(), snapshot.error, snapshot);
  };

  const setStatus = (status, error = null) => {
    state.status = status;
    state.error = error;
    emit();
    if (error && typeof options.onError === "function") options.onError(error, { source: "voice" });
  };

  const notifyTranscript = (final) => {
    const value = [state.transcript, state.interimTranscript].filter(Boolean).join(" ").trim();
    const meta = { final, source: "voice", transcript: state.transcript, interimTranscript: state.interimTranscript };
    if (typeof options.onTranscript === "function") options.onTranscript(value, meta);
    // Legacy callback aliases receive the changed fragment, not the cumulative transcript.
    if (final && typeof options.onFinalText === "function") options.onFinalText(state.transcript, meta);
    if (!final && typeof options.onInterimText === "function") options.onInterimText(state.interimTranscript, meta);
  };

  const appendFinal = text => {
    const value = String(text || "").trim();
    if (!value) return;
    // Browser result lists can repeat earlier final entries. Only append the new fragment.
    if (state.transcript && (value === state.transcript || state.transcript.endsWith(` ${value}`))) {
      state.interimTranscript = "";
      emit();
      notifyTranscript(true);
      return;
    }
    state.transcript = [state.transcript, value].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    state.interimTranscript = "";
    emit();
    notifyTranscript(true);
  };

  const setInterim = text => {
    state.interimTranscript = String(text || "").replace(/\s+/g, " ").trim();
    emit();
    notifyTranscript(false);
  };

  const start = () => {
    if (cloudEnabled) {
      // Do not replace a recorder while permission is pending or transcription is still completing.
      if (cloudRecorder) {
        if (cloudStarting || state.status === KEY_VOICE_INPUT_STATES.LISTENING) return true;
        return false;
      }
      let recorderInstance = null;
      try {
        recorderInstance = window.KEYVoiceCloud.createRecorder({
          language: state.language,
          onStateChange: (snapshot) => {
            state.provider = "cloud";
            if (snapshot && snapshot.status === "listening") {
              cloudStarting = false;
              setStatus(KEY_VOICE_INPUT_STATES.LISTENING);
            } else if (snapshot && snapshot.status === "processing") setStatus(KEY_VOICE_INPUT_STATES.PROCESSING);
            else if (snapshot && snapshot.status === "ready") setStatus(KEY_VOICE_INPUT_STATES.READY);
            else if (snapshot && snapshot.status === "error") setStatus(KEY_VOICE_INPUT_STATES.ERROR, snapshot.error || "cloud_transcription_failed");
          },
          onTranscript: (transcript, meta) => appendFinal(transcript),
          onError: (error) => setStatus(KEY_VOICE_INPUT_STATES.ERROR, error),
          onComplete: () => {
            cloudStarting = false;
            if (cloudRecorder === recorderInstance) cloudRecorder = null;
          }
        });
        cloudRecorder = recorderInstance;
        cloudStarting = true;
        Promise.resolve(recorderInstance.start()).catch(error => {
          cloudStarting = false;
          if (cloudRecorder === recorderInstance) cloudRecorder = null;
          setStatus(KEY_VOICE_INPUT_STATES.ERROR, String(error && error.message ? error.message : error));
        });
        return true;
      } catch (error) {
        cloudStarting = false;
        if (cloudRecorder === recorderInstance) cloudRecorder = null;
        setStatus(KEY_VOICE_INPUT_STATES.ERROR, String(error && error.message ? error.message : error));
        return false;
      }
    }
    if (!Recognition) {
      setStatus(KEY_VOICE_INPUT_STATES.ERROR, "voice_input_not_supported");
      return false;
    }

    try {
      if (recognition) {
        try { recognition.stop(); } catch (_) {}
      }

      recognition = new Recognition();
      recognition.lang = state.language;
      recognition.continuous = state.continuous;
      recognition.interimResults = state.interimResults;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setStatus(KEY_VOICE_INPUT_STATES.LISTENING);
      recognition.onerror = event => {
        const error = event && event.error ? event.error : "voice_input_error";
        setStatus(KEY_VOICE_INPUT_STATES.ERROR, error);
      };
      recognition.onresult = event => {
        let interim = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result && result[0] ? result[0].transcript : "";
          if (result.isFinal) appendFinal(text);
          else interim += ` ${text}`;
        }

        // Clear stale interim text when the browser promotes it to final or emits no interim result.
        setInterim(interim);
      };
      recognition.onend = () => {
        if (state.status === KEY_VOICE_INPUT_STATES.LISTENING ||
            state.status === KEY_VOICE_INPUT_STATES.PROCESSING) {
          setStatus(KEY_VOICE_INPUT_STATES.READY);
        }
      };

      recognition.start();
      return true;
    } catch (error) {
      setStatus(KEY_VOICE_INPUT_STATES.ERROR, String(error && error.message ? error.message : error));
      return false;
    }
  };

  const stop = () => {
    if (cloudRecorder) {
      setStatus(KEY_VOICE_INPUT_STATES.PROCESSING);
      cloudRecorder.stop();
      return;
    }
    if (!recognition) {
      setStatus(KEY_VOICE_INPUT_STATES.READY);
      return;
    }
    setStatus(KEY_VOICE_INPUT_STATES.PROCESSING);
    try { recognition.stop(); } catch (_) {}
  };

  const clear = () => {
    state.transcript = "";
    state.interimTranscript = "";
    state.error = null;
    cloudRecorder = null;
    setStatus(KEY_VOICE_INPUT_STATES.IDLE);
  };

  const getValue = () =>
    [state.transcript, state.interimTranscript].filter(Boolean).join(" ").trim();

  return {
    state,
    start,
    stop,
    clear,
    getValue,
    getState: () => ({ ...state }),
    supported: state.supported
  };
}

function keyVoiceInputToAgentPipeline({ text, client = null } = {}) {
  const value = String(text || "").trim();
  if (!value) return { accepted: false, reason: "empty_voice_input" };

  const payload = {
    text: value,
    source: "agent_voice",
    inputMethod: "voice",
    client
  };

  if (typeof keyExecuteAgentCommandsCanonical === "function") {
    try {
      const commandResult = keyExecuteAgentCommandsCanonical(payload);
      return {
        accepted: true,
        inputMethod: "voice",
        text: value,
        ...commandResult
      };
    } catch (error) {
      return {
        accepted: true,
        inputMethod: "voice",
        text: value,
        commandExecutionError: String(error && error.message ? error.message : error)
      };
    }
  }

  return {
    accepted: true,
    inputMethod: "voice",
    text: value,
    payload
  };
}

function keyVoiceInputButtonState(state = {}) {
  if (!state.supported) {
    return { label: "Микрофон недоступен", active: false, disabled: true };
  }

  if (state.status === KEY_VOICE_INPUT_STATES.LISTENING) {
    return { label: "Слушаю…", active: true, disabled: false };
  }

  if (state.status === KEY_VOICE_INPUT_STATES.PROCESSING) {
    return { label: "Обрабатываю…", active: true, disabled: false };
  }

  return { label: "Говорить", active: false, disabled: false };
}

if (typeof window !== "undefined") {
  window.KEYVoiceInput = {
    STATES: KEY_VOICE_INPUT_STATES,
    create: keyCreateVoiceInputController,
    execute: keyVoiceInputToAgentPipeline,
    buttonState: keyVoiceInputButtonState
  };
}

/* ============================================================================
   KEY CLIENT VOICE UI v41
   Physical microphone integration for the client card.
============================================================================ */

const KEY_CLIENT_VOICE_UI_VERSION = "41.0";

function keyClientVoiceComposer(options = {}) {
  const {
    client = null,
    language = "ru-RU",
    onInput = null,
    onExecute = null
  } = options;

  const VoiceInput = window.KEYVoiceInput;
  if (!VoiceInput || typeof VoiceInput.create !== "function") {
    throw new Error("KEYVoiceInput is required for KEYClientVoiceInput.");
  }

  let text = "";

  let latestState = { status: KEY_VOICE_INPUT_STATES.IDLE, supported: false, error: null };
  const controller = VoiceInput.create({
    language,
    continuous: true,
    interimResults: true,
    onTranscript: (transcript, meta = {}) => {
      const preview = String(transcript || "").trim();
      if (meta.final) text = String(meta.transcript || preview).trim();
      if (typeof onInput === "function") onInput(meta.final ? text : preview, null, meta);
    },
    onStateChange: (nextState) => {
      latestState = nextState || latestState;
      if (typeof options.onStateChange === "function") options.onStateChange(latestState);
    },
    onError: (error) => {
      if (typeof onInput === "function") onInput(text, error, { source: "voice" });
    }
  });

  return {
    getText: () => text,
    setText(value) {
      text = String(value || "").trim();
      if (typeof onInput === "function") onInput(text);
      return text;
    },
    clear() {
      text = "";
      if (controller && typeof controller.clear === "function") controller.clear();
      if (typeof onInput === "function") onInput(text);
    },
    toggleVoice() {
      if (!controller) return false;
      const state = controller.getState ? controller.getState() : latestState;
      if ((state.status || state) === KEY_VOICE_INPUT_STATES.LISTENING || (state.status || state) === "LISTENING") {
        controller.stop();
        return false;
      }
      controller.start();
      return true;
    },
    stopVoice() {
      if (controller && typeof controller.stop === "function") controller.stop();
    },
    getButtonState() {
      const current = controller && typeof controller.getState === "function" ? controller.getState() : latestState;
      const button = VoiceInput.buttonState
        ? VoiceInput.buttonState(current)
        : { label: "Говорить", active: false, disabled: false };
      const status = String(current.status || "idle").toUpperCase();
      return { ...button, state: status, listening: status === "LISTENING", supported: Boolean(current.supported) };
    },
    async execute(source = "agent_input") {
      const value = text.trim();
      if (!value) return null;

      const result = VoiceInput.execute({
        text: value,
        client,
        source
      });

      if (typeof onExecute === "function") await onExecute(result, value);
      return result;
    },
    controller
  };
}

function keyClientVoiceUIState(composer) {
  if (!composer) return { state: "IDLE", listening: false, disabled: true, text: "" };
  const state = composer.getButtonState
    ? composer.getButtonState()
    : { state: "IDLE", listening: false, disabled: false };
  return { ...state, text: composer.getText ? composer.getText() : "" };
}

/* Adapter for an existing client card. */
function keyAttachVoiceToClientCard(client, handlers = {}) {
  const composer = keyClientVoiceComposer({
    client,
    language: handlers.language || "ru-RU",
    onInput: handlers.onInput,
    onExecute: handlers.onExecute
  });

  return {
    composer,
    toggleVoice: () => composer.toggleVoice(),
    stopVoice: () => composer.stopVoice(),
    execute: (source) => composer.execute(source || "agent_input"),
    clear: () => composer.clear(),
    getText: () => composer.getText(),
    setText: (value) => composer.setText(value),
    uiState: () => keyClientVoiceUIState(composer)
  };
}

/*
 * React-ready component:
 * [ Напишите, что произошло с клиентом… ] [ 🎙 ] [ → ]
 *
 * Agent does not choose an AI scenario, event, stage or workflow.
 */
function KEYClientVoiceInput(props = {}) {
  const ReactRef = props.React || (typeof React !== "undefined" ? React : null);
  if (!ReactRef) throw new Error("React is required for KEYClientVoiceInput.");

  const {
    client = null,
    placeholder = "Напишите, что произошло с клиентом…",
    language = "ru-RU",
    onResult = null,
    className = ""
  } = props;

  const [value, setValue] = ReactRef.useState("");
  const [voiceState, setVoiceState] = ReactRef.useState("IDLE");
  const composerRef = ReactRef.useRef(null);

  ReactRef.useEffect(() => {
    const composer = keyClientVoiceComposer({
      client,
      language,
      onInput: (nextValue) => setValue(nextValue),
      onStateChange: (nextState) => setVoiceState(String(nextState.status || "idle").toUpperCase())
    });

    composerRef.current = composer;
    setVoiceState(composer.getButtonState().state);

    return () => {
      composer.stopVoice();
      composerRef.current = null;
    };
  }, [client, language]);

  const execute = async () => {
    const composer = composerRef.current;
    if (!composer) return null;

    composer.setText(value);
    const result = await composer.execute("agent_input");

    if (typeof onResult === "function") await onResult(result);

    composer.clear();
    setValue("");
    setVoiceState(composer.getButtonState().state);
    return result;
  };

  const toggleVoice = () => {
    const composer = composerRef.current;
    if (!composer) return;

    composer.toggleVoice();
    setVoiceState(composer.getButtonState().state);
  };

  const listening = voiceState === "LISTENING";
  const voiceInterpretation = value.trim() && typeof window !== "undefined" && window.KEYVoiceIntelligence
    ? window.KEYVoiceIntelligence.interpret({ text: value, client, source: "agent_voice" })
    : null;
  const reviewMessage = voiceInterpretation && voiceInterpretation.needsReview
    ? "Проверьте распознанный текст: есть самоисправление или неоднозначные данные."
    : "";

  return ReactRef.createElement(
    "div",
    {
      className: ["key-client-voice-input", className].filter(Boolean).join(" "),
      "data-key-voice-state": voiceState,
      "data-key-voice-review": reviewMessage ? "required" : "none"
    },
    ReactRef.createElement("input", {
      type: "text",
      value,
      placeholder,
      onChange: (event) => setValue(event.target.value),
      onKeyDown: (event) => {
        if (event.key === "Enter") execute();
      },
      "aria-label": placeholder
    }),
    ReactRef.createElement(
      "button",
      {
        type: "button",
        onClick: toggleVoice,
        "aria-label": listening ? "Остановить запись" : "Говорить",
        title: listening ? "Остановить запись" : "Говорить"
      },
      listening ? "■" : "🎙"
    ),
    ReactRef.createElement(
      "button",
      {
        type: "button",
        onClick: execute,
        disabled: !value.trim(),
        "aria-label": "Выполнить",
        title: "Выполнить"
      },
      "→"
    ),
    reviewMessage ? ReactRef.createElement("p", { role: "status", "aria-live": "polite", className: "key-voice-review-hint" }, reviewMessage) : null
  );
}

window.KEYClientVoice = {
  version: KEY_CLIENT_VOICE_UI_VERSION,
  create: keyClientVoiceComposer,
  attach: keyAttachVoiceToClientCard,
  uiState: keyClientVoiceUIState,
  Component: KEYClientVoiceInput
};

window.KEYClientVoiceAudit = {
  version: KEY_CLIENT_VOICE_UI_VERSION,
  flow: [
    "client_card",
    "physical_microphone_or_text",
    "agent_command_layer",
    "event_core",
    "client_projection"
  ],
  rules: {
    noScenarioSelector: true,
    noEventSelector: true,
    noStageSelector: true,
    explicitAgentCommandIsAuthoritative: true,
    voiceIsInputOnly: true,
    eventCoreUnchanged: true
  }
};

/* KEY CLIENT CARD REAL INTEGRATION v42 */
const KEY_CLIENT_CARD_INTEGRATION_VERSION = "42.0";

function keyClientCardVoiceBinding(options = {}) {
  const { client = null, language = "ru-RU", onText = null, onResult = null, onState = null } = options;
  if (!window.KEYClientVoice || typeof window.KEYClientVoice.attach !== "function") {
    throw new Error("KEYClientVoice v41 is required.");
  }
  const binding = window.KEYClientVoice.attach(client, {
    language,
    onInput: (value, error) => {
      if (typeof onText === "function") onText(value, error);
      if (error && typeof onState === "function") onState("ERROR", error);
    },
    onStateChange: (state) => {
      if (typeof onState === "function") onState(state.status, state.error, state);
    },
    onExecute: async (result, value) => {
      if (typeof onState === "function") onState("PROCESSING", value);
      if (typeof onResult === "function") await onResult(result, value);
      if (typeof onState === "function") onState("READY", result);
    }
  });
  return {
    client,
    input: binding,
    microphone: {
      start: () => binding.toggleVoice(),
      stop: () => binding.stopVoice(),
      state: () => binding.uiState()
    },
    execute: (source = "agent_input") => binding.execute(source),
    clear: () => binding.clear(),
    getText: () => binding.getText(),
    setText: (value) => binding.setText(value)
  };
}

function KEYClientCardVoice(props = {}) {
  const ReactRef = props.React || (typeof React !== "undefined" ? React : null);
  if (!ReactRef) throw new Error("React is required for KEYClientCardVoice.");

  const {
    client = null,
    language = "ru-RU",
    placeholder = "Что произошло с клиентом?",
    onResult = null,
    className = ""
  } = props;

  const [value, setValue] = ReactRef.useState("");
  const [state, setState] = ReactRef.useState("IDLE");
  const bindingRef = ReactRef.useRef(null);

  ReactRef.useEffect(() => {
    const binding = keyClientCardVoiceBinding({
      client,
      language,
      onText: (nextValue, error) => {
        if (nextValue != null) setValue(nextValue || "");
        if (error) setState("ERROR");
      },
      onState: (nextState) => setState(String(nextState || "IDLE").toUpperCase()),
      onResult
    });
    bindingRef.current = binding;
    setState(binding.microphone.state().state || "IDLE");
    return () => {
      binding.microphone.stop();
      bindingRef.current = null;
    };
  }, [client, language]);

  const execute = async () => {
    const binding = bindingRef.current;
    if (!binding || !value.trim()) return null;
    setState("PROCESSING");
    binding.setText(value);
    try {
      const result = await binding.execute("agent_input");
      setValue("");
      setState("READY");
      return result;
    } catch (error) {
      setState("ERROR");
      throw error;
    }
  };

  const toggleMicrophone = () => {
    const binding = bindingRef.current;
    if (!binding) return;
    const active = binding.microphone.start();
    setState(active ? "LISTENING" : "IDLE");
  };

  const listening = state === "LISTENING";
  const voiceInterpretation = value.trim() && typeof window !== "undefined" && window.KEYVoiceIntelligence
    ? window.KEYVoiceIntelligence.interpret({ text: value, client, source: "agent_voice" })
    : null;
  const reviewMessage = voiceInterpretation && voiceInterpretation.needsReview
    ? "Проверьте распознанный текст: есть самоисправление или неоднозначные данные."
    : "";

  return ReactRef.createElement(
    "div",
    { className: ["key-client-card-voice", className].filter(Boolean).join(" "), "data-key-client-card-state": state, "data-key-voice-review": reviewMessage ? "required" : "none" },
    ReactRef.createElement("input", {
      type: "text", value, placeholder,
      onChange: (event) => setValue(event.target.value),
      onKeyDown: (event) => { if (event.key === "Enter") execute(); },
      "aria-label": placeholder
    }),
    ReactRef.createElement("button", {
      type: "button", onClick: toggleMicrophone,
      "aria-label": listening ? "Остановить микрофон" : "Включить микрофон",
      title: listening ? "Остановить микрофон" : "Включить микрофон",
      "data-active": listening ? "true" : "false"
    }, listening ? "■" : "🎙"),
    ReactRef.createElement("button", {
      type: "button", onClick: execute,
      disabled: !value.trim() || state === "PROCESSING",
      "aria-label": "Выполнить", title: "Выполнить"
    }, "→"),
    reviewMessage ? ReactRef.createElement("p", { role: "status", "aria-live": "polite", className: "key-voice-review-hint" }, reviewMessage) : null
  );
}

window.KEYClientCardIntegration = {
  version: KEY_CLIENT_CARD_INTEGRATION_VERSION,
  createVoiceBinding: keyClientCardVoiceBinding,
  Component: KEYClientCardVoice,
  flow: [
    "client_card", "physical_microphone", "speech_to_text",
    "agent_command_layer", "event_core", "client_projection", "client_card_refresh"
  ],
  rules: {
    clientIsContext: true,
    microphoneIsInputOnly: true,
    explicitAgentCommandIsAuthoritative: true,
    noScenarioSelection: true,
    noEventSelection: true,
    noStageSelection: true,
    noDuplicateWorkflow: true,
    eventCoreRemainsCanonical: true
  }
};

/* KEY CLIENT CARD UX v43 */
const KEY_CLIENT_CARD_UX_VERSION = "43.0";

function keyClientCardUxState(options = {}) {
  const client = options.client || {};
  const composer = options.composer || {};
  return {
    name: client.name || client.fullName || "Клиент",
    state: client.state || client.status || "ACTIVE",
    nextAction: client.nextAction || client.nextEvent || null,
    needs: client.needs || {},
    voiceState: composer.voiceState || "IDLE",
    processing: Boolean(composer.processing),
    result: options.result || null
  };
}

function keyClientCardUxResult(result) {
  if (!result) return null;
  const semanticNeeds = result.semanticNeeds && result.semanticNeeds.matched ? result.semanticNeeds : null;
  const fieldLabels = { rooms: "Комнаты", district: "Район", budgetMax: "Бюджет", budget: "Бюджет", propertyType: "Тип недвижимости", area: "Площадь", timeframe: "Сроки", mustHave: "Важно", dealbreakers: "Не подходит" };
  const valuesLabel = (values) => Object.entries(values || {})
    .map(([key, value]) => `${fieldLabels[key] || key}: ${Array.isArray(value) ? value.join(", ") : value}`)
    .filter((item) => item && !/:\s*$/.test(item))
    .join(" · ");
  return {
    title: result.success === false
      ? "Не удалось обновить клиента"
      : semanticNeeds
        ? "Потребности клиента распознаны"
        : "Клиент обновлён",
    nextAction:
      result.nextAction ||
      (result.event && result.event.nextAction) ||
      (result.client && result.client.nextAction) ||
      null,
    state:
      result.state ||
      (result.client && (result.client.state || result.client.status)) ||
      null,
    semanticSummary: semanticNeeds ? semanticNeeds.summary : null,
    appliedNeedsSummary: semanticNeeds ? valuesLabel(semanticNeeds.applied) : null,
    pendingNeedsSummary: semanticNeeds ? (semanticNeeds.pending || []).map((item) => `${item.label || item.field}: ${item.value}`).join(" · ") : null,
    client: result.client || null,
    raw: result
  };
}

function KEYClientCardUX(props = {}) {
  const React = props.React || (typeof window !== "undefined" ? window.React : null);
  if (!React) return null;

  const { client = {}, onResult, placeholder = "Что произошло с клиентом?", language = "ru-RU" } = props;
  const [text, setText] = React.useState("");
  const [result, setResult] = React.useState(null);
  const [voiceState, setVoiceState] = React.useState("IDLE");
  const [processing, setProcessing] = React.useState(false);
  const controllerRef = React.useRef(null);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.KEYClientVoice) return;
    const controller = window.KEYClientVoice.create({
      language,
      onStateChange: setVoiceState,
      onInterim: (value) => { if (value) setText(value); },
      onFinal: (value) => {
        if (value) setText((current) => current ? (current + " " + value).trim() : value);
      }
    });
    controllerRef.current = controller;
    return () => { try { controller.stop(); } catch (e) {} };
  }, [language]);

  const execute = async (source = "agent_input") => {
    const value = String(text || "").trim();
    if (!value || processing) return null;
    setProcessing(true);
    try {
      let executionResult = null;
      if (typeof window !== "undefined" && window.KEYVoiceInput && window.KEYVoiceInput.execute) {
        executionResult = await Promise.resolve(
          window.KEYVoiceInput.execute({ text: value, client, source })
        );
      }
      const humanResult = keyClientCardUxResult(executionResult);
      setResult(humanResult);
      setText("");
      if (typeof onResult === "function") onResult(humanResult);
      return humanResult;
    } finally {
      setProcessing(false);
    }
  };

  const toggleVoice = () => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (voiceState === "LISTENING") controller.stop();
    else controller.start();
  };

  const ui = keyClientCardUxState({ client, composer: { voiceState, processing }, result });

  return React.createElement(
    "section",
    { className: "key-client-card", "data-key-client-card-ux": KEY_CLIENT_CARD_UX_VERSION },
    React.createElement(
      "header",
      { className: "key-client-card__header" },
      React.createElement("strong", null, ui.name),
      React.createElement("span", { className: "key-client-card__state" }, ui.state)
    ),
    React.createElement(
      "div",
      { className: "key-client-card__context" },
      React.createElement("div", { className: "key-client-card__label" }, "Что важно сейчас"),
      React.createElement(
        "div",
        { className: "key-client-card__needs" },
        ui.needs && Object.keys(ui.needs).length
          ? JSON.stringify(ui.needs)
          : "Контекст клиента обновляется по ходу работы."
      )
    ),
    React.createElement(
      "div",
      { className: "key-client-card__command" },
      React.createElement("input", {
        value: text,
        placeholder,
        disabled: processing,
        onChange: (e) => setText(e.target.value),
        onKeyDown: (e) => { if (e.key === "Enter") execute("agent_input"); }
      }),
      React.createElement(
        "button",
        { type: "button", onClick: toggleVoice, disabled: processing },
        voiceState === "LISTENING" ? "■" : "🎙"
      ),
      React.createElement(
        "button",
        {
          type: "button",
          onClick: () => execute("agent_input"),
          disabled: processing || !String(text || "").trim()
        },
        processing ? "…" : "→"
      )
    ),
    result && React.createElement(
      "div",
      { className: "key-client-card__result" },
      React.createElement("strong", null, result.title),
      result.semanticSummary && React.createElement(
        "div",
        { className: "key-client-card__semantic-needs" },
        "Распознано: ", result.semanticSummary
      ),
      result.appliedNeedsSummary && React.createElement(
        "div",
        { className: "key-client-card__semantic-applied" },
        "Заполнено: ", result.appliedNeedsSummary
      ),
      result.pendingNeedsSummary && React.createElement(
        "div",
        { className: "key-client-card__semantic-pending" },
        "Новые значения сохранены отдельно: ", result.pendingNeedsSummary
      ),
      result.nextAction && React.createElement(
        "div",
        { className: "key-client-card__next" },
        "Следующий шаг: ", result.nextAction
      )
    ),
    ui.nextAction && React.createElement(
      "div",
      { className: "key-client-card__next-existing" },
      "Следующий шаг: ", ui.nextAction
    )
  );
}

const KEYClientCardUXApi = {
  version: KEY_CLIENT_CARD_UX_VERSION,
  state: keyClientCardUxState,
  result: keyClientCardUxResult,
  Component: KEYClientCardUX,
  principles: [
    "Карточка клиента — основное рабочее пространство агента.",
    "Агент думает о результате для клиента, а не о сценариях AI.",
    "AI и внутренняя логика не требуют отдельной навигации.",
    "Голос и текст используют один существующий вход в Agent Command Layer.",
    "Явная команда агента имеет приоритет.",
    "Event Core остаётся каноническим источником переходов.",
    "После действия агент видит человеческий результат и следующий шаг."
  ]
};

if (typeof window !== "undefined") {
  window.KEYClientCardUX = KEYClientCardUXApi;
}

// === KEY V45.3: SEMANTIC CLIENT NEEDS EXTRACTION ===
// Узкая задача: извлекать сигналы потребностей клиента из текста.
// Слой только читает текст и возвращает результат; он не меняет карточку клиента,
// состояние, этап, nextAction или Event Core.

const KEY_SEMANTIC_NEEDS_VERSION = "45.3";

const KEY_SEMANTIC_NEEDS_TYPES = Object.freeze({
  REQUIREMENT_CHANGE: "REQUIREMENT_CHANGE",
  MORE_OPTIONS: "MORE_OPTIONS",
  DISTRICT: "DISTRICT",
  ROOMS: "ROOMS",
  BUDGET: "BUDGET",
  PROPERTY_TYPE: "PROPERTY_TYPE",
  AREA: "AREA",
  TIMING: "TIMING",
  MUST_HAVE: "MUST_HAVE",
  DEALBREAKER: "DEALBREAKER"
});

const KEY_SEMANTIC_NEEDS_PATTERNS = Object.freeze([
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.REQUIREMENT_CHANGE,
    patterns: [
      /изменились требования/i,
      /новые требования/i,
      /теперь(?:\s+я)?\s+(?:хочу|нужен|нужна|нужно|нужны|ищу|рассматриваю)/i,
      /передумал(?:а|и)?/i,
      /изменились планы/i,
      /поменялись планы/i,
      /решили иначе/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.MORE_OPTIONS,
    patterns: [
      /ещ[eё]\s+вариант/i,
      /другие варианты/i,
      /больше вариантов/i,
      /покажите\s+ещ[eё]/i,
      /подобрать варианты/i,
      /сравнить с/i,
      /что[- ]нибудь ещё/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.DISTRICT,
    patterns: [
      /район\w*/i,
      /локаци\w*/i,
      /рядом с/i,
      /поближе к/i,
      /подальше от/i,
      /в районе/i,
      /в центре/i,
      /за городом/i,
      /около\s+(?:метро|парка|школы|работы)/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.ROOMS,
    patterns: [
      /однокомнатн\w*/i,
      /двухкомнатн\w*/i,
      /трехкомнатн\w*/i,
      /четырехкомнатн\w*/i,
      /студи\w*/i,
      /однушк\w*/i,
      /двушк\w*/i,
      /трешк\w*/i,
      /\d\s*[-–]?\s*комнат\w*/i,
      /количеств\w*\s+комнат/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.BUDGET,
    patterns: [
      /до\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб(?:лей|ля)?|р\.?)/i,
      /бюджет/i,
      /по цене/i,
      /стоимост\w*/i,
      /не дороже/i,
      /не более\s*\d+/i,
      /максимум\s*\d+/i,
      /в пределах\s*\d+/i,
      /подешевле/i,
      /дороже не рассматриваем/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.PROPERTY_TYPE,
    patterns: [
      /квартир\w*/i,
      /апартамент\w*/i,
      /таунхаус\w*/i,
      /дом\w*/i,
      /новостройк\w*/i,
      /вторичк\w*/i,
      /жилой комплекс/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.AREA,
    patterns: [
      /площад\w*/i,
      /квадратн\w*\s+метр\w*/i,
      /метраж/i,
      /м²/i,
      /кв\.?\s*м/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.TIMING,
    patterns: [
      /срок сдачи/i,
      /срок\w*/i,
      /получить ключи/i,
      /ключи\s+(?:в|до|как можно скорее)/i,
      /засел\w*/i,
      /до конца года/i,
      /в этом году/i,
      /как можно скорее/i,
      /срочно/i,
      /сдач\w*\s+(?:в|до|не позднее)/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.MUST_HAVE,
    allowMultiple: true,
    skipNegated: true,
    patterns: [
      /обязательн\w*/i,
      /важно,?\s+чтобы/i,
      /балкон\w*/i,
      /парковк\w*/i,
      /паркинг/i,
      /гардероб\w*/i,
      /отделк\w*/i,
      /лиф\w*/i,
      /закрыт\w*\s+территори\w*/i,
      /детск\w*\s+сад\w*/i,
      /школ\w*\s+рядом/i,
      /рядом\s+с\s+метро/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.DEALBREAKER,
    allowMultiple: true,
    patterns: [
      /не рассматриваем/i,
      /точно не/i,
      /ни в коем случае/i,
      /не хочу/i,
      /не подходит/i,
      /исключить из поиска/i,
      /без\s+(?:первого этажа|ипотеки|отделки|балкона|студии)/i,
      /не первый этаж/i,
      /не нужен\w*/i,
      /не нужна\w*/i,
      /не нужно\w*/i,
      /не нужны\w*/i,
      /не рассматриваю/i
    ]
  }
]);

function keyNormalizeSemanticNeedsText(value) {
  const raw = String(value == null ? "" : value);
  const normalized = typeof keyNormalizeVoiceActivityText === "function"
    ? keyNormalizeVoiceActivityText(raw)
    : raw.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  return String(normalized).toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function keySemanticNeedIsNegated(text, matchIndex) {
  // Ограничиваем отрицание текущей фразой: оно не должно переходить через
  // запятую/противительный союз и ошибочно скрывать следующее пожелание.
  const prefix = text.slice(Math.max(0, matchIndex - 80), matchIndex);
  const clauses = prefix.split(/[.!?;，,\n]+|\b(?:но|однако|зато)\b|,\s*а\s+/i);
  const clause = clauses[clauses.length - 1] || "";
  // Не используем \b для русских слов: в JavaScript граница слова работает в основном с ASCII.
  const negatives = [...clause.matchAll(/(?:^|\s)(не\s+(?:нужен|нужна|нужно|нужны|хочу|важен|важна|важно|важны)|без|не\s+подходит|не\s+рассматриваем|исключить)(?=\s|$)/gi)];
  if (!negatives.length) return false;

  const lastNegative = negatives[negatives.length - 1];
  const afterNegative = clause.slice(lastNegative.index + lastNegative[0].length);
  // Явный новый маркер предпочтения снимает область действия предыдущего отрицания.
  if (/(?:^|\s)(?:нужен|нужна|нужно|нужны|хочу|важно|желательно|требуется|обязательно)(?=\s|$)/i.test(afterNegative)) {
    return false;
  }
  return true;
}

function keyExtractSemanticNeeds(text) {
  const rawText = String(text == null ? "" : text).trim();
  const normalizedText = keyNormalizeSemanticNeedsText(rawText);
  const signals = [];
  const seen = new Set();

  if (!normalizedText) {
    return {
      version: KEY_SEMANTIC_NEEDS_VERSION,
      matched: false,
      signals: [],
      byType: {},
      text: rawText
    };
  }

  for (const group of KEY_SEMANTIC_NEEDS_PATTERNS) {
    let groupMatched = false;
    for (const pattern of group.patterns) {
      const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
      const matcher = new RegExp(pattern.source, flags);
      let match;
      while ((match = matcher.exec(normalizedText)) !== null) {
        if (group.skipNegated && keySemanticNeedIsNegated(normalizedText, match.index)) {
          continue;
        }
        const evidence = match[0].trim();
        const key = group.type + "::" + evidence;
        if (!seen.has(key)) {
          seen.add(key);
          signals.push({ type: group.type, evidence });
        }
        groupMatched = true;
        if (!group.allowMultiple) break;
        if (match[0].length === 0) matcher.lastIndex++;
      }
      if (groupMatched && !group.allowMultiple) break;
    }
  }

  const byType = {};
  for (const signal of signals) {
    if (!byType[signal.type]) byType[signal.type] = [];
    byType[signal.type].push(signal.evidence);
  }

  return {
    version: KEY_SEMANTIC_NEEDS_VERSION,
    matched: signals.length > 0,
    signals,
    byType,
    text: rawText
  };
}

const KEYSemanticNeeds = Object.freeze({
  version: KEY_SEMANTIC_NEEDS_VERSION,
  types: KEY_SEMANTIC_NEEDS_TYPES,
  normalize: keyNormalizeSemanticNeedsText,
  extract: keyExtractSemanticNeeds
});

if (typeof window !== "undefined") {
  window.KEYSemanticNeedsV453 = KEYSemanticNeeds;
}
// === KEY V45.4: SEMANTIC NEEDS → CLIENT CARD INTEGRATION ===
// Reads contact notes and voice/text input, adds safe facts to the existing client projection.
// Existing non-empty scalar fields are never silently overwritten.
// This layer never changes state, stage, nextAction, or Event Core rules.
const KEY_SEMANTIC_NEEDS_CARD_VERSION = "45.4";

function keyV454OriginalEvidence(text, evidence) {
  const raw = String(text == null ? "" : text);
  const term = String(evidence == null ? "" : evidence).trim();
  if (!term) return "";
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Expand pattern stems (e.g. "парковк") back to the complete word from the transcript.
  const found = raw.match(new RegExp(escaped + "[A-Za-zА-Яа-яЁё0-9-]*", "i"));
  return found ? found[0].trim() : term;
}

function keyV454IsNegatedFeature(text, evidence) {
  const raw = String(text == null ? "" : text).toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
  const needle = String(evidence == null ? "" : evidence).toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
  const index = raw.indexOf(needle);
  if (index < 0) return false;
  // Extractor evidence can be a word stem (e.g. "парковк"); extend it to the full token.
  const escapedNeedle = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fullMatch = raw.slice(index).match(new RegExp("^" + escapedNeedle + "[A-Za-zА-Яа-яЁё0-9-]*", "i"));
  const evidenceLength = fullMatch ? fullMatch[0].length : needle.length;
  // Avoid Cyrillic \b boundaries: conjunctions are separated explicitly.
  const separators = /[,;.!?\n]|(?:^|\s)(?:но|однако|зато)(?=\s)/gi;
  let start = 0;
  let match;
  while ((match = separators.exec(raw)) !== null) {
    if (match.index + match[0].length <= index) start = match.index + match[0].length;
    else break;
  }
  separators.lastIndex = index + evidenceLength;
  let end = raw.length;
  const nextSeparator = separators.exec(raw);
  if (nextSeparator) end = nextSeparator.index;
  const clause = raw.slice(start, end);
  const localIndex = index - start;
  const before = clause.slice(0, localIndex).trim();
  const after = clause.slice(localIndex + evidenceLength).trim();
  const negativeBefore = /(?:не\s+(?:нужен|нужна|нужно|нужны|хочу|важен|важна|важно|важны)|без|не\s+подходит|не\s+рассматриваем|исключить)\s*$/i.test(before);
  // Avoid \b here: JavaScript word boundaries do not reliably recognize Cyrillic letters.
  const negativeAfter = /^(?:не\s+(?:нужен|нужна|нужно|нужны|подходит|хочу|рассматриваем|важен|важна|важно|важны)|не\s+обязателен|не\s+обязательна)(?:\s|$|[,.;!?])/i.test(after);
  return negativeBefore || negativeAfter;
}

function keyV454FilterSignals(text, extraction) {
  const signals = Array.isArray(extraction?.signals) ? extraction.signals : [];
  return signals.filter((signal) => {
    if (signal.type !== "MUST_HAVE") return true;
    const evidence = String(signal.evidence || "").toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
    if (/^(?:обязательн\w*|важно,?\s+чтобы)$/i.test(evidence)) return false;
    if (!/(?:балкон|парковк|паркинг|гардероб|отделк|лиф|закрыт|детск|сад|школ|метро)/i.test(evidence)) return false;
    return !keyV454IsNegatedFeature(text, evidence);
  });
}

function keyV454ExtractStructuredValues(text, signals) {
  const raw = String(text == null ? "" : text).trim();
  const values = {};
  const hasType = (type) => signals.some((signal) => signal.type === type);

  if (hasType("ROOMS")) {
    const match = raw.match(/студи\w*|однокомнатн\w*|двухкомнатн\w*|тр[её]хкомнатн\w*|четыр[её]хкомнатн\w*|однушк\w*|двушк\w*|трешк\w*|\d\s*[-–]?\s*комнат\w*/i);
    if (match) {
      const phrase = match[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
      if (/студи/.test(phrase)) values.rooms = "Студия";
      else if (/однокомнатн|однушк/.test(phrase)) values.rooms = "1-комнатная";
      else if (/двухкомнатн|двушк/.test(phrase)) values.rooms = "2-комнатная";
      else if (/трехкомнатн|трешк/.test(phrase)) values.rooms = "3-комнатная";
      else if (/четырехкомнатн/.test(phrase)) values.rooms = "4-комнатная";
      else {
        const number = phrase.match(/\d/);
        if (number) values.rooms = `${number[0]}-комнатная`;
      }
    }
  }

  if (hasType("BUDGET")) {
    const match = raw.match(/(?:до|не более|максимум|в пределах)\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб(?:лей|ля)?|р\.?)/i);
    if (match) values.budgetMax = match[0].replace(/\s+/g, " ").trim();
  }

  if (hasType("DISTRICT")) {
    const explicit = raw.match(/(?:в районе|район)\s+([^,.;!?]+?)(?=\s+(?:но|а|однако|бюджет|до|нужен|нужна|нужно|нужны|хочу|ищу|важно|обязательно|квартира|студия|дом|срок|площадь)\s|[,.;!?]|$)/i);
    if (explicit && explicit[1].trim()) values.district = explicit[1].trim();
    else if (/в центре/i.test(raw)) values.district = "Центр";
    else if (/за городом/i.test(raw)) values.district = "За городом";
  }

  if (hasType("PROPERTY_TYPE")) {
    const match = raw.match(/апартамент[а-яё]*|таунхаус[а-яё]*|новостройк[а-яё]*|вторичк[а-яё]*|жилой комплекс|квартир[а-яё]*|дом[а-яё]*/i);
    if (match) {
      const phrase = match[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
      if (/апартамент/.test(phrase)) values.propertyType = "Апартаменты";
      else if (/таунхаус/.test(phrase)) values.propertyType = "Таунхаус";
      else if (/новостройк|жилой комплекс/.test(phrase)) values.propertyType = "Новостройка";
      else if (/вторичк/.test(phrase)) values.propertyType = "Вторичное жильё";
      else if (/квартир/.test(phrase)) values.propertyType = "Квартира";
      else if (/дом/.test(phrase)) values.propertyType = "Дом";
    }
  }

  if (hasType("AREA")) {
    const match = raw.match(/\d+(?:[.,]\d+)?\s*(?:м²|кв\.?\s*м|квадратн[а-яё]*\s+метр[а-яё]*)/i);
    if (match) values.area = match[0].replace(/кв\.?\s*м|квадратн\w*\s+метр\w*/i, "м²").replace(/\s+/g, " ").trim();
  }

  if (hasType("TIMING")) {
    const match = raw.match(/до конца года|в этом году|как можно скорее|срочно|(?:срок сдачи|ключи|заселиться)\s+(?:в|до|через|не позднее)\s+[^,.;!?]+/i);
    if (match) values.timeframe = match[0].replace(/\s+/g, " ").trim();
  }

  if (hasType("MUST_HAVE")) {
    const featureSignals = signals.filter((signal) => signal.type === "MUST_HAVE" && /(?:балкон|парковк|паркинг|гардероб|отделк|лиф|закрыт|детск|сад|школ|метро)/i.test(signal.evidence));
    const items = [];
    for (const signal of featureSignals) {
      if (keyV454IsNegatedFeature(raw, signal.evidence)) continue;
      const evidence = keyV454OriginalEvidence(raw, signal.evidence);
      if (evidence && !items.some((item) => item.toLowerCase() === evidence.toLowerCase())) items.push(evidence[0].toLocaleUpperCase("ru-RU") + evidence.slice(1));
    }
    if (items.length) values.mustHave = items.join("; ");
  }

  if (hasType("DEALBREAKER")) {
    const matches = raw.match(/без\s+(?:первого этажа|ипотеки|отделки|балкона|студии|парковки|паркинга)|не\s+(?:нужен|нужна|нужно|нужны)\s+(?:балкон[а-яё]*|парков[а-яё]*|паркинг|лиф[а-яё]*|гардероб[а-яё]*|отделк[а-яё]*|студи[а-яё]*|ипотек[а-яё]*)|(?:балкон[а-яё]*|парков[а-яё]*|паркинг|лиф[а-яё]*|гардероб[а-яё]*|отделк[а-яё]*|студи[а-яё]*|ипотек[а-яё]*)\s+не\s+(?:нужен|нужна|нужно|нужны)|не первый этаж|не хочу\s+(?:первый этаж|студию|вторичку|дом|апартаменты|ипотеку)|не рассматриваем\s+(?:первый этаж|студию|вторичку|дом|апартаменты|ипотеку)|не подходит\s+(?:первый этаж|студия|вторичка|дом|апартаменты)/gi);
    if (matches && matches.length) values.dealbreakers = [...new Set(matches.map((value) => value.trim()))].join("; ");
  }

  return values;
}

function keyV454AppendUnique(existing, addition) {
  const current = String(existing == null ? "" : existing).trim();
  const incoming = String(addition == null ? "" : addition).trim();
  if (!incoming) return current;
  const tokens = current.split(/[;·,\n]+/).map((item) => item.trim()).filter(Boolean);
  if (tokens.some((item) => item.toLocaleLowerCase("ru-RU") === incoming.toLocaleLowerCase("ru-RU"))) return current;
  return current ? `${current}; ${incoming}` : incoming;
}

function keyV454BuildSemanticSummary(signals, values = {}) {
  const labels = {
    REQUIREMENT_CHANGE: "Изменились требования",
    MORE_OPTIONS: "Нужны дополнительные варианты",
    DISTRICT: "Район",
    ROOMS: "Комнаты",
    BUDGET: "Бюджет",
    PROPERTY_TYPE: "Тип недвижимости",
    AREA: "Площадь",
    TIMING: "Сроки",
    MUST_HAVE: "Важно",
    DEALBREAKER: "Не подходит"
  };
  const valueByType = {
    ROOMS: values.rooms,
    BUDGET: values.budgetMax,
    DISTRICT: values.district,
    PROPERTY_TYPE: values.propertyType,
    AREA: values.area,
    TIMING: values.timeframe,
    MUST_HAVE: values.mustHave,
    DEALBREAKER: values.dealbreakers
  };
  const parts = [];
  for (const signal of signals || []) {
    const label = labels[signal.type] || signal.type;
    const value = valueByType[signal.type];
    const displayValue = value || keyV454OriginalEvidence(signal.text || "", signal.evidence);
    const item = displayValue && !["Изменились требования", "Нужны дополнительные варианты"].includes(label)
      ? `${label}: ${displayValue}`
      : label;
    if (!parts.includes(item)) parts.push(item);
  }
  return parts.join(" · ");
}

function keySemanticNeedsCardAnalyze({ text, client = null, source = "interaction" } = {}) {
  const rawText = String(text == null ? "" : text).trim();
  const api = typeof window !== "undefined" ? window.KEYSemanticNeedsV453 : null;
  const extraction = api && typeof api.extract === "function"
    ? api.extract(rawText)
    : { version: "45.3", matched: false, signals: [], byType: {}, text: rawText };
  const signals = keyV454FilterSignals(rawText, extraction);
  const byType = {};
  signals.forEach((signal) => {
    if (!byType[signal.type]) byType[signal.type] = [];
    byType[signal.type].push(signal.evidence);
  });
  const values = signals.length ? keyV454ExtractStructuredValues(rawText, signals) : {};
  return {
    version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
    matched: signals.length > 0,
    source,
    text: rawText,
    signals,
    byType,
    values,
    summary: keyV454BuildSemanticSummary(signals.map((signal) => ({ ...signal, text: rawText })), values),
    clientId: client && client.id != null ? client.id : null
  };
}

function keySemanticNeedsCardMerge(client, analysis, options = {}) {
  if (!client || !analysis || !analysis.matched) return { client, matched: false, applied: {}, pending: [] };
  const oldNeeds = client.needs && typeof client.needs === "object" ? client.needs : {};
  const nextNeeds = { ...oldNeeds };
  const values = analysis.values || {};
  const applied = {};
  const pending = [];
  const scalarFields = ["rooms", "district", "budgetMax", "propertyType", "area", "timeframe"];

  for (const field of scalarFields) {
    const value = String(values[field] == null ? "" : values[field]).trim();
    if (!value) continue;
    const existing = field === "budgetMax" ? (oldNeeds.budgetMax || oldNeeds.budget) : oldNeeds[field];
    if (!String(existing == null ? "" : existing).trim()) {
      nextNeeds[field] = value;
      applied[field] = value;
    } else if (String(existing).toLocaleLowerCase("ru-RU") !== value.toLocaleLowerCase("ru-RU") && !String(existing).toLocaleLowerCase("ru-RU").includes(value.toLocaleLowerCase("ru-RU"))) {
      pending.push({ field, label: ({ rooms: "Комнаты", district: "Район", budgetMax: "Бюджет", propertyType: "Тип недвижимости", area: "Площадь", timeframe: "Сроки" })[field] || field, current: existing, value, reason: "existing_value_preserved" });
    }
  }

  for (const field of ["mustHave", "dealbreakers"]) {
    if (!values[field]) continue;
    const merged = keyV454AppendUnique(oldNeeds[field], values[field]);
    if (merged && merged !== String(oldNeeds[field] == null ? "" : oldNeeds[field])) {
      nextNeeds[field] = merged;
      applied[field] = merged;
    }
  }

  const context = {
    version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
    source: analysis.source,
    text: analysis.text,
    summary: analysis.summary,
    signals: analysis.signals.map((signal) => ({ type: signal.type, evidence: signal.evidence })),
    applied,
    pending,
    recordedAt: options.recordedAt || new Date().toISOString()
  };
  const history = Array.isArray(oldNeeds.semanticHistory) ? oldNeeds.semanticHistory.slice() : [];
  const previous = history[history.length - 1];
  if (!previous || previous.text !== context.text || previous.summary !== context.summary) history.push(context);
  nextNeeds.semanticContext = context;
  nextNeeds.semanticHistory = history.slice(-20);

  return {
    client: { ...client, needs: nextNeeds },
    matched: true,
    applied,
    pending,
    signals: analysis.signals,
    summary: analysis.summary,
    changedFields: Object.keys(applied)
  };
}

function keySemanticNeedsCardApply({ client, text, source = "interaction", recordedAt } = {}) {
  const analysis = keySemanticNeedsCardAnalyze({ text, client, source });
  if (!analysis.matched || !client) return { ...analysis, client, applied: {}, pending: [], changedFields: [] };
  return { ...analysis, ...keySemanticNeedsCardMerge(client, analysis, { recordedAt }) };
}

// Connect the existing real-CRM interaction projection to the semantic needs card.
// The canonical Event Core projection runs first; this adapter only enriches needs.
if (typeof keyApplyInteractionResult === "function" && !keyApplyInteractionResult.__keySemanticNeedsCardV454) {
  const keyApplyInteractionResultV454Base = keyApplyInteractionResult;
  const keyApplyInteractionResultV454 = function(args = {}) {
    const baseClients = keyApplyInteractionResultV454Base(args);
    if (!Array.isArray(baseClients) || !args.clientId) return baseClients;
    const interaction = args.interaction || {};
    const result = args.result || {};
    const sourceText = [
      interaction.comment,
      result?.qualification?.raw,
      result?.showing?.raw,
      result?.showing?.changed,
      result?.payload?.text,
      result?.context
    ].filter((value) => typeof value === "string" && value.trim()).join(". ");
    if (!sourceText) return baseClients;
    const target = baseClients.find((client) => client && client.id === args.clientId);
    if (!target) return baseClients;
    const integrated = keySemanticNeedsCardApply({ client: target, text: sourceText, source: "interaction" });
    if (!integrated.matched) return baseClients;
    return baseClients.map((client) => client && client.id === args.clientId ? integrated.client : client);
  };
  keyApplyInteractionResultV454.__keySemanticNeedsCardV454 = true;
  keyApplyInteractionResult = keyApplyInteractionResultV454;
}

// Connect the reusable voice/text card entry point. The caller receives the updated client
// projection and can persist it through its existing onResult callback.
if (typeof window !== "undefined" && window.KEYVoiceInput && typeof window.KEYVoiceInput.execute === "function" && !window.KEYVoiceInput.execute.__keySemanticNeedsCardV454) {
  const keyVoiceInputExecuteV454Base = window.KEYVoiceInput.execute;
  const keyVoiceInputExecuteV454 = function(input = {}) {
    const baseResult = keyVoiceInputExecuteV454Base(input);
    const attachNeeds = (result) => {
      const originalClient = result && result.client ? result.client : (input.client || null);
      const text = input.text || input.transcript || "";
      const source = input.source || "agent_input";
      const voiceApi = typeof window !== "undefined" ? window.KEYVoiceIntelligence : null;
      const voiceInterpretation = voiceApi && typeof voiceApi.interpret === "function"
        ? voiceApi.interpret({ text, client: originalClient, source })
        : null;
      // Conflicting or self-corrected speech is retained as evidence but must not silently
      // fill client fields until the agent reviews it. Event Core remains unchanged.
      if (voiceInterpretation && voiceInterpretation.needsReview) {
        const analysis = keySemanticNeedsCardAnalyze({ client: originalClient, text, source });
        return {
          ...(result || {}),
          client: originalClient,
          semanticNeeds: analysis,
          clientNeedsUpdated: false,
          semanticNeedsDeferred: Boolean(analysis.matched),
          voiceInterpretation
        };
      }
      const analysis = keySemanticNeedsCardApply({ client: originalClient, text, source });
      if (!analysis.matched) return voiceInterpretation ? { ...(result || {}), voiceInterpretation } : result;
      return {
        ...(result || {}),
        client: analysis.client || originalClient,
        semanticNeeds: analysis,
        clientNeedsUpdated: Boolean(analysis.client && analysis.changedFields && analysis.changedFields.length),
        ...(voiceInterpretation ? { voiceInterpretation } : {})
      };
    };
    return baseResult && typeof baseResult.then === "function"
      ? baseResult.then(attachNeeds)
      : attachNeeds(baseResult);
  };
  keyVoiceInputExecuteV454.__keySemanticNeedsCardV454 = true;
  keyVoiceInputExecuteV454.__baseExecute = keyVoiceInputExecuteV454Base;
  window.KEYVoiceInput.execute = keyVoiceInputExecuteV454;
}

const KEYSemanticNeedsCardV454 = Object.freeze({
  version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
  analyze: keySemanticNeedsCardAnalyze,
  extractValues: keyV454ExtractStructuredValues,
  mergeClient: keySemanticNeedsCardMerge,
  apply: keySemanticNeedsCardApply,
  isNegatedFeature: keyV454IsNegatedFeature,
  principles: [
    "Existing non-empty client need fields are preserved when a conflicting new value is detected.",
    "New explicit values fill empty fields; amenities and dealbreakers are accumulated without duplicates.",
    "Recent recognized context is stored in needs.semanticContext and up to 20 entries in needs.semanticHistory.",
    "State, stage, nextAction and Event Core transitions are not changed by this layer."
  ]
});

if (typeof window !== "undefined") {
  window.KEYSemanticNeedsCardV454 = KEYSemanticNeedsCardV454;
}

// KEY OS V46.7 — voice interaction interpretation (safe, review-first projection).
// This module does not perform speech recognition itself and never mutates Event Core.
// It interprets the transcript already produced by the speech engine and exposes evidence
// plus review flags. A future authenticated server-side ASR/LLM provider can replace this
// rule-based layer without changing the voice UI contract.
const KEY_VOICE_INTELLIGENCE_VERSION = "46.7.0";

function keyVoiceNormalizeUtterance(value) {
  return String(value == null ? "" : value)
    .replace(/[\u00A0\t]+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([,;])(?=\S)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function keyVoiceDetectCorrection(text) {
  const raw = String(text || "");
  const matches = [...raw.matchAll(/(?:^|[,;.!?]\s*|\s+)(?:нет|точнее|вернее|я ошибся|я ошиблась|не так|поправка|исправление)(?:[,;:]?\s+)/ig)];
  if (!matches.length) return { detected: false, marker: null, correctedTail: null };
  const last = matches[matches.length - 1];
  const tailStart = last.index + last[0].length;
  const tail = raw.slice(tailStart).trim();
  return { detected: true, marker: last[0].trim().replace(/[,;:]$/, ""), correctedTail: tail || null };
}

function keyVoiceDetectIntent(text) {
  const raw = String(text || "").trim();
  // Avoid JavaScript \b: it does not treat Cyrillic letters as word characters reliably.
  const commandPattern = /^(?:поставь|переведи|закрой|открой|создай|добавь|удали|напомни|позвони|перезвони|назначь|перенеси|запланируй|отмени|измени|обнови|найди|покажи|свяжи|зафиксируй результат|выполни|отправь)(?=\s|$)/i;
  if (commandPattern.test(raw)) return { type: "agent_command", confidence: 0.86, reason: "explicit_imperative" };
  if (/^(?:клиент|покупатель|он|она|они|мы|я)\s+(?:сказал|сказала|сказали|хочет|хотят|думает|считает|попросил|попросила|попросили|отказал|отказалась|выбрал|выбрала|выбрали)\b/i.test(raw)) {
    return { type: "client_interaction_note", confidence: 0.82, reason: "interaction_narrative" };
  }
  return { type: "client_interaction_note", confidence: 0.62, reason: "default_note_requires_agent_review" };
}

function keyVoiceFindConflicts(text, values = {}) {
  const raw = String(text || "");
  const conflicts = [];
  const budgetMatches = [...raw.matchAll(/(?:до|не более|максимум|бюджет(?:\s+до)?|в пределах)\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб\w*|р\.?)/ig)];
  if (budgetMatches.length > 1) conflicts.push({ type: "multiple_budget_mentions", evidence: budgetMatches.map(x => x[0]) });
  const roomMatches = [...raw.matchAll(/студи\w*|однокомнатн\w*|двухкомнатн\w*|тр[её]хкомнатн\w*|четыр[её]хкомнатн\w*|однушк\w*|двушк\w*|трешк\w*|\d\s*[-–]?\s*комнат\w*/ig)];
  const roomKinds = [...new Set(roomMatches.map(x => x[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ")))];
  if (roomKinds.length > 1 && !keyVoiceDetectCorrection(raw).detected) conflicts.push({ type: "multiple_room_mentions", evidence: roomKinds });
  if (values.budgetMax && /(?:не знаю|примерно|возможно|наверное|кажется|пока не решили)/i.test(raw)) conflicts.push({ type: "uncertain_budget", evidence: values.budgetMax });
  return conflicts;
}

function keyInterpretAgentUtterance(input = {}) {
  const text = keyVoiceNormalizeUtterance(input.text || input.transcript || input.command || "");
  const intent = keyVoiceDetectIntent(text);
  const correction = keyVoiceDetectCorrection(text);
  const semanticApi = typeof window !== "undefined" ? window.KEYSemanticNeedsCardV454 : null;
  const semantic = semanticApi && typeof semanticApi.analyze === "function"
    ? semanticApi.analyze({ text, client: input.client || null, source: input.source || "agent_voice" })
    : { matched: false, signals: [], values: {}, summary: "", text };
  const conflicts = keyVoiceFindConflicts(text, semantic.values || {});
  const reviewReasons = [];
  if (correction.detected) reviewReasons.push("self_correction_detected");
  if (conflicts.length) reviewReasons.push("conflicting_or_ambiguous_facts");
  if (intent.confidence < 0.7) reviewReasons.push("intent_needs_confirmation");
  return {
    version: KEY_VOICE_INTELLIGENCE_VERSION,
    text,
    intent,
    correction,
    facts: semantic.values || {},
    signals: Array.isArray(semantic.signals) ? semantic.signals : [],
    summary: semantic.summary || "",
    conflicts,
    needsReview: reviewReasons.length > 0,
    reviewReasons,
    safety: {
      eventCoreMutation: false,
      workflowTransition: false,
      sourceTextPreserved: true,
      requiresAgentConfirmationForAmbiguity: true
    }
  };
}

const KEYVoiceIntelligence = Object.freeze({
  version: KEY_VOICE_INTELLIGENCE_VERSION,
  normalize: keyVoiceNormalizeUtterance,
  interpret: keyInterpretAgentUtterance,
  detectCorrection: keyVoiceDetectCorrection,
  detectIntent: keyVoiceDetectIntent
});

if (typeof window !== "undefined") {
  window.KEYVoiceIntelligence = KEYVoiceIntelligence;
  if (window.KEYVoiceInput && typeof window.KEYVoiceInput.execute === "function" && !window.KEYVoiceInput.execute.__keyVoiceIntelligenceWrapped) {
    const baseExecute = window.KEYVoiceInput.execute;
    const attachInterpretation = (result, input) => {
      const interpretation = keyInterpretAgentUtterance(input || {});
      if (result && typeof result === "object") return { ...result, voiceInterpretation: interpretation };
      return { result, voiceInterpretation: interpretation };
    };
    const wrappedExecute = function(input = {}) {
      const result = baseExecute(input);
      return result && typeof result.then === "function"
        ? result.then(value => attachInterpretation(value, input))
        : attachInterpretation(result, input);
    };
    wrappedExecute.__keyVoiceIntelligenceWrapped = true;
    wrappedExecute.__baseExecute = baseExecute;
    window.KEYVoiceInput.execute = wrappedExecute;
  }
}
/* KEY OS V46.8 — optional cloud ASR client. Requires a same-origin authenticated session. */
(function registerKEYVoiceCloud(root) {
  if (!root) return;
  const config = () => root.KEYVoiceCloudConfig || {};
  const supportedMime = () => {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
      .find(type => MediaRecorder.isTypeSupported(type)) || '';
  };

  async function getHeaders() {
    const cfg = config();
    const extra = typeof cfg.getAuthHeaders === 'function' ? await cfg.getAuthHeaders() : {};
    return { ...(extra || {}) };
  }

  function stopTracks(value) {
    if (!value) return;
    try { value.getTracks().forEach(track => { try { track.stop(); } catch (_) {} }); } catch (_) {}
  }

  function createRecorder({ onStateChange, onTranscript, onError, onComplete, language = 'ru-RU' } = {}) {
    let stream = null;
    let recorder = null;
    let chunks = [];
    let active = false;
    let status = 'idle';
    let startPromise = null;
    let startCancelled = false;
    const cfg = config();
    const endpoint = typeof cfg.endpoint === 'string' && cfg.endpoint ? cfg.endpoint : '/api/voice/transcribe';
    const emit = (nextStatus, error = null) => {
      status = nextStatus === 'ready' ? 'idle' : nextStatus;
      onStateChange?.({ status: nextStatus, error, supported: true, language, provider: 'cloud' });
    };
    const cleanup = () => {
      stopTracks(stream);
      stream = null;
      recorder = null;
      chunks = [];
      active = false;
    };
    const complete = () => { try { onComplete?.(); } catch (_) {} };

    function start() {
      if (active) return Promise.resolve(true);
      if (startPromise) return startPromise;
      if (!cfg.enabled) return Promise.reject(new Error('cloud_voice_not_enabled'));
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return Promise.reject(new Error('cloud_voice_not_supported'));
      const mimeType = supportedMime();
      if (!mimeType) return Promise.reject(new Error('cloud_voice_format_not_supported'));

      startCancelled = false;
      status = 'starting';
      emit('starting');
      const pending = Promise.resolve().then(async () => {
        let acquiredStream = null;
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          if (startCancelled) {
            stopTracks(acquiredStream);
            status = 'idle';
            complete();
            return false;
          }
          stream = acquiredStream;
          chunks = [];
          recorder = new MediaRecorder(stream, { mimeType });
          recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
          recorder.onerror = () => {
            emit('error', 'microphone_recording_failed');
            cleanup();
            onError?.('microphone_recording_failed');
            complete();
          };
          recorder.onstop = async () => {
            const recordedType = recorder?.mimeType || mimeType;
            const blob = new Blob(chunks, { type: recordedType });
            chunks = [];
            // Recording has stopped: release the microphone before network transcription begins.
            stopTracks(stream);
            stream = null;
            active = false;
            try {
              emit('processing');
              if (!blob.size) throw new Error('empty_audio');
              const headers = await getHeaders();
              const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type || mimeType, ...headers }, body: blob, cache: 'no-store' });
              const result = await response.json().catch(() => ({}));
              if (!response.ok) throw new Error(result.error || `transcription_http_${response.status}`);
              const text = String(result.text || '').trim();
              if (!text) throw new Error('empty_transcription');
              onTranscript?.(text, { final: true, source: 'cloud_voice', transcript: text, provider: result.provider || 'openai', model: result.model || null });
              emit('ready');
            } catch (error) {
              const message = String(error?.message || error || 'cloud_transcription_failed');
              emit('error', message);
              onError?.(message);
            } finally {
              cleanup();
              complete();
            }
          };
          recorder.start(250);
          active = true;
          emit('listening');
          return true;
        } catch (error) {
          if (acquiredStream && acquiredStream !== stream) stopTracks(acquiredStream);
          cleanup();
          const message = String(error?.message || error || 'microphone_recording_failed');
          emit('error', message);
          onError?.(message);
          complete();
          throw error;
        } finally {
          if (startPromise === pending) startPromise = null;
        }
      });
      startPromise = pending;
      return pending;
    }

    function stop() {
      if (status === 'starting' && startPromise) {
        startCancelled = true;
        status = 'idle';
        emit('ready');
        return;
      }
      if (status === 'processing') return;
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); }
        catch (error) {
          cleanup();
          const message = String(error?.message || error || 'microphone_stop_failed');
          emit('error', message);
          onError?.(message);
          complete();
        }
      } else {
        cleanup();
        emit('ready');
        complete();
      }
    }

    return { start, stop, getState: () => ({ status, supported: true, provider: 'cloud' }) };
  }

  root.KEYVoiceCloud = { createRecorder, isEnabled: () => Boolean(config().enabled) };
})(typeof window !== 'undefined' ? window : null);
