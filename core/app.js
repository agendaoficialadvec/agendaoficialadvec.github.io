import THEME from "./theme.js";
// ════════════════════════════════════════════════════════════════════════════
// FIREBASE — Setup
// ════════════════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, onAuthStateChanged, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, addDoc, onSnapshot, serverTimestamp, getDocs
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// Configuração da igreja (pasta da igreja → config.js), entregue pelo boot.js
const CFG = window.AGENDA_CONFIG;
const firebaseConfig = CFG.firebase;
const fbApp = initializeApp(firebaseConfig);
const fbAuth = getAuth(fbApp);
const fbDb = getFirestore(fbApp);

const ADMIN_EMAIL = CFG.adminEmail;
const ROLE_LABELS = {
  admin: "Administrador",
  editor: "Editor",
  viewer: "Somente leitura",
  pending: "Aguardando aprovação",
};


// ════════════════════════════════════════════════════════════════════════════
// PALETA DE CORES (legenda da igreja — cores vivas com texto contrastante)
// ════════════════════════════════════════════════════════════════════════════
const MINISTRIES = {
  CULTOS:               { label: "Cultos de Celebração e Vitória",             color: "#00BFFF", text: "#003E5C" },
  EDP:                  { label: "EDP - Escola da Palavra",                     color: "#00BFFF", text: "#003E5C" },
  SEDE:                 { label: "Advec Sede (RJ)",                            color: "#FFD600", text: "#3D2F00" },
  SANTA_CEIA:           { label: "Santa Ceia / Batismo",                        color: "#1565C0", text: "#FFFFFF" },
  CONNECT:              { label: "Connect Jovens",                              color: "#0F0F0F", text: "#FFFFFF" },
  VITORIOSAS:           { label: "Vitoriosas",                                  color: "#E91E63", text: "#FFFFFF" },
  ADOLESCENTES:         { label: "Adolescentes",                                color: "#FF9800", text: "#3D1F00" },
  ADVEC_BSB:            { label: "Advec Regional (BSB)",                        color: "#E64A19", text: "#FFFFFF" },
  KIDS:                 { label: "Kids",                                        color: "#9FA8DA", text: "#1A237E" },
  HOMENS_VENCEDORES:    { label: "Homens Vencedores",                           color: "#9E9E9E", text: "#1A1A1A" },
  LOUVOR:               { label: "Louvor",                                      color: "#E53935", text: "#FFFFFF" },
  DIVERSOS:             { label: "Diversos (outros)",                           color: "#B71C1C", text: "#FFFFFF" },
  CONFERENCIA:          { label: "Conferências (Filiais)",                      color: "#43A047", text: "#FFFFFF" },
  FAMILIA:              { label: "Dep. Família",                                color: "#1B5E20", text: "#FFFFFF" },
  RECOMECO:             { label: "Recomeço",                                    color: "#FF7043", text: "#FFFFFF" },
  VENCEDORES_RENOVADOS: { label: "Vencedores Renovados",                        color: "#78909C", text: "#FFFFFF" },
  SOCIOAMBIENTAL:       { label: "Socioambiental",                              color: "#9575CD", text: "#FFFFFF" },
};

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];
const DAY_NAMES_SHORT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const DAY_NAMES_MED = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DAY_NAMES_FULL = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

// Datas-chave
const AGENDA_START = CFG.agendaStart || "2026-12-01";   // antes disso: agenda inativa (meses anteriores ficam desativados)

// ════════════════════════════════════════════════════════════════════════════
// IDENTIDADE / CABEÇALHO — valores padrão (editáveis pelo ADMIN nas configurações)
// Guardados no Firestore em config/site; aqui ficam os fallbacks usados enquanto
// não há config salva (e como base para "restaurar padrão").
// ════════════════════════════════════════════════════════════════════════════
// O TEMA DO ANO (ano, título, versículo) é FIXO aqui no código — não vem do Firestore,
// para a agenda já abrir certa, sem "piscar" o tema antigo. Para o próximo ano, edite
// os valores abaixo e o bloco do banner no HTML (#hdr-banner).
// O que o ADMIN edita na tela (Configurações → Dirigentes): leaderName e viceName.
const SITE_CONFIG_DEFAULTS = {
  churchName: CFG.churchName,
  year:       THEME.year,          // tema do ano: core/theme.js (vale para todas as igrejas)
  yearScript: THEME.yearScript,
  yearShout:  THEME.yearShout,
  verseTitle: THEME.verseTitle,
  verseRef:   THEME.verseRef,
  leaderName: CFG.leaderName,
  viceName:   CFG.viceName || "",  // vazio = não há vice dirigente (a linha some do cabeçalho)
};
// Configuração efetiva: tema fixo + dirigentes (do Firestore, se houver).
function getSiteConfig() {
  const sv = state.siteConfig || {};
  const pick = (k) => (typeof sv[k] === "string" ? sv[k] : SITE_CONFIG_DEFAULTS[k]);
  return { ...SITE_CONFIG_DEFAULTS, leaderName: pick("leaderName"), viceName: pick("viceName") };
}

// Aplica a configuração do cabeçalho no DOM (topbar, banner, dirigentes) e no
// título da aba. Chamado na inicialização e sempre que a config muda no Firestore.
function applyHeaderConfig() {
  const c = getSiteConfig();
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set("hdr-church-name", c.churchName);
  set("hdr-year", c.year);
  set("hdr-script", c.yearScript);
  set("hdr-shout", c.yearShout);
  set("hdr-verse-title", c.verseTitle);
  set("hdr-verse-ref", c.verseRef);
  set("hdr-leader", c.leaderName);
  set("hdr-vice", c.viceName);
  const viceRow = document.getElementById("hdr-vice-row");
  if (viceRow) viceRow.style.display = (c.viceName || "").trim() ? "" : "none";
  const banner = document.getElementById("hdr-banner");
  if (banner) banner.setAttribute("aria-label", `${c.yearScript} ${c.yearShout} ${c.year} — ${c.verseTitle} (${c.verseRef})`);
  document.title = `${c.churchName} — Agenda`;
}

// Salva (merge) a configuração do cabeçalho. Apenas ADMIN.
async function saveSiteConfig(data) {
  if (!isAdminUser()) { showToast("Apenas o administrador pode editar o cabeçalho", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "config", "site"), {
      ...(state.siteConfig || {}), ...data,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    return true;
  } catch (err) { showToast("Erro ao salvar cabeçalho: " + err.message, "error"); return false; }
}

// ════════════════════════════════════════════════════════════════════════════
// CULTOS FIXOS — mudança de DIA DA SEMANA (regras com data de vigência)
// ════════════════════════════════════════════════════════════════════════════
// Alguns cultos semanais podem trocar de dia. Cada regra diz:
//   "a partir de <from>, o template <templateId> passa a ocorrer na <weekday>"
//   (0=domingo … 6=sábado) — ou "deixa de acontecer" quando weekday = null.
// As regras ficam em config/recurring no Firestore (aba "Cultos Fixos", admin) e
// caem nos padrões abaixo enquanto não houver nada salvo.
//
// ⚠️ NADA é apagado quando um culto muda de dia: a regra só vale de <from> em
// diante, então todo o histórico (escalas, pregadores, cancelamentos) continua
// exatamente como está. Desfazer a regra devolve tudo ao estado anterior.

// Cultos semanais que podem ser movidos pela tela (aba "Cultos Fixos") e a estrutura PADRÃO
// de cada igreja vêm do config.js da pasta da igreja (CFG.schedule).
// Mudanças futuras: use "Nova mudança" na aba Cultos Fixos.
const MOVABLE_RECURRING = CFG.schedule.movable;

// Mudanças cadastradas começam do zero: só valem as regras gravadas com rev = RULES_REV.
const RULES_REV = 2;
const RECURRING_RULES_DEFAULTS = [];

// Dia padrão (sem nenhuma mudança cadastrada) de cada culto movível numa data (-1 = não acontece).
function baseDowFor(templateId, fallbackDow, dateStr) {
  return CFG.schedule.baseDow ? CFG.schedule.baseDow(templateId, fallbackDow, dateStr) : fallbackDow;
}

// Regras em vigor: o que estiver salvo no Firestore ou, na falta, os padrões.
function getRecurringRules() {
  const saved = Array.isArray(state.recurringRules) ? state.recurringRules : RECURRING_RULES_DEFAULTS;
  return saved.filter(r => r && r.rev === RULES_REV);   // regras antigas (sem rev) são ignoradas
}
function usingDefaultRecurringRules() { return !Array.isArray(state.recurringRules); }

// Regra que vale para um template numa data (a mais recente com from <= data)
function getRecurringRuleFor(templateId, dateStr) {
  let best = null;
  for (const r of getRecurringRules()) {
    if (!r || r.templateId !== templateId || !r.from) continue;
    if (r.from > dateStr) continue;
    if (!best || r.from > best.from) best = r;
  }
  return best;
}

// Dia da semana em vigor (0-6); -1 = o culto foi encerrado naquela data
function effectiveDowFor(templateId, nativeDow, dateStr) {
  const r = getRecurringRuleFor(templateId, dateStr);
  if (!r) return baseDowFor(templateId, nativeDow, dateStr);
  return (r.weekday === null || r.weekday === undefined) ? -1 : Number(r.weekday);
}

// O template acontece nesta data? (dow = dia da semana da data)
function occursOnDate(templateId, nativeDow, dateStr, dow) {
  return effectiveDowFor(templateId, nativeDow, dateStr) === dow;
}

// Grava a lista completa de regras (admin-only). Merge no doc config/recurring.
async function saveRecurringRules(rules) {
  if (!isAdminUser()) { showToast("Apenas o administrador pode alterar os cultos fixos", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "config", "recurring"), {
      rules,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    return true;
  } catch (err) {
    showToast("Erro ao salvar mudança: " + err.message, "error");
    return false;
  }
}

// 3ª ocorrência de um dia da semana no mês — cai sempre entre os dias 15 e 21
function isThirdWeekdayOfMonth(date, dow) {
  if (date.getDay() !== dow) return false;
  const d = date.getDate();
  return d >= 15 && d <= 21;
}
// A data da 3ª ocorrência do dia `dow` no mês de `year`/`month` (0-11)
function thirdWeekdayOfMonth(year, month, dow) {
  for (let d = 15; d <= 21; d++) {
    const t = new Date(year, month, d);
    if (t.getDay() === dow) return t;
  }
  return null;
}
// Texto amigável do dia de um culto fixo ("toda terça" / "3ª terça do mês")
function dowPhrase(dow, monthly) {
  if (dow === null || dow === undefined || dow < 0) return "não acontece";
  const nome = DAY_NAMES_MED[Number(dow)].toLowerCase();
  return monthly ? `3ª ${nome} do mês` : `toda ${nome}`;
}

// Data (YYYY-MM-DD) em formato brasileiro, para textos da interface
function brDate(ds) {
  if (!ds || ds.length < 10) return ds || "";
  return ds.slice(8, 10) + "/" + ds.slice(5, 7) + "/" + ds.slice(0, 4);
}

// A data do dia da semana `dow` dentro da semana que começa na segunda `monday`
function dateOfDowInWeek(monday, dow) {
  const off = dow === 0 ? 6 : dow - 1;   // semana segunda→domingo
  const d = new Date(monday);
  d.setDate(d.getDate() + off);
  return d;
}

// ════════════════════════════════════════════════════════════════════════════
// EVENTOS RECORRENTES CRIADOS PELA TELA (séries) — config/series
// ════════════════════════════════════════════════════════════════════════════
// Cada série gera ocorrências automáticas no calendário, como os cultos fixos:
//   freq "weekly"  + interval 1  → toda quarta
//   freq "weekly"  + interval 2  → quarta sim, quarta não (contado a partir da 1ª data)
//   freq "weekly"  + interval 3/4 → a cada 3 / 4 semanas
//   freq "monthly" + nth 1..4 / -1 → 1ª..4ª / última quarta do mês
// Formato: { id, title, time, ministry, location, preacher, notes, freq, interval,
//            weekday (0-6), nth, start "YYYY-MM-DD", end "YYYY-MM-DD" | "" }
// O templateId de cada série é "ser_<id>", então cada data tem slotId próprio
// (ser_<id>_YYYY-MM-DD) e funciona igual aos fixos: pregador por data, cancelar
// um dia avulso, flyer, observações, "🔑 aplicar nas próximas".

function getRecurringSeries() {
  return Array.isArray(state.recurringSeries) ? state.recurringSeries : [];
}
function seriesTemplateId(s) { return "ser_" + s.id; }

// 1ª data >= start que cai no dia da semana da série (âncora da contagem quinzenal)
function seriesAnchorDate(s) {
  const a = parseDate(s.start);
  const wd = Number(s.weekday);
  while (a.getDay() !== wd) a.setDate(a.getDate() + 1);
  return a;
}

// A série acontece nesta data?
function seriesOccursOn(s, dateStr, date) {
  if (!s || !s.start || s.weekday === null || s.weekday === undefined) return false;
  if (dateStr < s.start) return false;
  if (s.end && dateStr > s.end) return false;
  if (date.getDay() !== Number(s.weekday)) return false;
  if (s.freq === "monthly") {
    const d = date.getDate();
    const nth = Number(s.nth || 1);
    if (nth === -1) {
      const dim = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return d + 7 > dim;                  // última ocorrência do mês
    }
    return Math.ceil(d / 7) === nth;       // 1ª = dias 1-7, 2ª = 8-14, 3ª = 15-21, 4ª = 22-28
  }
  const interval = Math.max(1, Number(s.interval || 1));
  if (interval === 1) return true;
  const diffDays = Math.round((date - seriesAnchorDate(s)) / 86400000);
  return diffDays >= 0 && Math.round(diffDays / 7) % interval === 0;
}

// Texto amigável da frequência ("Quarta sim, quarta não", "Última sexta do mês"…)
function seriesPhrase(s) {
  const nome = DAY_NAMES_MED[Number(s.weekday)] || "?";
  const min = nome.toLowerCase();
  if (s.freq === "monthly") {
    const nth = Number(s.nth || 1);
    return (nth === -1 ? `Última ${min}` : `${nth}ª ${min}`) + " do mês";
  }
  const interval = Math.max(1, Number(s.interval || 1));
  if (interval === 1) return `Toda ${min}`;
  if (interval === 2) return `${nome} sim, ${min} não (a cada 2 semanas)`;
  return `A cada ${interval} semanas, na ${min}`;
}

// Próximas N datas (YYYY-MM-DD) a partir de `fromStr` — usado na prévia e na lista
function seriesNextDates(s, fromStr, n = 6, maxDays = 800) {
  const out = [];
  const startStr = (s.start && s.start > fromStr) ? s.start : fromStr;
  const cur = parseDate(startStr);
  for (let i = 0; i < maxDays && out.length < n; i++) {
    const ds = formatDate(cur);
    if (s.end && ds > s.end) break;
    if (seriesOccursOn(s, ds, cur)) out.push(ds);
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

// Grava a lista completa de séries (admin-only). Usa o doc config/series —
// coberto pela mesma Security Rule de "config" (não precisa de regra nova).
async function saveRecurringSeries(items) {
  if (!isAdminUser()) { showToast("Apenas o administrador pode alterar eventos recorrentes", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "config", "series"), {
      items,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    return true;
  } catch (err) {
    showToast("Erro ao salvar evento recorrente: " + err.message, "error");
    return false;
  }
}

// ─── Tipos de evento que NÃO pedem pregador(a)/professor(a) ───
// Guardado em config/ministryOptions → { noPreacher: [chaves] } (admin, regra de "config").
// Efeito: some o "Pregador(a) a definir" / "Professor(a) a definir" / "Lição a definir"
// e o evento não fica com aparência de "vazio". Se alguém preencher um nome, ele aparece normal.
function ministryNoPreacher(key) {
  return !!(state.noPreacherTypes && state.noPreacherTypes.has(key));
}
async function setMinistryNoPreacher(key, on) {
  if (!isAdminUser()) { showToast("Apenas o administrador pode alterar", "error"); return false; }
  const set = new Set(state.noPreacherTypes || []);
  if (on) set.add(key); else set.delete(key);
  try {
    await setDoc(doc(fbDb, "config", "ministryOptions"), {
      noPreacher: [...set],
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    return true;
  } catch (err) {
    showToast("Erro ao salvar: " + err.message, "error");
    return false;
  }
}

// ─── Tipos de evento que NÃO pedem local ───
// Guardado em config/ministryOptions → { noLocation: [chaves] } (mesmo documento do noPreacher).
// Efeito: some o "Local a definir" e o local não conta para o evento parecer "vazio".
// Se alguém preencher um local mesmo assim, ele aparece normal.
function ministryNoLocation(key) {
  return !!(state.noLocationTypes && state.noLocationTypes.has(key));
}
async function setMinistryNoLocation(key, on) {
  if (!isAdminUser()) { showToast("Apenas o administrador pode alterar", "error"); return false; }
  const set = new Set(state.noLocationTypes || []);
  if (on) set.add(key); else set.delete(key);
  try {
    await setDoc(doc(fbDb, "config", "ministryOptions"), {
      noLocation: [...set],
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    return true;
  } catch (err) {
    showToast("Erro ao salvar: " + err.message, "error");
    return false;
  }
}

// Dia anterior a uma data YYYY-MM-DD
function prevDayStr(ds) {
  const d = parseDate(ds); d.setDate(d.getDate() - 1); return formatDate(d);
}

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATES DE EVENTOS RECORRENTES
// ════════════════════════════════════════════════════════════════════════════
// Campos editáveis disponíveis:
//   - "preacher" → Pregador
//   - "professor" → Professor da EDP
//   - "lesson" → Lição (EDP)
// O título, hora e ministério são fixos para cada template.

// Domingo padrão (igual para as igrejas): EDP 9h, Celebração 10h e 18h30; 1º domingo = Santa Ceia
// (transmissão). opts.santaCeiaMorningOnlyFrom: a partir dessa data a Santa Ceia é só de manhã (10h,
// sem EDP) e a noite é Culto de Celebração.
function standardSundayEvents(dateStr, date, opts) {
  const events = [];
  const isSantaCeia = isSantaCeiaSunday(date);
  if (isSantaCeia && opts.santaCeiaMorningOnlyFrom && dateStr >= opts.santaCeiaMorningOnlyFrom) {
    events.push(template("dom_sc_1000",  "Santa Ceia (Transmissão)", "10:00", "SANTA_CEIA", ["preacher"], { preacher: "Pr. Silas Malafaia" }));
    events.push(template("dom_cel_1830", "Culto de Celebração – Noite", "18:30", "CULTOS", ["preacher"]));
  } else if (isSantaCeia) {
    events.push(template("dom_edp_0900", "EDP", "09:00", "EDP", ["professor"]));
    events.push(template("dom_sc_1000",  "Santa Ceia (Transmissão)", "09:30", "SANTA_CEIA", ["preacher"], { preacher: "Pr. Silas Malafaia" }));
    events.push(template("dom_sc_1830",  "Santa Ceia (Transmissão)", "18:30", "SANTA_CEIA", ["preacher"], { preacher: "Pr. Silas Malafaia" }));
  } else {
    events.push(template("dom_edp_0900", "EDP", "09:00", "EDP", ["professor", "lesson"]));
    events.push(template("dom_cel_1000", "Culto de Celebração – Manhã", "10:00", "CULTOS", ["preacher"]));
    events.push(template("dom_cel_1830", "Culto de Celebração – Noite", "18:30", "CULTOS", ["preacher"]));
  }
  return events;
}

// Eventos fixos do dia: domingo padrão (ou CFG.schedule.sundayEvents) + dias de semana da igreja
// (CFG.schedule.weekdayEvents) + eventos recorrentes criados pela tela.
function getRecurringEventsForDate(dateStr) {
  if (dateStr < AGENDA_START) return [];
  const date = parseDate(dateStr);
  const dow = date.getDay();
  const S = CFG.schedule;
  const ctx = {
    dateStr, date, dow,
    template, effectiveDowFor, occursOnDate, isThirdWeekdayOfMonth,
    standardSunday: (opts) => standardSundayEvents(dateStr, date, opts || S.sunday || {}),
  };
  const events = [];

  // ─── DOMINGO ───
  if (dow === 0) {
    events.push(...(S.sundayEvents ? S.sundayEvents(ctx) : ctx.standardSunday()));
  }

  // ─── Santa Ceia, Regional e cultos semanais (definidos no config.js da igreja) ───
  events.push(...(S.weekdayEvents ? S.weekdayEvents(ctx) : []));

  // ─── EVENTOS RECORRENTES CRIADOS PELA TELA (config/series) ───
  for (const sr of getRecurringSeries()) {
    if (!seriesOccursOn(sr, dateStr, date)) continue;
    const t = template(
      seriesTemplateId(sr), sr.title || "Evento", sr.time || "20:00", sr.ministry || "CULTOS",
      ["preacher", "location"],
      { location: sr.location || CFG.defaultLocation, preacher: sr.preacher ? sr.preacher : undefined }
    );
    if (sr.notes) t.notes = sr.notes;   // observações padrão (editáveis por data)
    t.isSeries = true;
    events.push(t);
  }

  // Adiciona dateStr a cada slotId para diferenciar overrides por data
  return events.map(e => ({ ...e, slotId: `${e.templateId}_${dateStr}`, date: dateStr }));
}

function template(templateId, title, time, ministry, editableFields, opts = {}) {
  const t = {
    templateId, title, time, ministry, editableFields,
    isRecurring: true,
    location: opts.location !== undefined ? opts.location : CFG.defaultLocation
  };
  // Pregador(a) pré-preenchido (continua editável via override por data)
  if (opts.preacher !== undefined) t.preacher = opts.preacher;
  return t;
}

// 3ª quarta-feira do mês (sempre cai entre os dias 15 e 21)
function isThirdWednesday(date) {
  if (date.getDay() !== 3) return false;
  const day = date.getDate();
  return day >= 15 && day <= 21;
}

// Quinta-feira imediatamente após a 3ª QUARTA do mês (Santa Ceia Regional de BSB).
// ⚠️ Esta regra vale só até 31/12/2026 (ancorada na 3ª quarta de propósito: é um evento da
// Advec Brasília). A partir de 01/01/2027 a Regional é na 3ª terça (ver getRecurringEventsForDate).
// (nome histórico mantido para não quebrar referências)
// Quinta-feira imediatamente após a Santa Ceia da 3ª quarta-feira
// (a quarta da véspera é a 3ª quarta do mês). Cai sempre entre os dias 16 e 22,
// no mesmo mês — então não há virada de mês a tratar.
function isThursdayAfterSantaCeia(date) {
  if (date.getDay() !== 4) return false;
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return isThirdWednesday(prev);
}

// Decide se um domingo recebe Santa Ceia (1º domingo do mês a partir de 01/05/2026)
function isSantaCeiaSunday(date) {
  if (date.getDay() !== 0) return false;
  if (formatDate(date) < AGENDA_START) return false;

  const year = date.getFullYear();
  const month = date.getMonth();
  const sundays = [];
  for (let d = 1; d <= 31; d++) {
    const t = new Date(year, month, d);
    if (t.getMonth() !== month) break;
    if (t.getDay() === 0) sundays.push(t.getDate());
  }
  // Regra: 1º domingo do mês recebe Santa Ceia.
  // Exceção: se o 1º domingo é dia 01, então o domingo seguinte recebe.
  let santaCeiaDay = sundays[0] === 1 ? sundays[1] : sundays[0];
  return date.getDate() === santaCeiaDay;
}

// ════════════════════════════════════════════════════════════════════════════
// ESTADO (em memória — preview)
// ════════════════════════════════════════════════════════════════════════════
const state = {
  manualEvents: [],            // eventos cadastrados livremente
  gabAvail: null,              // disponibilidade dos pastores (doc privado gabinetes/_disponibilidade)
  gabAvailOpen: null, gabShareOpen: null, gabMsgOpen: null, peopleViewOpen: false, peopleViewQ: "",
  visitas: [],                 // visitas pastorais (mesma coleção "gabinetes", campo kind = "visita")
  visAvail: null,              // disponibilidade para visitas (doc privado gabinetes/_disponibilidade_visitas)
  gabinetes: [],               // agendamentos de gabinete pastoral (coleção privada "gabinetes"; só quem tem permissão recebe)
  leadersOpen: false,          // modal de edição dos dirigentes (clicando em "Pastor Dirigente", só admin)
  gabListOpen: false,          // tela "Gabinetes" (lista de agendamentos) aberta?
  gabListTab: "next",          // "next" (de hoje em diante) | "past" (anteriores)
  editingGab: null,            // { mode: "new"|"edit", id?, date, time, person, pastor, notes }
  recurringOverrides: {},      // { slotId: { preacher?, professor?, lesson?, location?, notes? } }
  cancelledRecurring: new Set(), // slotIds dos recorrentes cancelados
  viewMode: "month",           // "month" | "week"
  viewYear: 2026,
  viewMonth: 11,               // Dezembro (0-indexed)
  weekStart: null,             // YYYY-MM-DD (segunda-feira) — definido na 1ª vez que entra em modo semana
  selectedDay: null,
  editingEvent: null,
  selectedMinistries: new Set(),  // vazio = mostrar TODOS; com itens = mostrar SÓ esses
  selectedWeekdays: new Set(),    // vazio = mostrar TODOS; com itens = mostrar SÓ esses dias da semana
  searchText: "",         // Filtro: busca em qualquer texto
  searchPreacher: "",     // Filtro: nome do pregador(a)
  searchLocation: "",     // Filtro: local
  searchMatches: [],      // cache de datas (YYYY-MM-DD) com correspondência aos filtros de busca
  searchPos: -1,          // posição atual no array de matches (-1 = ainda não navegou)
  showFilters: false,

  // ── Dados-mestres (sincronizados com o Firestore) ──
  people: [],
  locations: [],
  ministryLabels: {},
  customMinistries: {},      // { key: { label, color, text } } — tipos cadastrados pelo admin
  cancelledPanel: null,        // data (YYYY-MM-DD) do painel de cultos fixos cancelados
  dayNoticeUI: null,         // painel 'Aviso do dia' no modal: null | menu | none | other | askcancel
  dayNotices: {},            // { "YYYY-MM-DD": { noService: true, reason } } — vem de monthlyNotices (id "dia-YYYY-MM-DD")
  monthlyNotices: {},        // { "YYYY-MM": { biblicalReading, prayerMotives, monthVerse, verseReference } }
  specialPeriods: [],        // [{ id, name, startDate, endDate, bgColor, textColor }]
  siteConfig: {},            // identidade do cabeçalho (config/site no Firestore) — ver SITE_CONFIG_DEFAULTS
  recurringRules: null,      // regras de dia dos cultos fixos (config/recurring); null = usar RECURRING_RULES_DEFAULTS
  recurringSeries: [],       // eventos recorrentes criados pela tela (config/series)
  noPreacherTypes: new Set(),// tipos de evento que não pedem pregador(a) (config/ministryOptions)
  noLocationTypes: new Set(),// tipos de evento que não pedem local (config/ministryOptions)
  seriesEditingId: null,     // id da série aberta no formulário (aba Eventos Recorrentes)

  // ── Modal de configurações ──
  showSettings: false,
  settingsTab: "people",      // "people" | "locations" | "ministries" | "notices" | "users" | "header" | "recurring" | "series" | "backup" | "periods"

  // ── Autenticação ──
  auth: {
    view: "loading",          // "loading" | "login" | "pending" | "denied" | "app"
    user: null,               // Firebase User
    userDoc: null,            // { email, displayName, role, approved, createdAt }
    loginMode: "google",      // "google" | "email"
    loginError: "",
    busy: false,
  },
  // Lista de usuários (preenchida quando admin abre a aba "Usuários")
  users: [],
};

let nextId = 0;
let confirmingDelete = null;
let firestoreUnsubscribers = [];

// ════════════════════════════════════════════════════════════════════════════
// AUTH — Login, Logout, gestão de sessão
// ════════════════════════════════════════════════════════════════════════════

function canEdit() {
  const r = state.auth.userDoc?.role;
  return r === "admin" || r === "editor";
}
function isAdminUser() {
  return state.auth.userDoc?.role === "admin";
}
// Gabinetes pastorais: permissão própria por usuário (campo "gabinetes" no doc do usuário):
// "none" (não visualiza) | "view" (visualiza) | "edit" (edita). Admin sempre edita.
function gabLevel() {
  const d = state.auth.userDoc;
  if (!d || !d.approved || d.role === "pending") return "none";
  if (d.role === "admin") return "edit";
  return (d.gabinetes === "edit" || d.gabinetes === "view") ? d.gabinetes : "none";
}
function canViewGab() { return gabLevel() !== "none"; }
function canEditGab() { return gabLevel() === "edit"; }

onAuthStateChanged(fbAuth, async (user) => {
  if (!user) {
    state.auth.user = null;
    state.auth.userDoc = null;
    state.auth.view = "login";
    // Limpa listeners do firestore se havia
    firestoreUnsubscribers.forEach(u => { try { u(); } catch (_) {} });
    firestoreUnsubscribers = [];
    state.manualEvents = [];
    state.gabinetes = []; state.visitas = []; state.visAvail = null;
    state.gabAvail = null; state.gabAvailOpen = null; state.gabShareOpen = null; state.gabMsgOpen = null;
    state.gabListOpen = false;
    state.leadersOpen = false;
    state.editingGab = null;
    state.recurringOverrides = {};
    state.cancelledRecurring = new Set();
    state.people = [];
    state.locations = [];
    state.ministryLabels = {};
    state.customMinistries = {};
    state.specialPeriods = [];
    state.monthlyNotices = {};
    state.dayNotices = {};
    state.siteConfig = {};
    state.recurringSeries = [];
    state.noPreacherTypes = new Set();
    state.noLocationTypes = new Set();
    applyHeaderConfig();
    renderAuthScreens();
    return;
  }

  state.auth.user = user;
  state.auth.view = "loading";
  renderAuthScreens();

  try {
    const uref = doc(fbDb, "users", user.uid);
    let usnap = await getDoc(uref);

    if (!usnap.exists()) {
      // Primeiro acesso — cria o doc
      const isOwner = user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const newDoc = {
        email: user.email || "",
        displayName: user.displayName || user.email || "Usuário",
        role: isOwner ? "admin" : "pending",
        approved: !!isOwner,
        createdAt: serverTimestamp(),
      };
      await setDoc(uref, newDoc);
      usnap = await getDoc(uref);
    } else {
      // Auto-promove o ADMIN_EMAIL caso o doc exista sem ser admin (recuperação)
      const data = usnap.data();
      if (user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
          && (data.role !== "admin" || !data.approved)) {
        await updateDoc(uref, { role: "admin", approved: true });
        usnap = await getDoc(uref);
      }
    }

    state.auth.userDoc = usnap.data();

    if (state.auth.userDoc.approved) {
      state.auth.view = "app";
      initFirestoreListeners();
    } else {
      state.auth.view = "pending";
    }
  } catch (err) {
    console.error("Erro no login:", err);
    state.auth.loginError = err.message || "Erro ao verificar sua conta.";
    state.auth.view = "denied";
  }

  renderAuthScreens();
});

async function loginWithGoogle() {
  state.auth.busy = true;
  state.auth.loginError = "";
  renderAuthScreens();
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(fbAuth, provider);
    // onAuthStateChanged cuida do resto
  } catch (err) {
    console.error(err);
    state.auth.loginError = mapAuthError(err);
  } finally {
    state.auth.busy = false;
    renderAuthScreens();
  }
}

async function loginWithEmail(email, password) {
  state.auth.busy = true;
  state.auth.loginError = "";
  renderAuthScreens();
  try {
    await signInWithEmailAndPassword(fbAuth, email, password);
  } catch (err) {
    console.error(err);
    state.auth.loginError = mapAuthError(err);
  } finally {
    state.auth.busy = false;
    renderAuthScreens();
  }
}

async function registerWithEmail(email, password) {
  state.auth.busy = true;
  state.auth.loginError = "";
  renderAuthScreens();
  try {
    await createUserWithEmailAndPassword(fbAuth, email, password);
  } catch (err) {
    console.error(err);
    state.auth.loginError = mapAuthError(err);
  } finally {
    state.auth.busy = false;
    renderAuthScreens();
  }
}

async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(fbAuth, email);
    showToast("Email de redefinição enviado", "success");
  } catch (err) {
    showToast(mapAuthError(err), "error");
  }
}

async function doLogout() {
  try {
    await signOut(fbAuth);
  } catch (err) {
    console.error(err);
  }
}

function mapAuthError(err) {
  const code = err.code || "";
  if (code.includes("popup-closed")) return "Login cancelado.";
  if (code.includes("popup-blocked")) return "Popup bloqueado pelo navegador. Permita popups e tente novamente.";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found"))
    return "Email ou senha incorretos.";
  if (code.includes("invalid-email")) return "Email inválido.";
  if (code.includes("email-already-in-use")) return "Este email já está cadastrado. Tente fazer login.";
  if (code.includes("weak-password")) return "Senha muito fraca. Use pelo menos 6 caracteres.";
  if (code.includes("network")) return "Erro de rede. Verifique sua conexão.";
  if (code.includes("too-many-requests")) return "Muitas tentativas. Tente novamente em alguns minutos.";
  return err.message || "Erro desconhecido. Tente novamente.";
}

// ════════════════════════════════════════════════════════════════════════════
// FIRESTORE — Listeners de tempo real
// ════════════════════════════════════════════════════════════════════════════
function initFirestoreListeners() {
  // Limpa listeners antigos se houver
  firestoreUnsubscribers.forEach(u => { try { u(); } catch (_) {} });
  firestoreUnsubscribers = [];

  // Eventos manuais
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "events"), (snap) => {
      state.manualEvents = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      render();
      recomputeSearchMatches();
    }, errOnSnapshot("events"))
  );

  // Overrides de recorrentes
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "overrides"), (snap) => {
      state.recurringOverrides = {};
      snap.docs.forEach(d => { state.recurringOverrides[d.id] = d.data(); });
      render();
      recomputeSearchMatches();
    }, errOnSnapshot("overrides"))
  );

  // Cancelamentos
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "cancelled"), (snap) => {
      state.cancelledRecurring = new Set(snap.docs.map(d => d.id));
      render();
      recomputeSearchMatches();
    }, errOnSnapshot("cancelled"))
  );

  // Pessoas
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "people"), (snap) => {
      state.people = snap.docs.map(d => {
        const data = d.data();
        return {
          name: data.name,
          isGuest: !!data.isGuest,
          gabPastor: !!data.gabPastor,
          visPastor: !!data.visPastor,
          isPinned: data.isPinned !== undefined ? !!data.isPinned : shouldAutoPin(data.name),
          photo: data.photo || null,
          _key: d.id,
        };
      });
      sortPeople(state.people);
      render();
    }, errOnSnapshot("people"))
  );

  // Locais
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "locations"), (snap) => {
      state.locations = snap.docs.map(d => d.data().name).sort((a, b) => a.localeCompare(b, "pt-BR"));
      render();
    }, errOnSnapshot("locations"))
  );

  // Labels customizados de tipos
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "ministryLabels"), (snap) => {
      state.ministryLabels = {};
      snap.docs.forEach(d => { state.ministryLabels[d.id] = d.data().label; });
      render();
    }, errOnSnapshot("ministryLabels"))
  );

  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "monthlyNotices"), (snap) => {
      state.monthlyNotices = {};
      state.dayNotices = {};
      snap.docs.forEach(d => {
        state.monthlyNotices[d.id] = d.data();
        // Avisos "Hoje não haverá Culto/Evento": docs com id "dia-YYYY-MM-DD" (mesma coleção, sem mudar regras)
        if (d.id.startsWith("dia-")) state.dayNotices[d.id.slice(4)] = d.data();
      });
      render();
    }, errOnSnapshot("monthlyNotices"))
  );

  // Tipos de evento personalizados (criados pelo admin)
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "customMinistries"), (snap) => {
      state.customMinistries = {};
      snap.docs.forEach(d => {
        const data = d.data() || {};
        state.customMinistries[d.id] = {
          label: data.label || d.id,
          color: data.color || "#888888",
          text:  data.text  || "#FFFFFF",
        };
      });
      render();
    }, errOnSnapshot("customMinistries"))
  );

  // Períodos especiais (Jejum, Conferência etc.) — banner colorido no calendário
  firestoreUnsubscribers.push(
    onSnapshot(collection(fbDb, "specialPeriods"), (snap) => {
      state.specialPeriods = [];
      snap.docs.forEach(d => {
        const data = d.data() || {};
        state.specialPeriods.push({
          id: d.id,
          name: data.name || "",
          startDate: data.startDate || "",
          endDate: data.endDate || "",
          bgColor: data.bgColor || "#C9A14A",
          textColor: data.textColor || "#0B3A5B",
        });
      });
      state.specialPeriods.sort((a,b) => (a.startDate || "").localeCompare(b.startDate || ""));
      render();
    }, errOnSnapshot("specialPeriods"))
  );

  // Gabinetes pastorais — só para quem tem permissão (visualiza/edita); coleção privada
  if (canViewGab()) {
    firestoreUnsubscribers.push(
      onSnapshot(collection(fbDb, "gabinetes"), (snap) => {
        const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.gabAvail = all.find(d => d.id === "_disponibilidade") || null;
        state.visAvail = all.find(d => d.id === "_disponibilidade_visitas") || null;
        const items = all.filter(d => !String(d.id).startsWith("_"));
        state.gabinetes = items.filter(d => d.kind !== "visita");   // docs antigos (sem kind) = gabinete
        state.visitas = items.filter(d => d.kind === "visita");
        render();
      }, (err) => {
        console.error("Erro no listener gabinetes:", err);
        showToast("Gabinetes: sem acesso. O administrador precisa publicar a regra \"gabinetes\" no Firebase.", "error");
      })
    );
  }

  // Identidade / cabeçalho (config/site) — editável pelo admin
  firestoreUnsubscribers.push(
    onSnapshot(doc(fbDb, "config", "site"), (snap) => {
      state.siteConfig = (snap.exists() && snap.data()) ? snap.data() : {};
      applyHeaderConfig();
      // Guarda os dirigentes no aparelho: na próxima abertura o cabeçalho já nasce certo
      try {
        const cc = getSiteConfig();
        localStorage.setItem("advec_leaders_" + CFG.slug, JSON.stringify({ l: cc.leaderName, v: cc.viceName }));
      } catch (_) {}
      render();
    }, (err) => {
      // Falha graciosa: o cabeçalho usa os valores padrão. Sem toast para não
      // alarmar caso as Security Rules de "config" ainda não tenham sido publicadas.
      console.warn("Listener config/site indisponível (usando cabeçalho padrão):", err?.message || err);
    })
  );

  // Cultos fixos — regras de mudança de dia da semana (config/recurring)
  firestoreUnsubscribers.push(
    onSnapshot(doc(fbDb, "config", "recurring"), (snap) => {
      const data = snap.exists() ? snap.data() : null;
      state.recurringRules = (data && Array.isArray(data.rules))
        ? data.rules.map((r, i) => ({ ...r, id: r.id || ("r" + i) }))
        : null;   // null = ainda não salvo → usa RECURRING_RULES_DEFAULTS
      render();
      recomputeSearchMatches();
    }, (err) => {
      // Falha graciosa: mantém as regras padrão do código, sem alarmar o usuário
      // (ex.: Security Rules de "config" ainda não publicadas).
      console.warn("Listener config/recurring indisponível (usando regras padrão):", err?.message || err);
    })
  );

  // Tipos de evento que não pedem pregador(a) (config/ministryOptions)
  firestoreUnsubscribers.push(
    onSnapshot(doc(fbDb, "config", "ministryOptions"), (snap) => {
      const data = snap.exists() ? snap.data() : null;
      state.noPreacherTypes = new Set((data && Array.isArray(data.noPreacher)) ? data.noPreacher : []);
      state.noLocationTypes = new Set((data && Array.isArray(data.noLocation)) ? data.noLocation : []);
      if (state.showSettings && state.settingsTab === "ministries") renderSettingsModal();
      render();
    }, (err) => {
      console.warn("Listener config/ministryOptions indisponível:", err?.message || err);
    })
  );

  // Eventos recorrentes criados pela tela (config/series)
  firestoreUnsubscribers.push(
    onSnapshot(doc(fbDb, "config", "series"), (snap) => {
      const data = snap.exists() ? snap.data() : null;
      state.recurringSeries = (data && Array.isArray(data.items))
        ? data.items.filter(x => x && x.id)
        : [];
      if (state.showSettings && state.settingsTab === "series") renderSettingsModal();
      render();
      recomputeSearchMatches();
    }, (err) => {
      console.warn("Listener config/series indisponível:", err?.message || err);
    })
  );

  // Seed inicial dos locais (só roda se a coleção tiver vazia)
  seedDefaultLocationsIfEmpty();
}

function errOnSnapshot(name) {
  return (err) => {
    console.error(`Erro no listener ${name}:`, err);
    showToast(`Erro ao sincronizar ${name}: ${err.message}`, "error");
  };
}

async function seedDefaultLocationsIfEmpty() {
  // Verifica uma única vez se a coleção de locais está vazia; se sim, popula com os padrões
  if (!canEdit()) return;
  try {
    const snap = await getDocs(collection(fbDb, "locations"));
    if (snap.empty) {
      const defaults = CFG.defaultLocations;
      for (const name of defaults) {
        const k = masterKey(name);
        await setDoc(doc(fbDb, "locations", k), { name, _key: k });
      }
    }
  } catch (err) {
    console.warn("Falha ao seed de locais:", err);
  }
}

// ════════════════════════════════════════════════════════════════════════════
// UTILITÁRIOS
// ════════════════════════════════════════════════════════════════════════════
const $ = (sel) => document.querySelector(sel);
const generateId = () => `evt_${++nextId}_${Math.random().toString(36).slice(2, 7)}`;

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
// Formato visual de hora: 20:00 → "20h", 18:30 → "18h30"
function formatTime(t) {
  if (!t) return "";
  const parts = String(t).split(":");
  if (parts.length < 2) return t;
  const [h, m] = parts;
  return m === "00" ? `${h}h` : `${h}h${m}`;
}
function parseDate(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function isSameDay(a, b) { return formatDate(a) === formatDate(b); }
function isToday(date) { return isSameDay(date, new Date()); }
function startOfWeek(date) {
  // Retorna a data da SEGUNDA da semana em que `date` cai (semana segunda→domingo)
  const d = (typeof date === "string") ? parseDate(date) : new Date(date);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay();          // 0=Dom, 1=Seg, ..., 6=Sab
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return d;
}
function getWeekDays(mondayStr) {
  // Retorna 7 dias a partir da segunda informada (segunda → domingo)
  const start = parseDate(mondayStr);
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push({ date: d, dateStr: formatDate(d) });
  }
  return out;
}
function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function getCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startWeekday = firstDay.getDay();
  const days = [];
  for (let i = startWeekday; i > 0; i--) {
    const d = new Date(year, month, 1 - i);
    days.push({ date: d, isCurrentMonth: false, dateStr: formatDate(d) });
  }
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const d = new Date(year, month, i);
    days.push({ date: d, isCurrentMonth: true, dateStr: formatDate(d) });
  }
  while (days.length < 42) {
    const last = days[days.length - 1].date;
    const d = new Date(last);
    d.setDate(d.getDate() + 1);
    days.push({ date: d, isCurrentMonth: false, dateStr: formatDate(d) });
  }
  return days;
}

// ─── PARTICIPAÇÕES: além do(a) pregador(a), o evento pode ter Cantor(a)/Banda e Outros ───
// Guardadas em e.participations = [{ kind: "preacher" | "singer" | "other", name }]
// (o nome vem do cadastro "Participantes"). Vale para eventos manuais e recorrentes (override por data).
const PART_KINDS = [
  { id: "singer",   label: "Louvor",          mark: "♪" },
  { id: "preacher", label: "Palavra",         mark: "✝" },
  { id: "other",    label: "Outros",          mark: "•" },
];
// Ícones (linha fina, herdam a cor do texto): microfone = Palavra, nota musical = Louvor, três pontos = Outros
const PART_ICON_PATHS = {
  preacher: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v4"/><path d="M8 23h8"/>',
  singer:   '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  other:    '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
};
function partIconSvg(kindId, cls) {
  const k = partKind(kindId);
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${k.label}"><title>${k.label}</title>${PART_ICON_PATHS[kindId] || PART_ICON_PATHS.other}</svg>`;
}
function partKind(id) { return PART_KINDS.find(k => k.id === id) || PART_KINDS[2]; }
function getParts(e) {
  const arr = Array.isArray(e && e.participations) ? e.participations : [];
  return arr
    .filter(p => p && String(p.name || "").trim())
    .map(p => ({ kind: partKind(p.kind).id, name: String(p.name).trim() }));
}
// Texto curto para a célula do calendário: "♪ Banda X · • Fulano"
function partsShortText(e) {
  return getParts(e).map(p => `${partKind(p.kind).mark} ${p.name}`).join(" · ");
}
// Texto para o PDF semanal: "Cantor(a)/Banda: X; Outros: Y"
function partsPrintText(e) {
  return getParts(e).map(p => `${partKind(p.kind).label}: ${p.name}`).join("; ");
}
function partRowHtml(kind, name) {
  const kopts = PART_KINDS.map(k => `<option value="${k.id}" ${k.id === kind ? "selected" : ""}>${escapeHtml(k.label)}</option>`).join("");
  return `<div class="part-row">
    <select class="select part-kind" aria-label="Tipo de participação">${kopts}</select>
    <select class="select part-name" aria-label="Nome (do cadastro)">${buildPeopleOptions(name)}</select>
    <button type="button" class="btn btn-light btn-icon-add part-person-add" data-add-person-inline title="Cadastrar novo(a)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
    </button>
    <button type="button" class="btn btn-light btn-icon-add part-remove" data-add-person-inline title="Remover esta participação">✕</button>
  </div>`;
}
// Lê as linhas de participação que estão na tela (ignora as sem nome)
function readEventParts() {
  const list = document.getElementById("ev-parts-list");
  if (!list) return null;
  return [...list.querySelectorAll(".part-row")].map(r => ({
    kind: r.querySelector(".part-kind")?.value || "other",
    name: (r.querySelector(".part-name")?.value || "").trim(),
  })).filter(p => p.name);
}

// Mescla recorrentes (com overrides) + manuais para uma data
function getEventsForDate(dateStr) {
  const recurring = getRecurringEventsForDate(dateStr)
    .filter(t => !state.cancelledRecurring.has(t.slotId))
    .map(t => ({
      ...t,
      ...(state.recurringOverrides[t.slotId] || {}),
    }));
  const manual = state.manualEvents.filter(e => e.date === dateStr);
  return [...recurring, ...manual].sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}

// Normaliza string para busca: minúsculas + sem acentos
function normalizeSearch(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Aplica TODOS os filtros do toolbar a um array de eventos
// `dateStr` (opcional) é usado pelo filtro de dia da semana
function applyFilters(events, dateStr) {
  // 0) Dia da semana — se algum selecionado e o dia não estiver entre eles, vazio
  if (dateStr && state.selectedWeekdays.size > 0) {
    const dow = parseDate(dateStr).getDay();
    if (!state.selectedWeekdays.has(dow)) return [];
  }

  const txt = normalizeSearch(state.searchText.trim());
  const preacher = normalizeSearch(state.searchPreacher.trim());
  const local = normalizeSearch(state.searchLocation.trim());

  return events.filter(e => {
    // 1) Tipo de evento — se algum selecionado e o evento não é dele, fora
    if (state.selectedMinistries.size > 0 && !state.selectedMinistries.has(e.ministry)) return false;

    // 2) Busca de pregador (a)
    if (preacher && !normalizeSearch([e.preacher, ...getParts(e).map(p => p.name)].join(" | ")).includes(preacher)) return false;

    // 3) Busca de local
    if (local && !normalizeSearch(e.location).includes(local)) return false;

    // 4) Busca de texto livre (qualquer campo)
    if (txt) {
      const haystack = [
        e.title, e.preacher, e.professor, e.lesson,
        e.location, e.notes, e.time, ...getParts(e).map(p => p.name)
      ].map(normalizeSearch).join(" | ");
      if (!haystack.includes(txt)) return false;
    }

    return true;
  });
}

// Conta quantos filtros estão ativos (para badge)
function countActiveFilters() {
  let n = 0;
  if (state.selectedMinistries.size > 0) n++;
  if (state.selectedWeekdays.size > 0) n++;
  if (state.searchText.trim()) n++;
  if (state.searchPreacher.trim()) n++;
  if (state.searchLocation.trim()) n++;
  return n;
}

// True quando algum filtro de busca textual está ativo
function hasActiveTextSearch() {
  return !!(state.searchText.trim() || state.searchPreacher.trim() || state.searchLocation.trim());
}

// Computa todas as datas (a partir de AGENDA_START, até 2 anos à frente) que
// têm pelo menos 1 evento batendo com TODOS os filtros ativos no momento.
// É chamado quando os filtros mudam — não em cada render.
function recomputeSearchMatches() {
  if (!hasActiveTextSearch()) {
    state.searchMatches = [];
    state.searchPos = -1;
    return;
  }
  const matches = [];
  const start = parseDate(AGENDA_START);
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 2);
  const cursor = new Date(start);
  while (cursor <= end) {
    const dateStr = formatDate(cursor);
    const evs = applyFilters(getEventsForDate(dateStr), dateStr);
    if (evs.length > 0) matches.push(dateStr);
    cursor.setDate(cursor.getDate() + 1);
  }
  state.searchMatches = matches;
  // Mantém posição se ainda for válida, senão reseta
  if (state.searchPos >= matches.length) state.searchPos = -1;
}

// Navega o calendário para a data atualmente apontada e abre o day modal
function navigateToCurrentMatch() {
  if (state.searchPos < 0 || state.searchPos >= state.searchMatches.length) return;
  const dateStr = state.searchMatches[state.searchPos];
  const d = parseDate(dateStr);
  state.viewYear = d.getFullYear();
  state.viewMonth = d.getMonth();
  state.weekStart = formatDate(startOfWeek(d));
  state.selectedDay = dateStr;
  render();
}

// Verifica se um evento recorrente está "preenchido" (campos obrigatórios)
function isRecurringEmpty(ev) {
  if (!ev.isRecurring) return false;
  const fields = ev.editableFields || [];
  if (fields.length === 0) return false; // ex: santa ceia transmissão — sempre OK
  if (ministryNoPreacher(ev.ministry)) return false; // tipo que não pede pregador(a) — nunca "vazio"
  const considered = ministryNoLocation(ev.ministry) ? fields.filter(f => f !== "location") : fields;
  if (considered.length === 0) return false; // só pedia local, e o tipo não pede local
  return !considered.some(f => ev[f] && String(ev[f]).trim() !== "");
}

// ════════════════════════════════════════════════════════════════════════════
// DADOS-MESTRES — CRUD (Pessoas, Locais, Tipos de Eventos)
// ════════════════════════════════════════════════════════════════════════════

// Sanitiza nome para evitar duplicados case-insensitive + acento-insensitive
function masterKey(s) {
  return String(s || "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// ── Pessoas ──
// Nomes pré-fixados como "pinados" automaticamente (pastores da casa):
const AUTO_PIN_NAMES = CFG.autoPinNames || [];
function shouldAutoPin(name) {
  const k = masterKey(name);
  return AUTO_PIN_NAMES.some(n => masterKey(n) === k);
}
// Ordenação canônica:
//   1) pinados de AUTO_PIN_NAMES primeiro, na ordem que aparecem na constante
//   2) demais pinados (alfabético)
//   3) não-pinados (alfabético)
function sortPeople(arr) {
  arr.sort((a, b) => {
    if (!!a.isPinned !== !!b.isPinned) return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
    if (a.isPinned && b.isPinned) {
      const ia = AUTO_PIN_NAMES.findIndex(n => masterKey(n) === masterKey(a.name));
      const ib = AUTO_PIN_NAMES.findIndex(n => masterKey(n) === masterKey(b.name));
      if (ia >= 0 && ib >= 0) return ia - ib;       // ambos na lista → segue a ordem dela
      if (ia >= 0) return -1;                       // só "a" está → vem antes
      if (ib >= 0) return 1;                        // só "b" está → vem antes
      // nenhum dos dois (pinados manualmente): alfabético
    }
    return a.name.localeCompare(b.name, "pt-BR");
  });
  return arr;
}

function findPerson(name) {
  if (!name) return null;
  const k = masterKey(name);
  return state.people.find(p => masterKey(p.name) === k) || null;
}
// Resolve se um nome corresponde a um(a) convidado(a).
// Se a pessoa estiver cadastrada, usa o flag dela.
// Caso contrário, usa o flag legado salvo no evento (compatibilidade com dados antigos).
function lookupGuestStatus(name, legacyFlag) {
  const p = findPerson(name);
  if (p) return !!p.isGuest;
  return !!legacyFlag;
}
async function addPerson(name, isGuest) {
  if (!canEdit()) { showToast("Você não tem permissão para editar", "error"); return false; }
  const v = String(name || "").trim();
  if (!v) return false;
  const k = masterKey(v);
  if (state.people.some(p => masterKey(p.name) === k)) return false; // já existe
  try {
    await setDoc(doc(fbDb, "people", k), {
      name: v, isGuest: !!isGuest, isPinned: shouldAutoPin(v), _key: k
    });
    return true;
  } catch (err) { showToast("Erro ao adicionar: " + err.message, "error"); return false; }
}
async function setPersonGuest(name, isGuest) {
  if (!canEdit()) return false;
  const k = masterKey(name);
  try { await updateDoc(doc(fbDb, "people", k), { isGuest: !!isGuest }); return true; }
  catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function setPersonGab(name, v) {
  if (!canEdit()) return false;
  try { await updateDoc(doc(fbDb, "people", masterKey(name)), { gabPastor: !!v }); return true; }
  catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function setPersonVis(name, v) {
  if (!canEdit()) return false;
  try { await updateDoc(doc(fbDb, "people", masterKey(name)), { visPastor: !!v }); return true; }
  catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function setPersonPinned(name, isPinned) {
  if (!canEdit()) return false;
  const k = masterKey(name);
  try { await updateDoc(doc(fbDb, "people", k), { isPinned: !!isPinned }); return true; }
  catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
// Define (ou remove, passando null) a foto de uma pessoa.
async function setPersonPhoto(name, photoDataUrl) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return false; }
  const k = masterKey(name);
  try {
    await updateDoc(doc(fbDb, "people", k), { photo: photoDataUrl || null });
    return true;
  } catch (err) { showToast("Erro ao salvar foto: " + err.message, "error"); return false; }
}
async function removePerson(name) {
  if (!canEdit()) return;
  const k = masterKey(name);
  try { await deleteDoc(doc(fbDb, "people", k)); }
  catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function renamePerson(oldName, newName) {
  if (!canEdit()) return false;
  const nv = String(newName || "").trim();
  if (!nv) return false;
  const ok = masterKey(oldName);
  const nk = masterKey(nv);
  if (ok === nk) {
    // Mesma key, só atualiza o name (preserva acentos etc)
    try { await updateDoc(doc(fbDb, "people", ok), { name: nv }); return true; }
    catch (err) { showToast("Erro: " + err.message, "error"); return false; }
  }
  // Já existe alguém com o nome novo?
  if (state.people.some(p => masterKey(p.name) === nk)) return false;
  const oldPerson = state.people.find(p => masterKey(p.name) === ok);
  if (!oldPerson) return false;
  try {
    // Cria novo doc, deleta antigo
    await setDoc(doc(fbDb, "people", nk), {
      name: nv, isGuest: !!oldPerson.isGuest, gabPastor: !!oldPerson.gabPastor, visPastor: !!oldPerson.visPastor, isPinned: !!oldPerson.isPinned,
      photo: oldPerson.photo || null, _key: nk
    });
    await deleteDoc(doc(fbDb, "people", ok));
    // Propaga em eventos manuais e overrides
    const hasPart = (x) => getParts(x).some(p => masterKey(p.name) === ok);
    const renParts = (x) => (x.participations || []).map(p => (p && masterKey(p.name) === ok) ? { ...p, name: nv } : p);
    const evsToUpdate = state.manualEvents.filter(e =>
      masterKey(e.preacher) === ok || masterKey(e.professor) === ok || hasPart(e));
    for (const e of evsToUpdate) {
      const upd = {};
      if (masterKey(e.preacher) === ok) upd.preacher = nv;
      if (masterKey(e.professor) === ok) upd.professor = nv;
      if (hasPart(e)) upd.participations = renParts(e);
      await updateDoc(doc(fbDb, "events", e.id), upd);
    }
    for (const slotId of Object.keys(state.recurringOverrides)) {
      const o = state.recurringOverrides[slotId];
      if (masterKey(o.preacher) === ok || masterKey(o.professor) === ok || hasPart(o)) {
        const upd = {};
        if (masterKey(o.preacher) === ok) upd.preacher = nv;
        if (masterKey(o.professor) === ok) upd.professor = nv;
        if (hasPart(o)) upd.participations = renParts(o);
        await updateDoc(doc(fbDb, "overrides", slotId), upd);
      }
    }
    return true;
  } catch (err) {
    showToast("Erro ao renomear: " + err.message, "error");
    return false;
  }
}

// ── Locais ──
async function addLocation(name) {
  if (!canEdit()) { showToast("Você não tem permissão", "error"); return false; }
  const v = String(name || "").trim();
  if (!v) return false;
  const k = masterKey(v);
  if (state.locations.some(l => masterKey(l) === k)) return false;
  try { await setDoc(doc(fbDb, "locations", k), { name: v, _key: k }); return true; }
  catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function removeLocation(name) {
  if (!canEdit()) return;
  const k = masterKey(name);
  try { await deleteDoc(doc(fbDb, "locations", k)); }
  catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function renameLocation(oldName, newName) {
  if (!canEdit()) return false;
  const nv = String(newName || "").trim();
  if (!nv) return false;
  const ok = masterKey(oldName);
  const nk = masterKey(nv);
  if (ok === nk) {
    try { await updateDoc(doc(fbDb, "locations", ok), { name: nv }); return true; }
    catch (err) { showToast("Erro: " + err.message, "error"); return false; }
  }
  if (state.locations.some(l => masterKey(l) === nk)) return false;
  try {
    await setDoc(doc(fbDb, "locations", nk), { name: nv, _key: nk });
    await deleteDoc(doc(fbDb, "locations", ok));
    // Propaga em eventos
    const evsToUpdate = state.manualEvents.filter(e => masterKey(e.location) === ok);
    for (const e of evsToUpdate) await updateDoc(doc(fbDb, "events", e.id), { location: nv });
    for (const slotId of Object.keys(state.recurringOverrides)) {
      const o = state.recurringOverrides[slotId];
      if (masterKey(o.location) === ok) await updateDoc(doc(fbDb, "overrides", slotId), { location: nv });
    }
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

// ── Tipos de eventos (ministries) — só admin pode editar label ──

// Retorna { label, color, text } de um tipo de evento, considerando:
//   1) Customs (admin cadastrou via UI)
//   2) MINISTRIES fixos (renomeados via ministryLabels)
//   3) Fallback DIVERSOS
// ════════════════════════════════════════════════════════════════════════════
// PALETA DE CORES — picker em grid estilo Office, com fallback para color picker nativo
// ════════════════════════════════════════════════════════════════════════════
// 5 linhas x 10 colunas. Primeira linha: cores do tema da igreja + neutros principais.
// Demais linhas: cores comuns organizadas por matiz (laranjas, verdes, azuis, etc).
const COLOR_PALETTE = [
  // Linha 1 — Tema da igreja + neutros
  "#0B3A5B", "#11507F", "#C9A14A", "#E5C97D", "#F1E4BD", "#FAF6EC", "#FFFFFF", "#D9D9D9", "#7A7A7A", "#000000",
  // Linha 2 — Vermelhos / rosas
  "#8B1A1A", "#C62828", "#E53935", "#F06292", "#E91E63", "#AD1457", "#B71C1C", "#FF5252", "#FFCDD2", "#FFEBEE",
  // Linha 3 — Laranjas / amarelos
  "#BF360C", "#E64A19", "#FF7043", "#FF9933", "#FFB300", "#FFD600", "#FFF59D", "#FFE0B2", "#FFCCBC", "#FFAB91",
  // Linha 4 — Verdes
  "#0D3F12", "#1B5E20", "#2E7D32", "#43A047", "#66BB6A", "#9CCC65", "#C5E1A5", "#A5D6A7", "#E8F5E9", "#004D40",
  // Linha 5 — Azuis / roxos
  "#03132C", "#062948", "#1B6FA3", "#1565C0", "#42A5F5", "#90CAF9", "#BBDEFB", "#7E57C2", "#9C27B0", "#4A148C",
];

// Gera o HTML de um picker de cor estilo Office. Cada picker é único — `id` evita conflitos.
// O valor final fica num input hidden `[data-color-input="<id>"]`.
function colorPalettePicker(id, currentColor, label) {
  const value = currentColor || "#000000";
  const swatches = COLOR_PALETTE.map(c => {
    const sel = c.toLowerCase() === value.toLowerCase() ? "selected" : "";
    return `<button type="button" class="${sel}" data-cp-swatch="${id}" data-color="${c}" style="background: ${c}" title="${c}"></button>`;
  }).join("");
  return `
    <div class="color-palette" data-cp-id="${id}">
      <button type="button" class="color-palette-trigger" data-cp-trigger="${id}">
        ${label ? `<span style="margin-right: 4px;">${label}</span>` : ""}
        <span class="swatch-preview" data-cp-preview="${id}" style="background: ${value};"></span>
        <span class="caret"></span>
      </button>
      <div class="color-palette-popover" data-cp-popover="${id}">
        <div class="color-palette-label">Cores do tema</div>
        <div class="color-palette-grid">${swatches}</div>
        <div class="color-palette-custom">
          <input type="color" data-cp-custom="${id}" value="${value}" title="Escolher outra cor">
          <span>Personalizada</span>
        </div>
      </div>
      <input type="hidden" data-color-input="${id}" value="${value}">
    </div>
  `;
}

// Wires up clicks for ALL color palettes in the modal. Idempotent.
function bindColorPalettes(container) {
  if (!container) container = document;
  // Fecha qualquer popover ao clicar fora
  if (!document._cpGlobalClick) {
    document.addEventListener("click", (ev) => {
      document.querySelectorAll(".color-palette.open").forEach(el => {
        if (!el.contains(ev.target)) el.classList.remove("open");
      });
    });
    document._cpGlobalClick = true;
  }
  container.querySelectorAll("[data-cp-trigger]").forEach(btn => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const id = btn.dataset.cpTrigger;
      const root = container.querySelector(`[data-cp-id="${id}"]`);
      if (!root) return;
      // Fecha outros, abre/fecha esse
      document.querySelectorAll(".color-palette.open").forEach(el => {
        if (el !== root) el.classList.remove("open");
      });
      root.classList.toggle("open");
    });
  });
  container.querySelectorAll("[data-cp-swatch]").forEach(sw => {
    sw.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const id = sw.dataset.cpSwatch;
      const color = sw.dataset.color;
      _cpApplyColor(container, id, color);
    });
  });
  container.querySelectorAll("[data-cp-custom]").forEach(inp => {
    inp.addEventListener("input", (ev) => {
      const id = inp.dataset.cpCustom;
      _cpApplyColor(container, id, ev.target.value);
    });
  });
}
function _cpApplyColor(container, id, color) {
  const root = container.querySelector(`[data-cp-id="${id}"]`);
  if (!root) return;
  const hidden = root.querySelector(`[data-color-input="${id}"]`);
  const preview = root.querySelector(`[data-cp-preview="${id}"]`);
  const customInp = root.querySelector(`[data-cp-custom="${id}"]`);
  if (hidden) hidden.value = color;
  if (preview) preview.style.background = color;
  if (customInp) customInp.value = color;
  // Marca o swatch correspondente como "selected"
  root.querySelectorAll("[data-cp-swatch]").forEach(s => {
    s.classList.toggle("selected", s.dataset.color.toLowerCase() === color.toLowerCase());
  });
}

function getColorPaletteValue(container, id) {
  return container.querySelector(`[data-color-input="${id}"]`)?.value || "";
}


// ── Tipos de eventos (ministries) — só admin pode editar label ──

// Retorna { label, color, text } de um tipo de evento
function getMinistryInfo(key) {
  if (!key) return { label: MINISTRIES.DIVERSOS.label, color: MINISTRIES.DIVERSOS.color, text: MINISTRIES.DIVERSOS.text };
  const custom = state.customMinistries && state.customMinistries[key];
  if (custom) {
    return { label: custom.label, color: custom.color, text: custom.text };
  }
  const fixed = MINISTRIES[key];
  if (fixed) {
    return {
      label: state.ministryLabels[key] || fixed.label,
      color: fixed.color,
      text: fixed.text,
    };
  }
  // Tipo inexistente — fallback DIVERSOS preservando a chave como label
  return { label: key, color: MINISTRIES.DIVERSOS.color, text: MINISTRIES.DIVERSOS.text };
}

// Retorna a coleção COMBINADA (MINISTRIES fixos + customMinistries) como objeto
// { key: { label, color, text, isFixed } }. Útil para popular selects, filtros, legenda.
function getAllMinistries() {
  const out = {};
  for (const [k, m] of Object.entries(MINISTRIES)) {
    out[k] = {
      label: state.ministryLabels[k] || m.label,
      color: m.color,
      text: m.text,
      isFixed: true,
    };
  }
  for (const [k, c] of Object.entries(state.customMinistries || {})) {
    out[k] = {
      label: c.label,
      color: c.color,
      text: c.text,
      isFixed: false,
    };
  }
  return out;
}

function getMinistryLabel(key) {
  return getMinistryInfo(key).label;
}
async function setMinistryLabel(key, label) {
  if (!isAdminUser()) { showToast("Só admin pode editar tipos", "error"); return false; }
  const v = String(label || "").trim();
  if (!v || !MINISTRIES[key]) return false;
  try {
    if (v === MINISTRIES[key].label) {
      await deleteDoc(doc(fbDb, "ministryLabels", key));
    } else {
      await setDoc(doc(fbDb, "ministryLabels", key), { label: v });
    }
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function resetMinistryLabel(key) {
  if (!isAdminUser()) return;
  try { await deleteDoc(doc(fbDb, "ministryLabels", key)); }
  catch (err) { showToast("Erro: " + err.message, "error"); }
}

// ── Tipos de eventos CUSTOMIZADOS (criados pelo admin) ──
function generateCustomMinistryKey(label) {
  const slug = String(label || "")
    .trim().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  if (!slug) return "";
  let key = "CUSTOM_" + slug;
  let n = 2;
  while (MINISTRIES[key] || (state.customMinistries && state.customMinistries[key])) {
    key = "CUSTOM_" + slug + "_" + n;
    n++;
  }
  return key;
}

async function addCustomMinistry({ label, color, text }) {
  if (!isAdminUser()) { showToast("Só admin pode criar tipos", "error"); return false; }
  const lbl = String(label || "").trim();
  if (!lbl) { showToast("Digite um nome para o tipo", "error"); return false; }
  const all = getAllMinistries();
  const lblKey = lbl.toLowerCase();
  for (const m of Object.values(all)) {
    if (String(m.label).toLowerCase() === lblKey) {
      showToast("Já existe um tipo com esse nome", "error");
      return false;
    }
  }
  const key = generateCustomMinistryKey(lbl);
  if (!key) { showToast("Nome inválido", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "customMinistries", key), {
      label: lbl,
      color: color || "#888888",
      text:  text  || "#FFFFFF",
      createdAt: serverTimestamp(),
      createdBy: state.auth.user?.email || "",
    });
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

async function updateCustomMinistry(key, { label, color, text }) {
  if (!isAdminUser()) { showToast("Só admin pode editar tipos", "error"); return false; }
  if (!state.customMinistries[key]) { showToast("Tipo não encontrado", "error"); return false; }
  const lbl = String(label || "").trim();
  if (!lbl) { showToast("Nome obrigatório", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "customMinistries", key), {
      label: lbl,
      color: color || state.customMinistries[key].color,
      text:  text  || state.customMinistries[key].text,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.email || "",
    }, { merge: true });
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

async function deleteCustomMinistry(key) {
  if (!isAdminUser()) { showToast("Só admin pode excluir tipos", "error"); return; }
  if (!state.customMinistries[key]) return;
  const using = state.manualEvents.filter(ev => ev.ministry === key).length;
  if (using > 0) {
    if (!confirm(`${using} evento(s) usam este tipo. Eles ficarão sem categoria visual (cor padrão).\n\nExcluir mesmo assim?`)) return;
  }
  try { await deleteDoc(doc(fbDb, "customMinistries", key)); }
  catch (err) { showToast("Erro: " + err.message, "error"); }
}

// ── Períodos Especiais (Semana de Jejum, Conferência, etc.) ──

async function addSpecialPeriod({ name, startDate, endDate, bgColor, textColor }) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return false; }
  const n = String(name || "").trim();
  if (!n) { showToast("Digite um nome para o período", "error"); return false; }
  if (!startDate || !endDate) { showToast("Preencha as datas de início e fim", "error"); return false; }
  if (endDate < startDate) { showToast("Data final precisa ser ≥ inicial", "error"); return false; }
  try {
    await addDoc(collection(fbDb, "specialPeriods"), {
      name: n,
      startDate,
      endDate,
      bgColor: bgColor || "#C9A14A",
      textColor: textColor || "#0B3A5B",
      createdAt: serverTimestamp(),
      createdBy: state.auth.user?.email || "",
    });
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

async function updateSpecialPeriod(id, fields) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return false; }
  try {
    await setDoc(doc(fbDb, "specialPeriods", id), {
      ...fields,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.email || "",
    }, { merge: true });
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

async function deleteSpecialPeriod(id) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try { await deleteDoc(doc(fbDb, "specialPeriods", id)); }
  catch (err) { showToast("Erro: " + err.message, "error"); }
}

// Retorna os períodos especiais ativos numa data (YYYY-MM-DD). Pode haver mais de um.
function getSpecialPeriodsForDate(dateStr) {
  if (!dateStr) return [];
  return state.specialPeriods.filter(p =>
    p.startDate && p.endDate &&
    p.startDate <= dateStr && dateStr <= p.endDate
  );
}



// Atenção: é local POR NAVEGADOR/DISPOSITIVO. Para sincronizar entre pessoas
// da equipe, será necessário migrar para o Firebase (etapa de publicação).
// ════════════════════════════════════════════════════════════════════════════
const STORAGE_KEY = "advec_agenda_preview_v1";

// Persistência local foi substituída pelo Firestore (listeners realtime).
// Mantidas como no-op para não quebrar referências legadas.
function persistState() { /* no-op: Firestore */ }
function loadPersistedState() { /* no-op: Firestore */ return false; }

// ════════════════════════════════════════════════════════════════════════════
// CRUD — agora persistido no Firestore
// ════════════════════════════════════════════════════════════════════════════
async function addManualEvent(data) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await addDoc(collection(fbDb, "events"), {
      ...data,
      isManual: true,
      createdAt: serverTimestamp(),
      createdBy: state.auth.user?.uid || null,
    });
    showToast("Evento adicionado", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function updateManualEvent(id, data) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await updateDoc(doc(fbDb, "events", id), {
      ...data,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    });
    showToast("Evento atualizado", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function deleteManualEvent(id) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await deleteDoc(doc(fbDb, "events", id));
    showToast("Evento removido", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function updateRecurringOverride(slotId, data) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await setDoc(doc(fbDb, "overrides", slotId), {
      ...(state.recurringOverrides[slotId] || {}),
      ...data,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true });
    showToast("Evento atualizado", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}

// 🔑 ADMIN: replica descrição (title) e horário (time) de um evento recorrente
// para ESTA e TODAS as próximas ocorrências do mesmo template, a partir de hoje.
// Varre o calendário dia a dia e, para cada data que gera aquele templateId, grava
// um override com {title, time} e, se pedido, {preacher}. Lição, observações etc. NÃO são tocadas.
async function applyRecurringToFuture(editing, fields) {
  if (!isAdminUser()) { showToast("Só admin pode replicar", "error"); return; }
  const templateId = editing.templateId;
  if (!templateId) { showToast("Evento sem template identificável", "error"); return; }

  // Monta o patch só com os campos preenchidos
  const patch = {};
  if (fields.title !== undefined && fields.title !== "") patch.title = fields.title;
  if (fields.time) patch.time = fields.time;
  if (fields.preacher) patch.preacher = fields.preacher;
  if (Object.keys(patch).length === 0) return;

  // Janela: de hoje (ou da data do evento, o que vier primeiro) até o fim do ano seguinte.
  const today = new Date(); today.setHours(0,0,0,0);
  const start = parseDate(editing.date) < today ? today : parseDate(editing.date);
  const end = new Date(start.getFullYear() + 1, 11, 31); // até 31/dez do ano seguinte

  const targets = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const ds = formatDate(cursor);
    // Quais templates esta data gera?
    const gen = getRecurringEventsForDate(ds);
    if (gen.some(g => g.templateId === templateId)) {
      targets.push(`${templateId}_${ds}`);
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  if (targets.length === 0) { showToast("Nenhuma ocorrência futura encontrada", "error"); return; }

  try {
    showToast(`Replicando para ${targets.length} ocorrências…`, "success");
    await Promise.all(targets.map(sid =>
      setDoc(doc(fbDb, "overrides", sid), {
        ...patch,   // merge:true já preserva o resto; não reenviar valores antigos (evita sobrescrever o que for salvo junto)
        updatedAt: serverTimestamp(),
        updatedBy: state.auth.user?.uid || null,
      }, { merge: true })
    ));
    showToast(`Aplicado em ${targets.length} ocorrências${patch.preacher ? ` (pregador(a): ${patch.preacher})` : ""}`, "success");
  } catch (err) {
    showToast("Erro ao replicar: " + err.message, "error");
  }
}
// 🔑 ADMIN: ao mudar um culto de dia, copia o que já estava escalado (pregador,
// lição, local, observações, flyer…) das ocorrências futuras do dia ANTIGO para
// as datas do dia NOVO, dentro da mesma semana.
// É aditivo: nada é apagado no dia antigo e nada é sobrescrito no dia novo —
// se a data nova já tiver informação salva, ela é preservada.
async function transferRecurringSchedule(templateId, oldDow, newDow, fromStr) {
  if (!isAdminUser()) return 0;
  const COPY_FIELDS = ["title", "time", "preacher", "professor", "lesson",
                       "location", "notes", "flyer", "featuredInWeekly", "showInWeeklyProgram", "participations"];
  const meta = MOVABLE_RECURRING.find(x => x.templateId === templateId);
  const start = parseDate(fromStr);
  const end = new Date(start.getFullYear() + 1, 11, 31);   // até 31/dez do ano seguinte
  const ops = [];

  const enfileira = (oldDate, newDate) => {
    const src = state.recurringOverrides[`${templateId}_${oldDate}`];
    if (!src || oldDate < fromStr || newDate < fromStr) return;
    if (state.recurringOverrides[`${templateId}_${newDate}`]) return;   // não sobrescreve
    const patch = {};
    COPY_FIELDS.forEach(k => { if (src[k] !== undefined) patch[k] = src[k]; });
    if (Object.keys(patch).length === 0) return;
    ops.push(setDoc(doc(fbDb, "overrides", `${templateId}_${newDate}`), {
      ...patch,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    }, { merge: true }));
  };

  // Cultos mensais (3ª do mês): compara mês a mês, porque a 3ª ocorrência do dia
  // antigo e a do dia novo podem cair em semanas diferentes.
  if (meta && meta.monthly) {
    const mCursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (mCursor <= end) {
      const o = thirdWeekdayOfMonth(mCursor.getFullYear(), mCursor.getMonth(), oldDow);
      const n = thirdWeekdayOfMonth(mCursor.getFullYear(), mCursor.getMonth(), newDow);
      if (o && n) enfileira(formatDate(o), formatDate(n));
      mCursor.setMonth(mCursor.getMonth() + 1);
    }
    if (ops.length === 0) return 0;
    try { await Promise.all(ops); return ops.length; }
    catch (err) { showToast("Erro ao copiar escalas: " + err.message, "error"); return 0; }
  }

  const cursor = startOfWeek(start);
  while (cursor <= end) {
    // Semanais: mesma semana, do dia antigo para o dia novo
    enfileira(formatDate(dateOfDowInWeek(cursor, oldDow)),
              formatDate(dateOfDowInWeek(cursor, newDow)));
    cursor.setDate(cursor.getDate() + 7);
  }
  if (ops.length === 0) return 0;
  try {
    await Promise.all(ops);
    return ops.length;
  } catch (err) {
    showToast("Erro ao copiar escalas: " + err.message, "error");
    return 0;
  }
}

async function cancelRecurring(slotId) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await setDoc(doc(fbDb, "cancelled", slotId), {
      cancelledAt: serverTimestamp(),
      cancelledBy: state.auth.user?.uid || null,
    });
    showToast("Evento cancelado neste dia", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function uncancelRecurring(slotId) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await deleteDoc(doc(fbDb, "cancelled", slotId));
    await deleteDoc(doc(fbDb, "overrides", slotId));
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}

// ════════════════════════════════════════════════════════════════════════════
// USERS — gestão do painel admin
// ════════════════════════════════════════════════════════════════════════════
async function loadUsersList() {
  if (!isAdminUser()) return;
  try {
    const snap = await getDocs(collection(fbDb, "users"));
    state.users = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
  } catch (err) {
    showToast("Erro ao carregar usuários: " + err.message, "error");
  }
}
async function setUserRole(uid, role) {
  if (!isAdminUser()) return;
  try {
    await updateDoc(doc(fbDb, "users", uid), { role, approved: role !== "pending" });
    await loadUsersList();
    render();
    showToast("Permissão alterada", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function setUserGabinetes(uid, level) {
  if (!isAdminUser()) return;
  if (!["none", "view", "edit"].includes(level)) return;
  try {
    await updateDoc(doc(fbDb, "users", uid), { gabinetes: level });
    await loadUsersList();
    render();
    showToast("Acesso a gabinetes e visitas atualizado (vale no próximo acesso do usuário)", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function setUserApproval(uid, approved) {
  if (!isAdminUser()) return;
  try {
    await updateDoc(doc(fbDb, "users", uid), { approved: !!approved });
    await loadUsersList();
    render();
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}
async function deleteUserDoc(uid) {
  if (!isAdminUser()) return;
  if (uid === state.auth.user?.uid) {
    showToast("Você não pode excluir a si mesmo", "error");
    return;
  }
  try {
    await deleteDoc(doc(fbDb, "users", uid));
    await loadUsersList();
    render();
    showToast("Usuário removido. Ele(a) perderá o acesso.", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}

// ════════════════════════════════════════════════════════════════════════════
// MONTHLY NOTICES — Avisos do Vice Dirigente (Leitura, Oração, Versículo)
// ════════════════════════════════════════════════════════════════════════════
function monthKey(year, month0) {
  // YYYY-MM (month0 = 0..11)
  return `${year}-${String(month0 + 1).padStart(2, "0")}`;
}

function getMonthlyNotice(year, month0) {
  return state.monthlyNotices[monthKey(year, month0)] || null;
}

async function saveMonthlyNotice(year, month0, data) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return; }
  try {
    await setDoc(doc(fbDb, "monthlyNotices", monthKey(year, month0)), {
      ...data,
      updatedAt: serverTimestamp(),
      updatedBy: state.auth.user?.uid || null,
    });
    showToast("Avisos do mês salvos", "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}

// ─── Aviso do dia: "Não haverá Culto/Evento" (+ motivo) e "Outros" (avisos diversos) ───
// Guardado em monthlyNotices/dia-YYYY-MM-DD = { noService, reason, others: [texto, ...] }
const NOSERVICE_TEXT = "Não haverá Culto/Evento";
function getDayNotice(dateStr) {
  const n = state.dayNotices && state.dayNotices[dateStr];
  return n && n.noService ? n : null;
}
function getDayOthers(dateStr) {
  const n = state.dayNotices && state.dayNotices[dateStr];
  return n && Array.isArray(n.others) ? n.others.filter(t => String(t || "").trim()) : [];
}
function noServiceHtml(dateStr, cls = "") {
  const n = getDayNotice(dateStr);
  if (!n) return "";
  const reason = (n.reason || "").trim();
  return `<div class="noservice ${cls}" title="${escapeHtml(NOSERVICE_TEXT + (reason ? " — " + reason : ""))}">
    <div class="noservice-title">${escapeHtml(NOSERVICE_TEXT)}</div>
    ${reason ? `<div class="noservice-reason">${escapeHtml(reason)}</div>` : ""}
  </div>`;
}
function dayOthersHtml(dateStr, cls = "") {
  const list = getDayOthers(dateStr);
  if (!list.length) return "";
  return `<div class="dayother-wrap ${cls}">${list.map(t => `<div class="dayother" title="${escapeHtml(t)}">${escapeHtml(t)}</div>`).join("")}</div>`;
}
// Grava o doc do dia combinando o que já existe; sem nada ativo, remove o doc.
async function writeDayNotice(dateStr, patch, okMsg) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return false; }
  const cur = (state.dayNotices && state.dayNotices[dateStr]) || {};
  const next = {
    noService: !!cur.noService, reason: cur.reason || "",
    others: Array.isArray(cur.others) ? cur.others.slice() : [],
    ...patch,
  };
  try {
    if (!next.noService && next.others.length === 0) {
      await deleteDoc(doc(fbDb, "monthlyNotices", "dia-" + dateStr));
    } else {
      await setDoc(doc(fbDb, "monthlyNotices", "dia-" + dateStr), {
        noService: next.noService, reason: next.noService ? (next.reason || "").trim() : "",
        others: next.others, date: dateStr,
        updatedAt: serverTimestamp(), updatedBy: state.auth.user?.uid || null,
      });
    }
    if (okMsg) showToast(okMsg, "success");
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
// Cancela todos os eventos do dia: fixos viram "cancelados" (podem ser restaurados); avulsos são excluídos.
async function cancelAllEventsOfDay(dateStr) {
  if (!canEdit()) { showToast("Sem permissão", "error"); return 0; }
  const evs = getEventsForDate(dateStr);
  try {
    await Promise.all(evs.map(e => e.isRecurring
      ? setDoc(doc(fbDb, "cancelled", e.slotId), { cancelledAt: serverTimestamp(), cancelledBy: state.auth.user?.uid || null })
      : deleteDoc(doc(fbDb, "events", e.id))));
    showToast(`${evs.length} ${evs.length === 1 ? "evento cancelado" : "eventos cancelados"}`, "success");
    return evs.length;
  } catch (err) { showToast("Erro: " + err.message, "error"); return 0; }
}
const NSV_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-sm"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;
function dayNoticeEditorHtml(dateStr) {
  if (!canEdit()) return "";
  const ui = state.dayNoticeUI;
  const n = getDayNotice(dateStr);
  const others = getDayOthers(dateStr);
  if (!ui) {
    return `<div class="noservice-editor"><button type="button" class="btn btn-secondary nsv-open" id="nsv-open">${NSV_ICON} Aviso do dia</button></div>`;
  }
  const head = `<div class="noservice-editor-title">Aviso do dia</div>`;
  if (ui === "menu") {
    return `<div class="noservice-editor">${head}
      <div class="noservice-editor-actions">
        <button type="button" class="btn btn-secondary nsv-none" id="nsv-choose-none">${NOSERVICE_TEXT}</button>
        <button type="button" class="btn btn-secondary" id="nsv-choose-other">Outros</button>
        <button type="button" class="btn btn-secondary" id="nsv-back">Fechar</button>
      </div></div>`;
  }
  if (ui === "none") {
    return `<div class="noservice-editor">${head}
      <div class="nsv-sub">${NOSERVICE_TEXT}</div>
      <input type="text" id="nsv-reason" class="input" maxlength="120" placeholder="Motivo (opcional) — ex.: Feriado, Viagem pastoral" value="${escapeHtml(n ? (n.reason || "") : "")}">
      <div class="noservice-editor-actions">
        <button type="button" class="btn btn-secondary nsv-none" id="nsv-save-none">${n ? "Salvar motivo" : "Salvar aviso"}</button>
        ${n ? `<button type="button" class="btn btn-secondary" id="nsv-remove-none">Remover aviso</button>` : ""}
        <button type="button" class="btn btn-secondary" id="nsv-menu">Voltar</button>
      </div></div>`;
  }
  if (ui === "other") {
    return `<div class="noservice-editor">${head}
      <div class="nsv-sub">Outros avisos do dia</div>
      ${others.length ? `<div class="nsv-others">${others.map((t, i) => `<div class="nsv-other-row"><span>${escapeHtml(t)}</span><button type="button" class="nsv-other-rm" data-nsv-rm="${i}" title="Remover">✕</button></div>`).join("")}</div>` : ""}
      <input type="text" id="nsv-other-text" class="input" maxlength="160" placeholder="Digite o aviso — ex.: Culto transferido para sábado 19h">
      <div class="noservice-editor-actions">
        <button type="button" class="btn btn-secondary nsv-add" id="nsv-add-other">Adicionar aviso</button>
        <button type="button" class="btn btn-secondary" id="nsv-menu">Voltar</button>
      </div></div>`;
  }
  if (ui === "askcancel") {
    const evs = getEventsForDate(dateStr);
    const hasManual = evs.some(e => !e.isRecurring);
    return `<div class="noservice-editor">${head}
      <div class="nsv-sub">Cancelar os eventos deste dia?</div>
      <div class="nsv-ask">Há ${evs.length} ${evs.length === 1 ? "evento agendado" : "eventos agendados"} neste dia:
        <ul>${evs.map(e => `<li>${e.time ? escapeHtml(formatTime(e.time)) + " — " : ""}${escapeHtml(e.title)}</li>`).join("")}</ul>
        <small>Os cultos fixos podem ser restaurados depois${hasManual ? "; os eventos avulsos serão excluídos" : ""}.</small>
      </div>
      <div class="noservice-editor-actions">
        <button type="button" class="btn btn-secondary nsv-none" id="nsv-cancel-yes">Sim, cancelar eventos</button>
        <button type="button" class="btn btn-secondary" id="nsv-cancel-no">Não, manter</button>
      </div></div>`;
  }
  return "";
}
function bindDayNoticeHandlers(root) {
  const d = state.selectedDay;
  const go = (ui) => { state.dayNoticeUI = ui; renderDayModal(); };
  root.querySelector("#nsv-open")?.addEventListener("click", () => go("menu"));
  root.querySelector("#nsv-back")?.addEventListener("click", () => go(null));
  root.querySelectorAll("#nsv-menu").forEach(el => el.addEventListener("click", () => go("menu")));
  root.querySelector("#nsv-choose-none")?.addEventListener("click", () => go("none"));
  root.querySelector("#nsv-choose-other")?.addEventListener("click", () => go("other"));
  root.querySelector("#nsv-save-none")?.addEventListener("click", async () => {
    const reason = root.querySelector("#nsv-reason")?.value || "";
    const had = !!getDayNotice(d);
    const ok = await writeDayNotice(d, { noService: true, reason }, "Aviso do dia salvo");
    if (!ok) return;
    // Pergunta se cancela os eventos agendados (somente quando o aviso é novo e há eventos)
    if (!had && getEventsForDate(d).length > 0) go("askcancel"); else go(null);
  });
  root.querySelector("#nsv-remove-none")?.addEventListener("click", async () => {
    if (await writeDayNotice(d, { noService: false, reason: "" }, "Aviso removido")) go(null);
  });
  const addOther = async () => {
    const inp = root.querySelector("#nsv-other-text");
    const t = (inp?.value || "").trim();
    if (!t) { inp?.focus(); return; }
    await writeDayNotice(d, { others: [...getDayOthers(d), t] }, "Aviso adicionado");
    state.dayNoticeUI = "other"; renderDayModal();
    setTimeout(() => $("#nsv-other-text")?.focus(), 30);
  };
  root.querySelector("#nsv-add-other")?.addEventListener("click", addOther);
  root.querySelector("#nsv-other-text")?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addOther(); } });
  root.querySelectorAll("[data-nsv-rm]").forEach(el => el.addEventListener("click", async () => {
    const list = getDayOthers(d); list.splice(Number(el.dataset.nsvRm), 1);
    await writeDayNotice(d, { others: list }, "Aviso removido");
    state.dayNoticeUI = "other"; renderDayModal();
  }));
  root.querySelector("#nsv-cancel-yes")?.addEventListener("click", async () => { await cancelAllEventsOfDay(d); go(null); });
  root.querySelector("#nsv-cancel-no")?.addEventListener("click", () => go(null));
}

// ════════════════════════════════════════════════════════════════════════════
// UI HELPERS
// ════════════════════════════════════════════════════════════════════════════
function showToast(msg, type = "success") {
  const c = $("#toast-container");
  c.innerHTML = `<div class="toast ${type}">${escapeHtml(msg)}</div>`;
  setTimeout(() => { c.innerHTML = ""; }, 2500);
}

function isMonthInactive(year, month) {
  // Antes de dezembro/2026
  if (year < 2026) return true;
  if (year === 2026 && month < 11) return true;
  return false;
}

// ════════════════════════════════════════════════════════════════════════════
// RENDER
// ════════════════════════════════════════════════════════════════════════════
function renderLocationsDatalist() {
  const dl = document.getElementById("locations-list");
  if (!dl) return;
  dl.innerHTML = state.locations
    .map(loc => `<option value="${escapeHtml(loc)}">`)
    .join("");
}
function renderPeopleDatalist() {
  const dl = document.getElementById("people-list");
  if (!dl) return;
  dl.innerHTML = state.people
    .map(p => `<option value="${escapeHtml(p.name)}">`)
    .join("");
}

// ════════════════════════════════════════════════════════════════════════════
// RENDER — Telas de autenticação
// ════════════════════════════════════════════════════════════════════════════
function renderAuthScreens() {
  const v = state.auth.view;
  // Toggle das 3 telas
  $("#auth-loading")?.classList.toggle("hidden", v !== "loading");
  $("#auth-login")?.classList.toggle("hidden", v !== "login");
  $("#auth-pending")?.classList.toggle("hidden", v !== "pending" && v !== "denied");

  if (v === "login") {
    // Mostra erro se houver
    const errEl = $("#auth-error");
    if (state.auth.loginError) {
      errEl?.classList.remove("hidden");
      if (errEl) errEl.textContent = state.auth.loginError;
    } else {
      errEl?.classList.add("hidden");
    }
    // Botões podem estar carregando
    document.querySelectorAll(".auth-btn").forEach(b => {
      b.disabled = !!state.auth.busy;
    });
  }
  if (v === "pending" || v === "denied") {
    const email = state.auth.user?.email || "";
    const emailEl = $("#auth-pending-email");
    if (emailEl) emailEl.textContent = email ? `Logado como: ${email}` : "Sua conta foi criada.";
  }
}

// Render do badge do usuário no topbar (canto direito)
function renderUserBadge() {
  const container = $("#user-badge-container");
  if (!container) return;
  const u = state.auth.user;
  const ud = state.auth.userDoc;
  if (!u || !ud) {
    container.innerHTML = "";
    return;
  }
  const name = ud.displayName || u.email || "Usuário";
  const initials = name.split(" ").map(s => s[0]).filter(Boolean).slice(0,2).join("").toUpperCase();
  const role = ROLE_LABELS[ud.role] || ud.role;

  container.innerHTML = `
    <div id="user-badge" class="user-badge">
      <div class="user-avatar">${escapeHtml(initials || "U")}</div>
      <div class="user-info">
        <div class="user-name">${escapeHtml(name)}</div>
        <div class="user-role">${escapeHtml(role)}</div>
      </div>
      <svg class="user-badge-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;color:var(--gold-light);opacity:.7;"><polyline points="6 9 12 15 18 9"/></svg>
      <div id="user-menu" class="user-menu hidden">
        <button class="user-menu-item danger" id="user-menu-logout">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
          Logoff
        </button>
      </div>
    </div>
  `;

  // Bindings do badge
  $("#user-badge")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    $("#user-menu")?.classList.toggle("hidden");
  });
  $("#user-menu-logout")?.addEventListener("click", () => {
    if (confirm("Sair da agenda?")) doLogout();
  });
}

// Esconde controles de edição quando o usuário é viewer/pending
function applyRolePermissions() {
  const editable = canEdit();
  const isAdmin = isAdminUser();
  // Botão "Novo evento" no topbar
  $("#add-btn")?.classList.toggle("hidden", !editable);
  // Engrenagem — só editor/admin (viewer não tem nada pra configurar)
  $("#settings-btn")?.classList.toggle("hidden", !editable);
}

function render() {
  if (state.auth.view !== "app") {
    renderAuthScreens();
    return;
  }

  // Esconde overlay de auth
  ["#auth-loading", "#auth-login", "#auth-pending"].forEach(sel => {
    $(sel)?.classList.add("hidden");
  });

  // Aplica restrições por role (esconde botões de editar para viewer)
  applyRolePermissions();

  // Renderiza badge do usuário no topbar
  renderUserBadge();

  // Quando há filtro de dia da semana ativo, força exibição da week view (com lista customizada de dias)
  const filteredByDow = state.selectedWeekdays.size > 0;
  const showMonth = state.viewMode === "month" && !filteredByDow;
  const showWeek = !showMonth;

  $("#month-view").classList.toggle("hidden", !showMonth);
  $("#week-view").classList.toggle("hidden", !showWeek);

  // Toggle dos botões de modo
  $("#view-month-btn").classList.toggle("active", state.viewMode === "month");
  $("#view-week-btn").classList.toggle("active", state.viewMode === "week");
  $("#view-month-btn").setAttribute("aria-selected", state.viewMode === "month");
  $("#view-week-btn").setAttribute("aria-selected", state.viewMode === "week");
  // Botão "Programação" só aparece no modo Semana
  $("#print-weekly-btn").classList.toggle("hidden", state.viewMode !== "week");

  renderTitle();
  renderInactiveBanner();
  renderFiltersChips();
  renderLegend();
  renderLocationsDatalist();
  renderPeopleDatalist();
  renderSettingsModal();
  $("#gab-list-btn")?.classList.toggle("hidden", !canViewGab());
  $("#vis-list-btn")?.classList.toggle("hidden", !canViewGab());
  ensurePeopleViewBtn();
  { const pv = document.getElementById("people-view-btn"); if (pv) pv.classList.toggle("hidden", state.auth.userDoc?.role !== "viewer" || !state.auth.userDoc?.approved); }
  const leadEl = $(".leadership");
  if (leadEl) { leadEl.classList.toggle("editable", isAdminUser()); leadEl.title = isAdminUser() ? "Editar dirigentes" : ""; }
  renderGabListModal();
  renderCancelledPanel();

  if (showMonth) {
    renderCalendar();
  } else if (filteredByDow) {
    // Coleta as datas do período (mês ou semana) que batem com os dias selecionados
    let allDates;
    if (state.viewMode === "month") {
      const days = getCalendarDays(state.viewYear, state.viewMonth);
      allDates = days.filter(d => d.isCurrentMonth).map(d => d.dateStr);
    } else {
      allDates = getWeekDays(state.weekStart).map(d => d.dateStr);
    }
    const filtered = allDates.filter(dateStr => {
      const dow = parseDate(dateStr).getDay();
      return state.selectedWeekdays.has(dow);
    });
    renderWeekView(filtered);
  } else {
    renderWeekView();
  }

  renderDayModal();
  // ⚠️ renderEventModal() NÃO é chamado aqui de propósito.
  // O modal de edição mantém seu próprio ciclo de vida (open/save/close) para que
  // qualquer re-render externo (delete, mudança de filtro, etc.) NÃO apague o
  // conteúdo que o usuário está digitando no form. Veja chamadas explícitas em:
  // - cliques de card/edit (bindEventCardHandlers)
  // - save handler do próprio modal
  // - botões de fechar do modal
  // - tecla Esc
}

function renderTitle() {
  // Prefixo dos dias selecionados (se houver filtro de dia da semana)
  let dowPrefix = "";
  if (state.selectedWeekdays.size > 0) {
    const selected = [...state.selectedWeekdays].sort();
    if (selected.length === 7) {
      dowPrefix = "";
    } else if (selected.length === 1) {
      // Plural: "Domingos", "Segundas", etc.
      const name = DAY_NAMES_MED[selected[0]];
      const plural = name.endsWith("o") || name.endsWith("a") ? name + "s" : name;
      dowPrefix = `${plural} de `;
    } else {
      dowPrefix = `Dias filtrados de `;
    }
  }

  if (state.viewMode === "month") {
    $("#month-title").innerHTML = `${dowPrefix}${MONTH_NAMES[state.viewMonth]} <span class="year">${state.viewYear}</span>`;
    return;
  }
  // Semana: "3 a 9 de Maio 2026"  ou  "29 de Maio a 4 de Jun 2026"
  const start = parseDate(state.weekStart);
  const end = new Date(start); end.setDate(start.getDate() + 6);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  let titleHtml;
  if (sameMonth) {
    titleHtml = `${start.getDate()} – ${end.getDate()} de ${MONTH_NAMES[start.getMonth()]} <span class="year">${start.getFullYear()}</span>`;
  } else {
    const startMon = MONTH_NAMES[start.getMonth()].slice(0, 3).toLowerCase();
    const endMon = MONTH_NAMES[end.getMonth()].slice(0, 3).toLowerCase();
    titleHtml = `${start.getDate()} ${startMon} – ${end.getDate()} ${endMon} <span class="year">${end.getFullYear()}</span>`;
  }
  $("#month-title").innerHTML = (dowPrefix ? `${dowPrefix}semana ` : "") + titleHtml;
}

function renderInactiveBanner() {
  let inactive;
  if (state.viewMode === "month") {
    inactive = isMonthInactive(state.viewYear, state.viewMonth);
  } else {
    // Semana inteira inativa = último dia antes de AGENDA_START
    const start = parseDate(state.weekStart);
    const end = new Date(start); end.setDate(start.getDate() + 6);
    inactive = formatDate(end) < AGENDA_START;
  }
  $("#inactive-banner").classList.toggle("hidden", !inactive);
}

function renderWeekdays() {
  $("#weekdays").innerHTML = DAY_NAMES_SHORT.map((d, i) =>
    `<div class="weekday ${i === 0 || i === 6 ? "weekend" : ""}">${d}</div>`
  ).join("");
}

function renderCalendar() {
  const days = getCalendarDays(state.viewYear, state.viewMonth);
  const container = $("#days");
  const inactive = isMonthInactive(state.viewYear, state.viewMonth);

  container.innerHTML = days.map((day) => {
    const isInactive = day.dateStr < AGENDA_START;
    const evs = isInactive ? [] : applyFilters(getEventsForDate(day.dateStr), day.dateStr);
    const gabs = isInactive ? [] : getGabForDate(day.dateStr, "gab");
    const visits = isInactive ? [] : getGabForDate(day.dateStr, "vis");
    const dow = day.date.getDay();
    const isWeekend = dow === 0 || dow === 6;
    const dayIsToday = isToday(day.date);
    const dayNumClass = dayIsToday ? "today" : (!day.isCurrentMonth ? "outside" : (isWeekend ? "weekend" : ""));

    const eventsHtml = evs.slice(0, 4).map((e) => {
      const m = getMinistryInfo(e.ministry);
      const isEmpty = isRecurringEmpty(e);
      // Linha 2: pregador, professor ou indicação "a definir"
      let line2 = "";
      let isGuestLine = false;
      if (e.preacher) {
        line2 = e.preacher;
        isGuestLine = lookupGuestStatus(e.preacher, e.preacherIsGuest);
      }
      else if (e.professor) {
        line2 = `Prof. ${e.professor}`;
        isGuestLine = lookupGuestStatus(e.professor, e.professorIsGuest);
      }
      else if (e.isRecurring && (e.editableFields || []).length > 0 && !ministryNoPreacher(e.ministry)) {
        if ((e.editableFields || []).includes("preacher")) line2 = "Pregador(a) a definir";
        else if ((e.editableFields || []).includes("professor")) line2 = "Professor(a) a definir";
      }
      // O(a) pregador(a) aparece com o ícone de microfone (Palavra); convidados ganham " · ✦ convidado(a)"
      if (isGuestLine) line2 = `${line2}\u00A0✦`;   // célula pequena: só a estrela (o "convidado(a)" por extenso fica no detalhe)
      const line2Html = (e.preacher ? partIconSvg("preacher", "pill-ico") : "") + escapeHtml(line2);

      // Linha 3 — Lição (só aparece se o tipo de evento tem lição editável)
      let line3 = "";
      const hasLessonField = (e.editableFields || []).includes("lesson");
      if (e.lesson) {
        line3 = e.lesson;
      } else if (e.isRecurring && hasLessonField && !ministryNoPreacher(e.ministry)) {
        line3 = "Lição a definir";
      }

      // Participações (Cantor(a)/Banda, Outros…)
      const partsHtml = getParts(e).map(p => {
        const k = partKind(p.kind);
        const g = lookupGuestStatus(p.name);
        return `<span class="pill-line2 pill-part ${g ? "pill-guest" : ""}">${partIconSvg(k.id, "pill-ico")}${escapeHtml(p.name)}${g ? "\u00A0✦" : ""}</span>`;
      }).join("");

      // Linha 4 — Observações (só aparece no computador, via CSS)
      const notesTxt = (e.notes || "").trim();

      const styleStr = isEmpty
        ? `color: ${m.color}; background: ${m.color}10; border-left-color: ${m.color};`
        : `color: ${m.text}; background: ${m.color}; border-left-color: ${m.color};`;
      return `<div class="event-pill ${isEmpty ? "recurring-empty" : ""} ${isGuestLine ? "guest-line" : ""}" style="${styleStr}" title="${escapeHtml(e.title)}${line2 ? ' — ' + escapeHtml(line2) : ''}${line3 ? ' — ' + escapeHtml(line3) : ''}${isGuestLine ? ' (convidado(a))' : ''}${e.flyer ? ' (com flyer)' : ''}${notesTxt ? '\n' + escapeHtml(notesTxt) : ''}">
        <span class="pill-line1">${e.time ? `<span class="ev-time">${escapeHtml(formatTime(e.time))}</span>` : ""}<span class="pill-title">${escapeHtml(e.title)}</span>${e.flyer ? `<span class="pill-flyer-badge" title="Tem flyer"><svg class="pill-flyer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></span>` : ""}</span>
        ${line2 ? `<span class="pill-line2 ${(isGuestLine || e.preacher || getParts(e).length > 0) ? "pill-wrap" : ""}">${line2Html}</span>` : ""}
        ${line3 ? `<span class="pill-line3 ${!e.lesson ? 'pill-line3-empty' : ''}">${escapeHtml(line3)}</span>` : ""}
        ${partsHtml}
        ${notesTxt ? `<span class="pill-notes">${escapeHtml(notesTxt)}</span>` : ""}
      </div>`;
    }).join("");
    const moreHtml = evs.length > 4 ? `<div class="more-pill">+ ${evs.length - 4} mais</div>` : "";
    const dotsHtml = evs.slice(0, 6).map((e) => {
      const m = getMinistryInfo(e.ministry);
      return `<span class="dot" style="background: ${m.color}"></span>`;
    }).join("");

    // Períodos especiais ativos neste dia (banner no rodapé)
    const periodsHtml = getSpecialPeriodsForDate(day.dateStr).map(p =>
      `<div class="special-period-bar" style="background: #C9A14A; color: #0B3A5B;" title="${escapeHtml(p.name)} (${p.startDate} a ${p.endDate})">${escapeHtml(p.name)}</div>`
    ).join("");

    return `
      <button class="day ${day.isCurrentMonth ? "" : "outside"} ${isInactive ? "inactive" : ""} ${evs.length > 0 ? "has-events" : ""} ${!isInactive && getDayNotice(day.dateStr) ? "has-noservice" : ""}" data-date="${day.dateStr}" ${isInactive ? "disabled" : ""}>
        <div class="day-header">
          <span class="day-name">
            <span class="day-name-short">${DAY_NAMES_SHORT[dow]}</span>
            <span class="day-name-full">${DAY_NAMES_MED[dow]}</span>
          </span>
          <div style="display: flex; align-items: center; gap: 6px;">
            ${isInactive ? "" : cancelledFlagHtml(day.dateStr)}
            ${visits.length > 0 ? `<span class="day-gab day-vis" title="Visita pastoral: ${visits.length} ${visits.length === 1 ? "visita" : "visitas"}">${VIS_ICON}${visits.length > 1 ? visits.length : ""}</span>` : ""}
            ${gabs.length > 0 ? `<span class="day-gab" title="Gabinete pastoral: ${gabs.length} ${gabs.length === 1 ? "atendimento" : "atendimentos"}">${GAB_ICON}${gabs.length > 1 ? gabs.length : ""}</span>` : ""}
            ${evs.length > 0 ? `<span class="day-count">${evs.length}</span>` : ""}
            <span class="day-num ${dayNumClass}">${day.date.getDate()}</span>
          </div>
        </div>
        <div class="day-events">${eventsHtml}${moreHtml}</div>
        ${gabs.length > 0 ? `<div class="day-gab-lines">${gabs.slice(0, 3).map(g => `<div class="gab-line" title="Gabinete — ${escapeHtml(g.person || "")}">${GAB_ICON}<span>${g.time ? escapeHtml(formatTime(g.time)) + " " : ""}${escapeHtml(g.person || "Gabinete")}</span></div>`).join("")}${gabs.length > 3 ? `<div class="gab-line"><span>+ ${gabs.length - 3} gabinete${gabs.length - 3 > 1 ? "s" : ""}</span></div>` : ""}</div>` : ""}
        ${visits.length > 0 ? `<div class="day-gab-lines">${visits.slice(0, 3).map(g => `<div class="gab-line vis" title="Visita — ${escapeHtml(g.person || "")}">${VIS_ICON}<span>${g.time ? escapeHtml(formatTime(g.time)) + " " : ""}${escapeHtml(g.person || "Visita")}</span></div>`).join("")}${visits.length > 3 ? `<div class="gab-line vis"><span>+ ${visits.length - 3} visita${visits.length - 3 > 1 ? "s" : ""}</span></div>` : ""}</div>` : ""}
        <div class="dots">${dotsHtml}</div>
        ${periodsHtml}
        ${isInactive ? "" : dayOthersHtml(day.dateStr)}
        ${isInactive ? "" : noServiceHtml(day.dateStr)}
      </button>
    `;
  }).join("");

  container.querySelectorAll(".day:not([disabled])").forEach((el) => {
    el.addEventListener("click", () => {
      state.selectedDay = el.dataset.date;
      state.dayNoticeUI = null;
      renderDayModal();
    });
  });
}

function renderWeekView(customDates) {
  if (!state.weekStart) {
    // Inicializa o weekStart de forma sensata: usa o domingo do dia 15 do mês visualizado
    const anchor = new Date(state.viewYear, state.viewMonth, 15);
    state.weekStart = formatDate(startOfWeek(anchor));
  }
  // Permite passar uma lista de datas customizada (modo "filtrado por dia da semana");
  // caso contrário, usa os 7 dias da semana atual.
  const days = customDates
    ? customDates.map(dateStr => ({ date: parseDate(dateStr), dateStr }))
    : getWeekDays(state.weekStart);

  const container = $("#week-view");

  if (days.length === 0) {
    container.innerHTML = `
      <div class="week-day-empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="width: 44px; height: 44px;"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>
        <div class="week-day-empty-state-text">Nenhum dia corresponde aos filtros selecionados</div>
      </div>`;
    return;
  }

  container.innerHTML = days.map((day, idx) => {
    const isInactive = day.dateStr < AGENDA_START;
    const dayName = DAY_NAMES_FULL[day.date.getDay()];
    const monthShort = MONTH_NAMES[day.date.getMonth()];
    const isLastOfWeek = idx === days.length - 1;

    const evs = isInactive
      ? []
      : applyFilters(getEventsForDate(day.dateStr), day.dateStr);

    const bodyHtml = isInactive
      ? `<div class="week-day-inactive-note">Período inativo</div>`
      : (evs.length === 0
          ? `<div class="week-day-empty">Sem eventos neste dia</div>`
          : evs.map(e => eventCardHtml(e, day.dateStr)).join("")
        );

    const addBtn = (isInactive || !canEdit())
      ? ""
      : `<button class="week-day-add" data-add-date="${day.dateStr}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
          Adicionar evento
        </button>`;

    // Períodos especiais ativos neste dia (banner na base do card)
    const periodsHtml = isInactive ? "" : getSpecialPeriodsForDate(day.dateStr).map(p =>
      `<div class="special-period-bar" style="background: #C9A14A; color: #0B3A5B;" title="${escapeHtml(p.name)} (${p.startDate} a ${p.endDate})">${escapeHtml(p.name)}</div>`
    ).join("");

    return `
      <section class="week-day ${evs.length > 0 ? "has-events" : ""} ${isInactive ? "inactive" : ""} ${isLastOfWeek ? "week-day--last" : ""} ${!isInactive && getDayNotice(day.dateStr) ? "has-noservice" : ""}">
        <header class="week-day-header">
          <div>
            <div class="week-day-eyebrow">${dayName}</div>
            <div class="week-day-date"><span class="day-num-big">${day.date.getDate()}</span>${monthShort}</div>
          </div>
          <div class="week-day-right">
            ${isInactive ? "" : cancelledFlagHtml(day.dateStr)}
            ${evs.length > 0 ? `<div class="week-day-count">${evs.length} ${evs.length === 1 ? "evento" : "eventos"}</div>` : ""}
          </div>
        </header>
        <div class="week-day-body">
          ${isInactive ? "" : noServiceHtml(day.dateStr, "noservice-week")}
          ${isInactive ? "" : dayOthersHtml(day.dateStr, "dayother-week")}
          ${bodyHtml}
          ${isInactive ? "" : gabSectionHtml(day.dateStr)}
          ${addBtn}
          ${periodsHtml}
        </div>
      </section>
    `;
  }).join("");

  bindRestoreHandlers(container);
  bindGabHandlers(container);

  // Bindings do botão "Adicionar evento" de cada dia
  container.querySelectorAll("[data-add-date]").forEach((el) => {
    el.addEventListener("click", () => {
      state.editingEvent = { mode: "new", date: el.dataset.addDate };
      renderEventModal();
    });
  });

  // Bindings dos cards (clique abre edição, botões editar/excluir)
  bindEventCardHandlers(container);
}

function renderFiltersChips() {
  // ── Dias da semana ──
  const wlist = $("#weekday-chip-list");
  if (wlist) {
    wlist.innerHTML = DAY_NAMES_MED.map((name, dow) => {
      const selected = state.selectedWeekdays.has(dow);
      return `<button class="chip weekday-chip ${selected ? "selected" : ""}" data-dow="${dow}"
        style="${selected ? `background: var(--navy-deep); color: var(--gold-light); border-color: var(--navy-deep);` : ''}">
        <span class="chip-dot" style="background: ${selected ? 'var(--gold-light)' : 'var(--muted)'}; opacity: ${selected ? 0.7 : 0.6}"></span>
        ${name}
      </button>`;
    }).join("");
    wlist.querySelectorAll(".chip").forEach((el) => {
      el.addEventListener("click", () => {
        const d = Number(el.dataset.dow);
        if (state.selectedWeekdays.has(d)) state.selectedWeekdays.delete(d);
        else state.selectedWeekdays.add(d);
        recomputeSearchMatches();
        render();
      });
    });
  }

  // ── Tipos de evento (ministérios) — combina fixos + customs ──
  const list = $("#chip-list");
  const allMinChips = getAllMinistries();
  list.innerHTML = Object.entries(allMinChips).map(([key, m]) => {
    const selected = state.selectedMinistries.has(key);
    return `<button class="chip ${selected ? "selected" : ""}" data-key="${key}"
      style="${selected ? `background: ${m.color}; color: ${m.text}; border-color: ${m.color};` : ''}">
      <span class="chip-dot" style="background: ${selected ? m.text : m.color}; opacity: ${selected ? 0.5 : 1}"></span>
      ${escapeHtml(m.label)}
    </button>`;
  }).join("");
  list.querySelectorAll(".chip").forEach((el) => {
    el.addEventListener("click", () => {
      const k = el.dataset.key;
      if (state.selectedMinistries.has(k)) state.selectedMinistries.delete(k);
      else state.selectedMinistries.add(k);
      recomputeSearchMatches();
      render();
    });
  });

  // Sincroniza inputs de busca SEM destruí-los (preserva foco/cursor do usuário)
  const setIfChanged = (sel, val) => {
    const el = $(sel);
    if (el && el.value !== val) el.value = val;
  };
  setIfChanged("#search-text", state.searchText);
  setIfChanged("#search-preacher", state.searchPreacher);
  setIfChanged("#search-location", state.searchLocation);

  // Badge do botão de filtros — conta TODOS os filtros ativos
  const activeCount = countActiveFilters();
  const btn = $("#filter-btn");
  const badge = $("#filter-badge");
  if (activeCount > 0) {
    btn.classList.add("active");
    badge.classList.remove("hidden");
    badge.textContent = activeCount;
  } else {
    btn.classList.remove("active");
    badge.classList.add("hidden");
  }
  $("#filters-panel").classList.toggle("hidden", !state.showFilters);

  renderSearchResultsBar();
}

// Renderiza a barra de "X resultados" + setas ◀ ▶, escondendo-a quando não há busca textual
function renderSearchResultsBar() {
  const bar = $("#search-results-bar");
  if (!hasActiveTextSearch()) {
    bar.classList.add("hidden");
    return;
  }
  bar.classList.remove("hidden");

  const total = state.searchMatches.length;
  const posLabel = (state.searchPos >= 0 && total > 0)
    ? `${state.searchPos + 1} / ${total}`
    : (total > 0 ? `– / ${total}` : "");

  // Texto da barra
  let infoText;
  if (total === 0) {
    infoText = "Nenhum dia encontrado";
    bar.classList.add("no-results");
  } else {
    bar.classList.remove("no-results");
    let suffix = "";
    if (state.searchPos >= 0) {
      const d = parseDate(state.searchMatches[state.searchPos]);
      const dayName = DAY_NAMES_MED[d.getDay()];
      const monthName = MONTH_NAMES[d.getMonth()];
      suffix = ` — ${dayName}, ${d.getDate()} de ${monthName} ${d.getFullYear()}`;
    }
    infoText = `${total} dia${total === 1 ? "" : "s"} com correspondência${suffix}`;
  }
  $("#search-results-text").textContent = infoText;
  $("#search-pos").textContent = posLabel;

  const prevBtn = $("#search-prev-btn");
  const nextBtn = $("#search-next-btn");
  prevBtn.disabled = total === 0;
  nextBtn.disabled = total === 0;
}

function renderLegend() {
  const allMinLegend = getAllMinistries();
  const items = Object.entries(allMinLegend)
    .filter(([k]) =>
      state.selectedMinistries.size === 0 || state.selectedMinistries.has(k)
    )
    .map(([key, m]) => `<span class="legend-item">
      <span class="chip-dot" style="background: ${m.color}; width: 11px; height: 11px;"></span>
      ${escapeHtml(m.label)}
    </span>`)
    .join("");
  $("#legend-items").innerHTML = items;
}

// ────────────────────────────────────────────────────────────────────────────
// MODAL: Eventos do dia
// ────────────────────────────────────────────────────────────────────────────
function renderDayModal() {
  if (!state.selectedDay) {
    $("#day-modal-container").innerHTML = "";
    return;
  }
  const evs = applyFilters(getEventsForDate(state.selectedDay), state.selectedDay);
  const date = parseDate(state.selectedDay);
  const dayName = DAY_NAMES_FULL[date.getDay()];

  const eventsHtml = evs.length === 0
    ? `<div class="empty-day">
         <svg class="empty-day-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="width: 48px; height: 48px;">
           <path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>
         </svg>
         <div class="empty-day-text">Nenhum evento neste dia.</div>
         ${canEdit() ? `<div class="empty-day-hint">Use o botão abaixo para adicionar.</div>` : ""}
       </div>`
    : evs.map((e) => eventCardHtml(e, state.selectedDay)).join("");

  $("#day-modal-container").innerHTML = `
    <div class="overlay" data-close-day-modal>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${dayName}</div>
            <div class="modal-title">${date.getDate()} de ${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}</div>
            <div class="modal-meta">${evs.length} ${evs.length === 1 ? "evento" : "eventos"}${cancelledFlagHtml(state.selectedDay)}</div>
          </div>
          <button class="modal-close" data-close-day-modal>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">${noServiceHtml(state.selectedDay, "noservice-modal")}${dayOthersHtml(state.selectedDay, "dayother-modal")}${eventsHtml}${gabSectionHtml(state.selectedDay)}${dayNoticeEditorHtml(state.selectedDay)}</div>
        <div class="modal-footer">
          ${canEdit() ? `<button id="add-event-day" class="btn btn-primary">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
            Adicionar evento neste dia
          </button>` : ''}
        </div>
      </div>
    </div>
  `;

  // bindings
  $("#day-modal-container").querySelectorAll("[data-close-day-modal]").forEach((el) => {
    el.addEventListener("click", () => {
      state.selectedDay = null;
      state.dayNoticeUI = null;
      confirmingDelete = null;
      renderDayModal();
    });
  });
  $("#add-event-day")?.addEventListener("click", () => {
    state.editingEvent = { mode: "new", date: state.selectedDay };
    renderEventModal();
  });
  bindEventCardHandlers($("#day-modal-container"));
  bindRestoreHandlers($("#day-modal-container"));
  bindGabHandlers($("#day-modal-container"));
  bindDayNoticeHandlers($("#day-modal-container"));
}

// ─── Eventos fixos cancelados: listar e restaurar ───
// Retorna os recorrentes (cultos fixos e eventos recorrentes) que foram cancelados naquele dia.
function getCancelledRecurringForDate(dateStr) {
  if (dateStr < AGENDA_START) return [];
  return getRecurringEventsForDate(dateStr).filter(t => state.cancelledRecurring.has(t.slotId));
}

function cancelledBoxHtml(dateStr) {
  if (!canEdit()) return "";
  const list = getCancelledRecurringForDate(dateStr);
  if (list.length === 0) return "";
  return `
    <div class="cancelled-box">
      <div class="cancelled-box-title">Cancelado${list.length > 1 ? "s" : ""} neste dia</div>
      ${list.map(t => `
        <div class="cancelled-item">
          <div class="cancelled-item-name"><strong>${escapeHtml(t.title)}</strong>${t.time ? ` · ${escapeHtml(formatTime(t.time))}` : ""}</div>
          <button type="button" class="restore-btn" data-restore-slot="${t.slotId}">↩ Restaurar</button>
        </div>`).join("")}
    </div>`;
}

// Ícone discreto: há culto(s) fixo(s) cancelado(s) neste dia → clique abre o painel para restaurar (só editores).
const CANCEL_FLAG_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
function cancelledFlagHtml(dateStr) {
  if (!canEdit()) return "";
  const n = getCancelledRecurringForDate(dateStr).length;
  if (!n) return "";
  const t = `${n} ${n === 1 ? "culto fixo cancelado" : "cultos fixos cancelados"} neste dia — clique para restaurar`;
  return `<span class="cancelled-flag" role="button" tabindex="0" data-cancelled-day="${dateStr}" title="${t}" aria-label="${t}">${CANCEL_FLAG_ICON}${n > 1 ? `<b>${n}</b>` : ""}</span>`;
}
function renderCancelledPanel() {
  let box = document.getElementById("cancelled-panel-container");
  if (!box) { box = document.createElement("div"); box.id = "cancelled-panel-container"; document.body.appendChild(box); }
  const d = state.cancelledPanel;
  const list = d && canEdit() ? getCancelledRecurringForDate(d) : [];
  if (!d || list.length === 0) { state.cancelledPanel = null; box.innerHTML = ""; return; }
  const date = parseDate(d);
  box.innerHTML = `
    <div class="overlay" data-close-cancelled style="z-index: 80;">
      <div class="modal" onclick="event.stopPropagation()" style="max-width: 460px;">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">Cultos fixos cancelados</div>
            <div class="modal-title">${date.getDate()} de ${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}</div>
          </div>
          <button class="modal-close" data-close-cancelled aria-label="Fechar">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">
          ${list.map(t => `
            <div class="cancelled-item">
              <div class="cancelled-item-name"><strong>${escapeHtml(t.title)}</strong>${t.time ? ` · ${escapeHtml(formatTime(t.time))}` : ""}</div>
              <button type="button" class="restore-btn" data-restore-slot="${t.slotId}">↩ Restaurar</button>
            </div>`).join("")}
          <div class="field-hint" style="margin-top:10px; color: var(--muted); font-size: 12px;">Restaurar devolve o culto a este dia com os dados padrão.</div>
        </div>
      </div>
    </div>`;
  box.querySelectorAll("[data-close-cancelled]").forEach(el => el.addEventListener("click", () => { state.cancelledPanel = null; renderCancelledPanel(); }));
  bindRestoreHandlers(box);
}
// Clique/Enter no ícone (captura: não abre o dia por baixo)
document.addEventListener("click", (e) => {
  const f = e.target.closest && e.target.closest("[data-cancelled-day]");
  if (!f) return;
  e.stopPropagation(); e.preventDefault();
  state.cancelledPanel = f.dataset.cancelledDay;
  renderCancelledPanel();
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.cancelledPanel) { state.cancelledPanel = null; renderCancelledPanel(); e.stopPropagation(); return; }
  const f = e.target.closest && e.target.closest("[data-cancelled-day]");
  if (f && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); f.click(); }
}, true);

function bindRestoreHandlers(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll("[data-restore-slot]").forEach((el) => {
    el.addEventListener("click", async (e) => {
      e.stopPropagation();
      el.disabled = true;
      await uncancelRecurring(el.dataset.restoreSlot);
      showToast("Evento restaurado com os parâmetros padrão", "success");
    });
  });
}

// ════════════════════════════════════════════════════════════════════════════
// GABINETE PASTORAL — agendamento de atendimentos (privado, por permissão)
// ════════════════════════════════════════════════════════════════════════════
// ── Gabinete x Visita pastoral: mesmas funções, textos/dados próprios. GK = tipo ativo. ──
const VIS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>`;
const GKINDS = {
  gab: {
    id: "gab", kind: "gabinete", flag: "gabPastor", availDoc: "_disponibilidade", availKey: "gabAvail",
    label: "Gabinete pastoral", title: "Gabinete Pastoral", plural: "Gabinetes", listEyebrow: "Atendimento pastoral",
    availTitle: "Horários de atendimento", availBtn: "Horários de atendimento", markDays: "1. Marque os dias em que vai atender",
    periodsLbl: "2. Períodos de atendimento", intervalLbl: "Intervalo entre os atendimentos",
    fitErr: "cada período precisa caber ao menos um atendimento (fim depois do início)",
    availSaved: "Horários de atendimento salvos", agendaOwn: "Cada pastor(a) tem a sua própria agenda de atendimento.",
    shareHead: "Horários disponíveis para atendimento:", shareSub: "HORÁRIOS DISPONÍVEIS PARA ATENDIMENTO",
    shareClose: "Para agendar, responda com o dia e o horário escolhido.",
    shareFile: "horarios-gabinete", confirmFile: "confirmacao-gabinete", busy: "atendimento",
    saved: "Gabinete agendado", updated: "Gabinete atualizado", removed: "Gabinete removido",
    removeConfirm: (g) => `Remover o gabinete de "${g.person || "sem nome"}" (${g.time ? formatTime(g.time) : "sem horário"})?`,
    emptyNext: "Nenhum gabinete agendado.", emptyPast: "Nenhum gabinete anterior.",
    formNew: "Agendar atendimento", formEdit: "Editar atendimento", personLbl: "Pessoa / família atendida", personPh: "Nome de quem será atendido",
    personErr: "Informe quem será atendido", flagLbl: "Atende gabinete",
    pastorHint: "Padrão: pastor dirigente. A lista mostra os(as) pastores(as) marcados(as) como “Pastor(a) que atende gabinete” em Participantes.",
    confirmLead: (who) => `Confirmamos o seu atendimento no *Gabinete Pastoral* com ${who}:`,
    confirmHead: ["Atendimento", "confirmado"], confirmSub: "GABINETE PASTORAL",
  },
  vis: {
    id: "vis", kind: "visita", flag: "visPastor", availDoc: "_disponibilidade_visitas", availKey: "visAvail",
    label: "Visita pastoral", title: "Visita Pastoral", plural: "Visitas", listEyebrow: "Visitas pastorais",
    availTitle: "Horários de visita", availBtn: "Horários de visita", markDays: "1. Marque os dias em que vai visitar",
    periodsLbl: "2. Períodos de visita", intervalLbl: "Intervalo entre as visitas",
    fitErr: "cada período precisa caber ao menos uma visita (fim depois do início)",
    availSaved: "Horários de visita salvos", agendaOwn: "Cada pastor(a) tem a sua própria agenda de visitas.",
    shareHead: "Horários disponíveis para visita:", shareSub: "HORÁRIOS DISPONÍVEIS PARA VISITA",
    shareClose: "Para agendar, responda com o dia e o horário escolhido.",
    shareFile: "horarios-visita", confirmFile: "confirmacao-visita", busy: "visita",
    saved: "Visita agendada", updated: "Visita atualizada", removed: "Visita removida",
    removeConfirm: (g) => `Remover a visita a "${g.person || "sem nome"}" (${g.time ? formatTime(g.time) : "sem horário"})?`,
    emptyNext: "Nenhuma visita agendada.", emptyPast: "Nenhuma visita anterior.",
    formNew: "Agendar visita", formEdit: "Editar visita", personLbl: "Pessoa / família visitada", personPh: "Nome de quem será visitado(a)",
    personErr: "Informe quem será visitado(a)", flagLbl: "Faz visitas",
    pastorHint: "Padrão: pastor dirigente. A lista mostra os(as) pastores(as) marcados(as) como “Pastor(a) que faz visitas” em Participantes.",
    confirmLead: (who) => `Confirmamos a *Visita Pastoral* com ${who}:`,
    confirmHead: ["Visita", "confirmada"], confirmSub: "VISITA PASTORAL",
  },
};
let GK = GKINDS.gab;                       // tipo ativo (definido ao abrir lista/formulário/modais)
const gkOf = (g) => (g && g.kind === "visita") ? GKINDS.vis : GKINDS.gab;
const gabList = (k) => ((k || GK).id === "vis") ? state.visitas : state.gabinetes;
const gabAllList = () => [...state.gabinetes, ...state.visitas];
const gabFindAny = (id) => gabAllList().find(x => x.id === id);
const gabAvailData = () => state[GK.availKey];

const GAB_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;

function getGabForDate(dateStr, kindId) {
  if (!canViewGab()) return [];
  return gabList(kindId ? GKINDS[kindId] : GK)
    .filter(g => g.date === dateStr)
    .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
}

async function saveGab(id, data) {
  if (!canEditGab()) { showToast("Sem permissão", "error"); return false; }
  const conflict = gabConflict(data.pastor, data.date, data.time, id);
  if (conflict) { showToast(gabConflictMsg(conflict, data.pastor), "error"); return false; }
  try {
    if (id) {
      await updateDoc(doc(fbDb, "gabinetes", id), { ...data, kind: GK.kind, updatedAt: serverTimestamp(), updatedBy: state.auth.user?.uid || null });
      showToast(GK.updated, "success");
    } else {
      const ref = await addDoc(collection(fbDb, "gabinetes"), { ...data, kind: GK.kind, createdAt: serverTimestamp(), createdBy: state.auth.user?.uid || null });
      state.lastGabId = (ref && ref.id) || null;
      showToast(GK.saved, "success");
    }
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}
async function deleteGab(id) {
  if (!canEditGab()) { showToast("Sem permissão", "error"); return; }
  try {
    await deleteDoc(doc(fbDb, "gabinetes", id));
    showToast(GK.removed, "success");
  } catch (err) { showToast("Erro: " + err.message, "error"); }
}

// Blocos do dia (modal do dia e cards da semana): "Gabinete pastoral" e "Visita pastoral", separados.
function gabSectionHtml(dateStr) {
  if (!canViewGab()) return "";
  const prev = GK;
  try {
    return ["gab", "vis"].map(k => { GK = GKINDS[k]; return gabSectionOne(dateStr); }).join("");
  } finally { GK = prev; }
}
function gabSectionOne(dateStr) {
  if (!canViewGab()) return "";
  const list = getGabForDate(dateStr);
  const editable = canEditGab();
  if (list.length === 0) return "";   // a caixa só aparece no dia que tem gabinete
  const items = list.map(g => `
    <div class="gab-item">
      <div class="gab-time">${g.time ? escapeHtml(formatTime(g.time)) : "—"}</div>
      <div class="gab-main">
        <div class="gab-person">${escapeHtml(g.person || "(sem nome)")}</div>
        ${g.pastor ? `<div class="gab-sub">${escapeHtml(g.pastor)}</div>` : ""}
        ${g.address ? `<div class="gab-sub">📍 ${escapeHtml(g.address)}</div>` : ""}
        ${g.notes ? `<div class="gab-notes">${escapeHtml(g.notes)}</div>` : ""}
      </div>
      ${editable ? `<div class="gab-actions">
        <button type="button" class="gab-icon-btn" data-gab-msg="${g.id}" title="Enviar confirmação (WhatsApp)"><svg viewBox="0 0 24 24" width="16" height="16" fill="#25D366" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></button>
        <button type="button" class="gab-icon-btn" data-gab-edit="${g.id}" title="Editar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
        <button type="button" class="gab-icon-btn danger" data-gab-del="${g.id}" title="Remover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>` : ""}
    </div>`).join("");
  return `
    <div class="gab-section ${GK.id === "vis" ? "vis" : ""}">
      <div class="gab-section-head">
        <div class="gab-section-title">${GK.id === "vis" ? VIS_ICON : GAB_ICON}${GK.label}${list.length ? ` · ${list.length}` : ""}</div>
        ${editable ? `<button type="button" class="gab-add-btn" data-gab-add="${dateStr}" data-kind="${GK.id}">+ Agendar</button>` : ""}
      </div>
      ${items}
    </div>`;
}

function bindGabHandlers(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll("[data-gab-add]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      GK = GKINDS[el.dataset.kind] || GK;
      state.editingGab = { mode: "new", date: el.dataset.gabAdd, time: "", person: "", phone: "", address: "", pastor: getSiteConfig().leaderName || "", notes: "" };
      renderGabModal();
    });
  });
  rootEl.querySelectorAll("[data-gab-edit]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const g = gabFindAny(el.dataset.gabEdit);
      if (!g) return;
      GK = gkOf(g);
      state.editingGab = { mode: "edit", id: g.id, date: g.date || "", time: g.time || "", person: g.person || "", phone: g.phone || "", address: g.address || "", pastor: g.pastor || "", notes: g.notes || "" };
      renderGabModal();
    });
  });
  rootEl.querySelectorAll("[data-gab-msg]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const g = gabFindAny(el.dataset.gabMsg);
      if (g) { GK = gkOf(g); openGabMsg(g); }
    });
  });
  rootEl.querySelectorAll("[data-gab-del]").forEach((el) => {
    el.addEventListener("click", async (e) => {
      e.stopPropagation();
      const g = gabFindAny(el.dataset.gabDel);
      if (!g) return;
      GK = gkOf(g);
      if (!confirm(GK.removeConfirm(g))) return;
      await deleteGab(g.id);
    });
  });
}

// ═════════════════════════════════════════════════════════════════
// GABINETES — disponibilidade do(a) pastor(a), trava de conflito e envio de horários (texto + imagem)
// Disponibilidade fica no doc privado "gabinetes/_disponibilidade" (mesmas permissões dos gabinetes).
// ═════════════════════════════════════════════════════════════════
const GAB_DOWS = [
  { n: 1, label: "Segunda-feira" }, { n: 2, label: "Terça-feira" }, { n: 3, label: "Quarta-feira" },
  { n: 4, label: "Quinta-feira" }, { n: 5, label: "Sexta-feira" }, { n: 6, label: "Sábado" }, { n: 0, label: "Domingo" },
];
const GAB_INTERVALS = [10, 15, 20, 30, 40, 45, 50, 60, 90];

function gabBox(id) {
  let b = document.getElementById(id);
  if (!b) { b = document.createElement("div"); b.id = id; document.body.appendChild(b); }
  return b;
}
function gabLeader() { return (getSiteConfig().leaderName || "").trim(); }
function gabTimeToMin(t) { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); }
function gabMinToTime(n) { return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); }
function gabDateBr(dateStr) { const d = parseDate(dateStr); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; }
function gabWeekdayShort(dateStr) {
  const s = parseDate(dateStr).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function gabAvailFor(name) {
  const k = masterKey(name || gabLeader());
  const av = gabAvailData();
  return ((av && av.pastors) || []).find(p => masterKey(p.name) === k) || null;
}
// Horários da agenda do(a) pastor(a) naquele dia (sem descontar os já agendados)
function gabSlotsFor(pastor, dateStr) {
  const a = gabAvailFor(pastor);
  if (!a || !dateStr) return [];
  const step = Math.max(5, Number(a.interval) || 30);
  let periods = ((a.days && a.days[dateStr]) || []).map(p => ({ start: p.start, end: p.end }));
  if (!periods.length && !(a.blocked || []).includes(dateStr)) {   // cadastro antigo por dia da semana
    const dow = parseDate(dateStr).getDay();
    periods = (a.windows || []).filter(w => Number(w.dow) === dow).map(w => ({ start: w.start, end: w.end }));
  }
  const out = [];
  periods.forEach(w => { for (let t = gabTimeToMin(w.start); t + step <= gabTimeToMin(w.end); t += step) out.push(gabMinToTime(t)); });
  return [...new Set(out)].sort();
}
// Trava: mesmo(a) pastor(a), mesmo dia, horários que se sobrepõem (dentro do intervalo configurado; sem grade = mesmo minuto)
function gabConflict(pastor, dateStr, time, excludeId) {
  if (!dateStr || !time) return null;
  const a = gabAvailFor(pastor);
  const step = a ? Math.max(5, Number(a.interval) || 30) : 1;
  const k = masterKey(pastor || gabLeader());
  const t = gabTimeToMin(time);
  return gabAllList().find(g => g.id !== excludeId && g.date === dateStr && g.time
    && masterKey(g.pastor || gabLeader()) === k && Math.abs(gabTimeToMin(g.time) - t) < step) || null;
}
function gabFreeSlots(pastor, dateStr, excludeId) {
  let slots = gabSlotsFor(pastor, dateStr).filter(t => !gabConflict(pastor, dateStr, t, excludeId));
  if (dateStr === formatDate(new Date())) {
    const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
    slots = slots.filter(t => gabTimeToMin(t) > nowMin);
  }
  return slots;
}
function gabConflictMsg(c, pastor) {
  return `Conflito: ${pastor || gabLeader() || "o(a) pastor(a)"} já tem ${gkOf(c).busy} em ${gabDateBr(c.date)} às ${formatTime(c.time)}${c.person ? " (" + c.person + ")" : ""}.`;
}

async function saveGabAvail(entry) {
  if (!canEditGab()) { showToast("Sem permissão", "error"); return false; }
  const k = masterKey(entry.name);
  const others = ((gabAvailData() && gabAvailData().pastors) || []).filter(p => masterKey(p.name) !== k);
  const has = Object.keys(entry.days || {}).length > 0;
  const pastors = has ? [...others, entry] : others;
  try {
    await setDoc(doc(fbDb, "gabinetes", GK.availDoc), { pastors, updatedAt: serverTimestamp(), updatedBy: state.auth.user?.uid || null });
    state[GK.availKey] = { pastors };
    showToast(has ? GK.availSaved : "Horários removidos", "success");
    return true;
  } catch (err) { showToast("Erro: " + err.message, "error"); return false; }
}

// ── Modal: cadastro dos dias (calendário) e períodos de atendimento ──
function gabPeriodLabel(start) {
  const h = gabTimeToMin(start) / 60;
  return h < 12 ? "Manhã" : h < 18 ? "Tarde" : "Noite";
}
function gabPeriodRowHtml(p) {
  return `<div class="gab-per-row">
    <span class="gab-per-tag">${gabPeriodLabel(p.start)}</span>
    <input class="input per-start" type="time" value="${escapeHtml(p.start)}" aria-label="Início">
    <span class="gab-av-sep">às</span>
    <input class="input per-end" type="time" value="${escapeHtml(p.end)}" aria-label="Fim">
    <button type="button" class="gab-icon-btn danger per-del" title="Remover período">✕</button>
  </div>`;
}
function readGabAvailDom() {
  const d = state.gabAvailOpen; if (!d) return;
  const root = document.getElementById("gab-avail-container"); if (!root) return;
  const iv = root.querySelector("#av-interval"); if (iv) d.interval = Number(iv.value) || 30;
  if (d.focus && d.days[d.focus]) {
    const rows = [...root.querySelectorAll(".gab-per-row")];
    if (rows.length || root.querySelector("#av-periods")) {
      d.days[d.focus] = rows.map(r => ({ start: r.querySelector(".per-start").value, end: r.querySelector(".per-end").value }));
    }
  }
}
function openGabAvail(pastorName) {
  const name = pastorName || gabLeader();
  const a = gabAvailFor(name);
  const today = formatDate(new Date());
  const days = {};
  if (a) {
    Object.keys(a.days || {}).forEach(k => { if (k >= today) days[k] = (a.days[k] || []).map(p => ({ ...p })); });
    // Cadastro antigo por dia da semana: converte para datas dos próximos 90 dias
    if ((a.windows || []).length) {
      for (let i = 0; i < 90; i++) {
        const dt = new Date(); dt.setHours(0, 0, 0, 0); dt.setDate(dt.getDate() + i);
        const ds = formatDate(dt);
        if ((a.blocked || []).includes(ds) || days[ds]) continue;
        const ws = a.windows.filter(w => Number(w.dow) === dt.getDay());
        if (ws.length) days[ds] = ws.map(w => ({ start: w.start, end: w.end }));
      }
    }
  }
  const now = new Date();
  state.gabAvailOpen = { name, interval: a ? Number(a.interval) || 30 : 30, days, focus: null, y: now.getFullYear(), m: now.getMonth() };
  renderGabAvailModal();
}
function renderGabAvailModal() {
  const box = gabBox("gab-avail-container");
  const d = state.gabAvailOpen;
  if (!d || !canEditGab()) { box.innerHTML = ""; return; }
  const today = formatDate(new Date());
  const ivOpts = GAB_INTERVALS.map(n => `<option value="${n}" ${n === d.interval ? "selected" : ""}>${n} minutos</option>`).join("");
  const first = new Date(d.y, d.m, 1);
  const monthLabel = first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const lead = first.getDay();
  const dim = new Date(d.y, d.m + 1, 0).getDate();
  let cells = "";
  for (let i = 0; i < lead; i++) cells += `<span></span>`;
  for (let n = 1; n <= dim; n++) {
    const ds = formatDate(new Date(d.y, d.m, n));
    const past = ds < today, on = !!d.days[ds], f = d.focus === ds;
    cells += `<button type="button" class="av-day ${on ? "on" : ""} ${f ? "focus" : ""}" data-avd="${ds}" ${past ? "disabled" : ""}>${n}</button>`;
  }
  const marked = Object.keys(d.days).sort();
  const focusPeriods = d.focus && d.days[d.focus] ? d.days[d.focus] : null;
  const wk = d.focus ? parseDate(d.focus).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : "";
  box.innerHTML = `
    <div class="overlay" data-close-av>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${GK.label}</div>
            <div class="modal-title">${GK.availTitle}</div>
          </div>
          <button class="modal-close" data-close-av><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label class="field-label" for="av-pastor">Pastor(a)</label>
            <select id="av-pastor" class="select">${buildGabPastorOptions(d.name)}</select>
            <div class="field-hint" style="margin-top:6px; color: var(--muted); font-size: 12px;">${GK.agendaOwn}</div>
          </div>
          <div class="field">
            <label class="field-label">${GK.markDays}</label>
            <div class="av-cal">
              <div class="av-cal-head">
                <button type="button" class="gab-icon-btn" id="av-prev" title="Mês anterior">‹</button>
                <strong style="text-transform:capitalize;">${escapeHtml(monthLabel)}</strong>
                <button type="button" class="gab-icon-btn" id="av-next" title="Próximo mês">›</button>
              </div>
              <div class="av-cal-grid av-cal-wd">${["D", "S", "T", "Q", "Q", "S", "S"].map(x => `<span>${x}</span>`).join("")}</div>
              <div class="av-cal-grid">${cells}</div>
            </div>
            <div class="field-hint" style="margin-top:6px; color: var(--muted); font-size: 12px;">Toque no dia para marcar. Toque de novo no dia selecionado para desmarcar. ${marked.length ? `<strong>${marked.length} dia(s) marcado(s).</strong>` : ""}</div>
          </div>
          <div class="field">
            <label class="field-label">${GK.periodsLbl}${d.focus ? ` — <span style="text-transform:capitalize; letter-spacing:0;">${escapeHtml(wk)}</span>` : ""}</label>
            ${focusPeriods ? `
              <div id="av-periods">${focusPeriods.map(gabPeriodRowHtml).join("") || `<div class="gab-empty">Nenhum período neste dia.</div>`}</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
                <button type="button" class="gab-add-btn" data-addper="09:00|12:00">+ Manhã</button>
                <button type="button" class="gab-add-btn" data-addper="14:00|17:00">+ Tarde</button>
                <button type="button" class="gab-add-btn" data-addper="19:00|21:00">+ Noite</button>
                <button type="button" class="gab-add-btn" data-addper="09:00|10:00">+ Outro</button>
              </div>
              ${marked.length > 1 ? `<button type="button" class="btn btn-secondary" id="av-copy" style="margin-top:10px; padding:7px 12px; font-size:13px;">Aplicar estes períodos a todos os dias marcados</button>` : ""}
            ` : `<div class="gab-empty" style="padding:8px 0;">Toque em um dia marcado no calendário para definir os períodos (manhã, tarde, noite).</div>`}
          </div>
          <div class="field">
            <label class="field-label" for="av-interval">${GK.intervalLbl}</label>
            <select id="av-interval" class="select">${ivOpts}</select>
            <div class="field-hint" style="margin-top:6px; color: var(--muted); font-size: 12px;">Ex.: das 09:00 às 12:00 com 30 minutos gera 09h, 09h30, 10h, 10h30, 11h e 11h30.</div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-av>Cancelar</button>
          <button id="av-save" class="btn btn-primary">Salvar horários</button>
        </div>
      </div>
    </div>`;
  box.querySelectorAll("[data-close-av]").forEach(el => el.addEventListener("click", () => { state.gabAvailOpen = null; renderGabAvailModal(); }));
  box.querySelector("#av-pastor").addEventListener("change", (e) => openGabAvail(e.target.value));
  box.querySelector("#av-prev").addEventListener("click", () => { readGabAvailDom(); const t = new Date(d.y, d.m - 1, 1); d.y = t.getFullYear(); d.m = t.getMonth(); renderGabAvailModal(); });
  box.querySelector("#av-next").addEventListener("click", () => { readGabAvailDom(); const t = new Date(d.y, d.m + 1, 1); d.y = t.getFullYear(); d.m = t.getMonth(); renderGabAvailModal(); });
  box.querySelectorAll("[data-avd]").forEach(b => b.addEventListener("click", () => {
    readGabAvailDom();
    const ds = b.dataset.avd;
    if (!d.days[ds]) {
      const model = d.focus && d.days[d.focus] ? d.days[d.focus] : [{ start: "09:00", end: "12:00" }];
      d.days[ds] = model.map(p => ({ ...p })); d.focus = ds;
    } else if (d.focus !== ds) d.focus = ds;
    else { delete d.days[ds]; d.focus = null; }
    renderGabAvailModal();
  }));
  box.querySelectorAll("[data-addper]").forEach(b => b.addEventListener("click", () => {
    readGabAvailDom();
    const [s, e] = b.dataset.addper.split("|");
    d.days[d.focus].push({ start: s, end: e });
    renderGabAvailModal();
  }));
  box.querySelectorAll(".per-del").forEach((btn, i) => btn.addEventListener("click", () => {
    readGabAvailDom(); d.days[d.focus].splice(i, 1); renderGabAvailModal();
  }));
  box.querySelector("#av-copy")?.addEventListener("click", () => {
    readGabAvailDom();
    const src = d.days[d.focus];
    Object.keys(d.days).forEach(k => { d.days[k] = src.map(p => ({ ...p })); });
    showToast("Períodos aplicados a todos os dias marcados", "success");
    renderGabAvailModal();
  });
  box.querySelector("#av-save").addEventListener("click", async () => {
    readGabAvailDom();
    const out = {};
    for (const k of Object.keys(d.days).sort()) {
      const ps = d.days[k].filter(p => p.start && p.end);
      if (!ps.length) continue;
      for (const p of ps) {
        if (gabTimeToMin(p.end) - gabTimeToMin(p.start) < d.interval) { showToast(`Em ${gabDateBr(k)}: ${GK.fitErr}`, "error"); return; }
      }
      const seen = new Set();
      out[k] = ps.filter(p => { const x = p.start + "|" + p.end; if (seen.has(x)) return false; seen.add(x); return true; });
    }
    const btn = box.querySelector("#av-save"); btn.disabled = true;
    const ok = await saveGabAvail({ name: d.name, interval: d.interval, days: out, windows: [], blocked: [] });
    if (ok) { state.gabAvailOpen = null; renderGabAvailModal(); } else btn.disabled = false;
  });
}

// ── Modal: enviar horários disponíveis (texto + imagem) ──
function gabShareData(pastor, days) {
  const out = [];
  const start = new Date(); start.setHours(0, 0, 0, 0);
  for (let i = 0; i < days; i++) {
    const dt = new Date(start); dt.setDate(start.getDate() + i);
    const ds = formatDate(dt);
    const slots = gabFreeSlots(pastor, ds);
    if (slots.length) out.push({ date: ds, slots });
  }
  return out;
}
function gabShareText(pastor, data) {
  const who = pastor || gabLeader();
  const lines = [`*${GK.title} — ${who}*`, `${CFG.churchName}`, "", GK.shareHead, ""];
  data.forEach(d => {
    lines.push(`*${gabWeekdayShort(d.date)}, ${gabDateBr(d.date)}*`);
    lines.push(d.slots.map(formatTime).join(" · "));
    lines.push("");
  });
  lines.push(GK.shareClose + " 🙏");
  return lines.join("\n");
}
function gabShareCanvas(pastor, data) {
  const W = 1080, PAD = 56, LABEL_W = 230, CHIP_W = 150, CHIP_H = 56, GAP = 14;
  const cols = Math.max(1, Math.floor((W - PAD * 2 - LABEL_W + GAP) / (CHIP_W + GAP)));
  const rowH = (n) => Math.max(Math.ceil(n / cols) * (CHIP_H + GAP) + 26, 124);
  const HEAD = 270, FOOT = 130;
  const H = HEAD + data.reduce((s, d) => s + rowH(d.slots.length), 0) + FOOT;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  const NAVY = "#0B3A5B", NAVY2 = "#11507F", GOLD = "#C9A14A", GOLDL = "#E5C97D", PAPER = "#FBF7EC";
  const font = (w, s) => `${w} ${s}px "Helvetica Neue", Arial, sans-serif`;
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, HEAD); g.addColorStop(0, NAVY); g.addColorStop(1, NAVY2);
  x.fillStyle = g; x.fillRect(0, 0, W, HEAD);
  x.fillStyle = GOLD; x.fillRect(0, HEAD, W, 8);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.fillStyle = GOLDL; x.font = font("600", 28); x.fillText(String(CFG.churchName).toUpperCase(), W / 2, 70);
  x.fillStyle = "#fff"; x.font = font("700", 62); x.fillText(GK.title, W / 2, 150);
  x.fillStyle = "#fff"; x.font = font("500", 36);
  let who = pastor || gabLeader(); while (x.measureText(who).width > W - PAD * 2 && who.length > 4) who = who.slice(0, -2);
  x.fillText(who, W / 2, 205);
  x.fillStyle = GOLDL; x.font = font("600", 26); x.fillText(GK.shareSub, W / 2, 248);
  let y = HEAD + 8 + 18;
  data.forEach((d, idx) => {
    const h = rowH(d.slots.length);
    if (idx > 0) { x.fillStyle = "#E7DCB8"; x.fillRect(PAD, y - 12, W - PAD * 2, 2); }
    x.textAlign = "left"; x.fillStyle = NAVY; x.font = font("700", 38);
    x.fillText(gabWeekdayShort(d.date), PAD, y + 50);
    x.fillStyle = "#7a6a35"; x.font = font("500", 32); x.fillText(gabDateBr(d.date), PAD, y + 92);
    d.slots.forEach((t, i) => {
      const cx = PAD + LABEL_W + (i % cols) * (CHIP_W + GAP);
      const cy = y + 14 + Math.floor(i / cols) * (CHIP_H + GAP);
      x.fillStyle = "#fff"; x.strokeStyle = GOLD; x.lineWidth = 3;
      x.beginPath(); x.roundRect ? x.roundRect(cx, cy, CHIP_W, CHIP_H, 28) : x.rect(cx, cy, CHIP_W, CHIP_H); x.fill(); x.stroke();
      x.fillStyle = NAVY; x.font = font("700", 30); x.textAlign = "center"; x.fillText(formatTime(t), cx + CHIP_W / 2, cy + 39);
    });
    y += h;
  });
  x.textAlign = "center"; x.fillStyle = NAVY; x.font = font("600", 30);
  x.fillText(GK.shareClose, W / 2, H - 62);
  return c;
}
function gabCanvasBlob(c) { return new Promise(res => c.toBlob(res, "image/png")); }
async function gabCopyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch (_) {
    const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} ta.remove(); return ok;
  }
}

function openGabShare() {
  state.gabShareOpen = { pastor: gabLeader(), days: 14, wd: null, off: [] };
  renderGabShareModal();
}
const GAB_WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
const GAB_WD_SHORT = { 0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };
function gabIsMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ""));
}
function renderGabShareModal() {
  const box = gabBox("gab-share-container");
  const s = state.gabShareOpen;
  if (!s || !canEditGab()) { box.innerHTML = ""; return; }
  const hasAvail = !!gabAvailFor(s.pastor);
  const all = hasAvail ? gabShareData(s.pastor, s.days) : [];
  const dowsAvail = GAB_WD_ORDER.filter(n => all.some(d => parseDate(d.date).getDay() === n));
  const wdOn = (n) => !s.wd || s.wd.includes(n);
  const shownDays = all.filter(d => wdOn(parseDate(d.date).getDay()));
  // Seleção final: dias da semana marcados, menos os horários desmarcados
  const data = shownDays.map(d => ({ date: d.date, slots: d.slots.filter(t => !s.off.includes(d.date + "|" + t)) })).filter(d => d.slots.length);
  const text = data.length ? gabShareText(s.pastor, data) : "";
  const dayOpts = [7, 14, 21, 30].map(n => `<option value="${n}" ${n === s.days ? "selected" : ""}>Próximos ${n} dias</option>`).join("");
  const canShare = !!(navigator.share);
  const mobile = gabIsMobile();
  const wdChips = dowsAvail.map(n => `<button type="button" class="gab-slot-btn ${wdOn(n) ? "on" : ""}" data-wd="${n}">${GAB_WD_SHORT[n]}</button>`).join("");
  const dayRows = shownDays.map(d => {
    const allOff = d.slots.every(t => s.off.includes(d.date + "|" + t));
    return `<div style="display:flex; gap:8px; align-items:flex-start; margin-bottom:8px;">
      <button type="button" class="gab-day-tog" data-day="${d.date}" title="Marcar/desmarcar o dia todo" style="flex:0 0 96px; width:96px; padding:6px 0; white-space:nowrap; text-align:left; border:0; background:transparent; cursor:pointer; font-weight:700; color:var(--navy-deep); opacity:${allOff ? 0.45 : 1};">${gabWeekdayShort(d.date)} ${gabDateBr(d.date)}</button>
      <div style="display:flex; flex-wrap:wrap; gap:6px;">${d.slots.map(t => `<button type="button" class="gab-slot-btn ${s.off.includes(d.date + "|" + t) ? "" : "on"}" data-tog="${d.date}|${t}">${formatTime(t)}</button>`).join("")}</div>
    </div>`;
  }).join("");
  box.innerHTML = `
    <div class="overlay" data-close-sh>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${GK.label}</div>
            <div class="modal-title">Enviar horários disponíveis</div>
          </div>
          <button class="modal-close" data-close-sh><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <div class="modal-body">
          <div class="field-row">
            <div class="field"><label class="field-label" for="sh-pastor">Pastor(a)</label>
              <select id="sh-pastor" class="select">${buildGabPastorOptions(s.pastor)}</select></div>
            <div class="field"><label class="field-label" for="sh-days">Período</label>
              <select id="sh-days" class="select">${dayOpts}</select></div>
          </div>
          ${!hasAvail ? `<div class="gab-empty" style="padding:10px 0;">Este(a) pastor(a) ainda não tem dias e horários cadastrados. Use o botão “${GK.availBtn}”.</div>`
            : !all.length ? `<div class="gab-empty" style="padding:10px 0;">Não há horários livres neste período.</div>`
            : `<div class="field"><label class="field-label">Dias da semana</label><div style="display:flex; flex-wrap:wrap; gap:6px;">${wdChips}</div></div>
               <div class="field"><label class="field-label">Horários que serão enviados <span style="font-weight:400; text-transform:none; letter-spacing:0;">(toque para marcar/desmarcar)</span></label>${dayRows || `<div class="gab-empty">Nenhum dia marcado.</div>`}</div>
               ${data.length ? `<div style="text-align:center; margin: 6px 0 12px;"><canvas id="sh-canvas" style="max-width:100%; height:auto; border:1px solid var(--line, #ddd); border-radius:10px;"></canvas></div>
               <div class="field"><label class="field-label" for="sh-text">Texto para o WhatsApp</label>
               <textarea id="sh-text" class="textarea" rows="9">${escapeHtml(text)}</textarea></div>` : `<div class="gab-empty" style="padding:10px 0;">Nada selecionado para enviar.</div>`}`}
        </div>
        ${data.length ? `<div class="modal-footer" style="flex-wrap:wrap; gap:8px;">
          ${canShare && mobile ? `<button class="btn btn-primary" id="sh-share">Compartilhar (imagem + texto)</button>` : ""}
          ${canShare && !mobile ? `<button class="btn btn-primary" id="sh-share-img">1. Compartilhar imagem</button><button class="btn btn-primary" id="sh-share-txt">2. Compartilhar texto</button>` : ""}
          <button class="btn btn-secondary" id="sh-copy-img">${canShare && !mobile ? "" : "1. "}Copiar imagem</button>
          <button class="btn btn-secondary" id="sh-copy-text">${canShare && !mobile ? "" : "2. "}Copiar texto</button>
          <button class="btn btn-secondary" id="sh-download">Baixar imagem</button>
        </div>` : ""}
      </div>
    </div>`;
  box.querySelectorAll("[data-close-sh]").forEach(el => el.addEventListener("click", () => { state.gabShareOpen = null; renderGabShareModal(); }));
  box.querySelector("#sh-pastor").addEventListener("change", (e) => { s.pastor = e.target.value; s.wd = null; s.off = []; renderGabShareModal(); });
  box.querySelector("#sh-days").addEventListener("change", (e) => { s.days = Number(e.target.value); s.off = []; renderGabShareModal(); });
  box.querySelectorAll("[data-wd]").forEach(b => b.addEventListener("click", () => {
    const n = Number(b.dataset.wd);
    const cur = s.wd ? [...s.wd] : [...dowsAvail];
    s.wd = cur.includes(n) ? cur.filter(x => x !== n) : [...cur, n];
    renderGabShareModal();
  }));
  box.querySelectorAll("[data-tog]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.tog; s.off = s.off.includes(k) ? s.off.filter(x => x !== k) : [...s.off, k]; renderGabShareModal();
  }));
  box.querySelectorAll("[data-day]").forEach(b => b.addEventListener("click", () => {
    const d = shownDays.find(x => x.date === b.dataset.day); if (!d) return;
    const keys = d.slots.map(t => d.date + "|" + t);
    const allOff = keys.every(k => s.off.includes(k));
    s.off = allOff ? s.off.filter(k => !keys.includes(k)) : [...new Set([...s.off, ...keys])];
    renderGabShareModal();
  }));
  if (!data.length) return;
  const cv = gabShareCanvas(s.pastor, data);
  const shown = box.querySelector("#sh-canvas");
  shown.width = cv.width; shown.height = cv.height; shown.getContext("2d").drawImage(cv, 0, 0);
  shown.style.width = "100%"; shown.style.maxWidth = "420px";
  const curText = () => box.querySelector("#sh-text").value;
  const fname = `${GK.shareFile}-${formatDate(new Date())}.png`;
  const imgFile = async () => new File([await gabCanvasBlob(cv)], fname, { type: "image/png" });
  box.querySelector("#sh-copy-text").addEventListener("click", async () => showToast((await gabCopyText(curText())) ? "Texto copiado" : "Não foi possível copiar", "success"));
  box.querySelector("#sh-copy-img").addEventListener("click", async () => {
    try { const b = await gabCanvasBlob(cv); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); showToast("Imagem copiada — cole no WhatsApp (Ctrl+V) e depois envie o texto", "success"); }
    catch (_) { showToast("Este navegador não copia imagem. Use “Baixar imagem”.", "error"); }
  });
  box.querySelector("#sh-download").addEventListener("click", async () => {
    const b = await gabCanvasBlob(cv); const url = URL.createObjectURL(b);
    const a = document.createElement("a"); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  const doShare = async (payload) => {
    try { await navigator.share(payload); } catch (err) { if (err && err.name !== "AbortError") showToast("Não foi possível compartilhar", "error"); }
  };
  box.querySelector("#sh-share")?.addEventListener("click", async () => {
    const file = await imgFile();
    if (navigator.canShare && navigator.canShare({ files: [file] })) doShare({ files: [file], text: curText() });
    else doShare({ text: curText() });
  });
  // Computador: duas etapas — primeiro a imagem, depois o texto
  box.querySelector("#sh-share-img")?.addEventListener("click", async () => {
    const file = await imgFile();
    if (navigator.canShare && navigator.canShare({ files: [file] })) doShare({ files: [file] });
    else showToast("Use “Copiar imagem” ou “Baixar imagem”.", "error");
  });
  box.querySelector("#sh-share-txt")?.addEventListener("click", () => doShare({ text: curText() }));
}

// ── Mensagem de confirmação do gabinete (WhatsApp) ──
function gabConfirmText(g) {
  const d = parseDate(g.date);
  const wk = d.toLocaleDateString("pt-BR", { weekday: "long" });
  const dateTxt = `${wk.charAt(0).toUpperCase() + wk.slice(1)}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  return [
    `Olá, ${g.person || ""}! A paz do Senhor! 🙏`,
    "",
    GK.confirmLead(g.pastor || gabLeader()),
    `📅 ${dateTxt}`,
    `🕐 ${formatTime(g.time)}`,
    `📍 ${g.address ? g.address : CFG.churchName}`,
    "",
    "Se precisar remarcar, por favor nos avise com antecedência. Deus abençoe!",
  ].join("\n");
}
function gabConfirmCanvas(g) {
  const W = 1080, H = 1260;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  const NAVY = "#0B3A5B", NAVY2 = "#11507F", GOLD = "#C9A14A", GOLDL = "#E5C97D", PAPER = "#FBF7EC";
  const font = (w, sz) => `${w} ${sz}px "Helvetica Neue", Arial, sans-serif`;
  const fit = (txt, maxW, w, sz) => { x.font = font(w, sz); let t = String(txt); while (x.measureText(t).width > maxW && sz > 22) { sz -= 2; x.font = font(w, sz); } return sz; };
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  const gr = x.createLinearGradient(0, 0, W, 360); gr.addColorStop(0, NAVY); gr.addColorStop(1, NAVY2);
  x.fillStyle = gr; x.fillRect(0, 0, W, 360);
  x.fillStyle = GOLD; x.fillRect(0, 360, W, 8);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.fillStyle = GOLDL; x.font = font("600", 28); x.fillText(String(CFG.churchName).toUpperCase(), W / 2, 84);
  x.fillStyle = "#fff"; x.font = font("700", 74); x.fillText(GK.confirmHead[0], W / 2, 190);
  x.fillText(GK.confirmHead[1], W / 2, 275);
  x.fillStyle = GOLDL; x.font = font("600", 28); x.fillText(GK.confirmSub, W / 2, 330);
  // pessoa
  const person = g.person || "";
  x.fillStyle = "#7a6a35"; x.font = font("600", 28); x.fillText("PARA", W / 2, 440);
  const psz = fit(person, W - 160, "700", 72); x.fillStyle = NAVY; x.font = font("700", psz); x.fillText(person, W / 2, 520);
  x.fillStyle = "#E7DCB8"; x.fillRect(W / 2 - 80, 560, 160, 4);
  // data
  const d = parseDate(g.date);
  const wk = d.toLocaleDateString("pt-BR", { weekday: "long" });
  const wkC = wk.charAt(0).toUpperCase() + wk.slice(1);
  const mes = d.toLocaleDateString("pt-BR", { month: "long" });
  x.fillStyle = NAVY; x.font = font("700", 64); x.fillText(wkC, W / 2, 660);
  x.fillStyle = "#7a6a35"; x.font = font("600", 46); x.fillText(`${d.getDate()} de ${mes} de ${d.getFullYear()}`, W / 2, 725);
  // horário
  const t = formatTime(g.time);
  x.font = font("700", 84); const tw = x.measureText(t).width + 120;
  x.fillStyle = "#fff"; x.strokeStyle = GOLD; x.lineWidth = 5;
  x.beginPath(); x.roundRect ? x.roundRect(W / 2 - tw / 2, 780, tw, 124, 62) : x.rect(W / 2 - tw / 2, 780, tw, 124); x.fill(); x.stroke();
  x.fillStyle = NAVY; x.fillText(t, W / 2, 870);
  // pastor e local
  const who = g.pastor || gabLeader();
  x.fillStyle = "#7a6a35"; x.font = font("600", 26); x.fillText("COM", W / 2, 980);
  const wsz = fit(who, W - 160, "700", 46); x.fillStyle = NAVY; x.font = font("700", wsz); x.fillText(who, W / 2, 1036);
  const place = g.address ? g.address : CFG.churchName;
  const lsz = fit(place, W - 160, "500", 34); x.fillStyle = "#555"; x.font = font("500", lsz); x.fillText(place, W / 2, 1086);
  x.fillStyle = NAVY; x.font = font("600", 28);
  x.fillText("Se precisar remarcar, avise-nos com antecedência.", W / 2, 1170);
  x.fillStyle = GOLD; x.font = font("600", 26); x.fillText("Deus abençoe!", W / 2, 1210);
  return c;
}
function openGabMsg(g) { state.gabMsgOpen = { ...g }; renderGabMsgModal(); }
function renderGabMsgModal() {
  const box = gabBox("gab-msg-container");
  const g = state.gabMsgOpen;
  if (!g || !canEditGab()) { box.innerHTML = ""; return; }
  box.innerHTML = `
    <div class="overlay" data-close-gm>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${GK.label}</div>
            <div class="modal-title">Enviar confirmação</div>
          </div>
          <button class="modal-close" data-close-gm><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <div class="modal-body">
          <div class="field"><label class="field-label" for="gm-text">Mensagem</label>
            <textarea id="gm-text" class="textarea" rows="10">${escapeHtml(gabConfirmText(g))}</textarea></div>
          <div class="field"><label class="field-label">Arte (no lugar do texto)</label>
            <div style="text-align:center;"><canvas id="gm-canvas" style="width:100%; max-width:360px; height:auto; border:1px solid var(--line, #ddd); border-radius:10px;"></canvas></div></div>
        </div>
        <div class="modal-footer" style="flex-wrap:wrap; gap:8px;">
          <button class="btn btn-secondary" id="gm-copy-img">Copiar imagem</button>
          <button class="btn btn-secondary" id="gm-download">Baixar imagem</button>
          ${navigator.share ? `<button class="btn btn-secondary" id="gm-share">${gabIsMobile() ? "Compartilhar (imagem + texto)" : "Compartilhar imagem"}</button>` : ""}
          <button class="btn btn-secondary" id="gm-copy">Copiar texto</button>
          <button class="btn btn-secondary" data-close-gm>Cancelar</button>
        </div>
      </div>
    </div>`;
  box.querySelectorAll("[data-close-gm]").forEach(el => el.addEventListener("click", () => { state.gabMsgOpen = null; renderGabMsgModal(); }));
  const gcv = gabConfirmCanvas(g);
  { const sh = box.querySelector("#gm-canvas"); sh.width = gcv.width; sh.height = gcv.height; sh.getContext("2d").drawImage(gcv, 0, 0); }
  const gname = `${GK.confirmFile}-${g.date}.png`;
  box.querySelector("#gm-copy-img").addEventListener("click", async () => {
    try { const b = await gabCanvasBlob(gcv); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); showToast("Imagem copiada — cole na conversa (Ctrl+V)", "success"); }
    catch (_) { showToast("Este navegador não copia imagem. Use “Baixar imagem”.", "error"); }
  });
  box.querySelector("#gm-download").addEventListener("click", async () => {
    const b = await gabCanvasBlob(gcv); const url = URL.createObjectURL(b);
    const a = document.createElement("a"); a.href = url; a.download = gname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  box.querySelector("#gm-share")?.addEventListener("click", async () => {
    try {
      const file = new File([await gabCanvasBlob(gcv)], gname, { type: "image/png" });
      const payload = { files: [file] };
      if (gabIsMobile()) payload.text = box.querySelector("#gm-text").value;
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share(payload);
      else showToast("Use “Copiar imagem” ou “Baixar imagem”.", "error");
    } catch (err) { if (err && err.name !== "AbortError") showToast("Não foi possível compartilhar", "error"); }
  });
  box.querySelector("#gm-copy").addEventListener("click", async () => showToast((await gabCopyText(box.querySelector("#gm-text").value)) ? "Texto copiado" : "Não foi possível copiar", "success"));
}

// Pastor(a) responsável: por padrão o pastor dirigente; alternativas = pastores(as) cadastrados(as)
// que NÃO são convidados(as). Pastor(a) = nome que começa com "Pr." / "Pra." / "Pastor" / "Pastora".
function isPastorName(name) {
  return /^\s*(pr|pra|pastor|pastora)(\.|\s)/i.test(String(name || ""));
}
function buildGabPastorOptions(currentValue) {
  const leader = (getSiteConfig().leaderName || "").trim();
  const current = String(currentValue || "").trim() || leader;
  const seen = new Set();
  const opts = [];
  const add = (name, label) => {
    const k = masterKey(name);
    if (!name || seen.has(k)) return;
    seen.add(k);
    opts.push(`<option value="${escapeHtml(name)}" ${k === masterKey(current) ? "selected" : ""}>${escapeHtml(label || name)}</option>`);
  };
  if (leader) add(leader, `${leader} (pastor dirigente)`);
  state.people
    .filter(p => p[GK.flag])
    .forEach(p => add(p.name));
  // Valor antigo que não está na lista (ex.: cadastro mudou): mantém para não perder o registro
  if (current && !seen.has(masterKey(current))) add(current, `${current} (fora da lista)`);
  return opts.join("");
}

// Modal de dirigentes — abre ao clicar em "Pastor Dirigente" no cabeçalho (só admin)
function renderLeadersModal() {
  const box = $("#leaders-modal-container");
  if (!box) return;
  if (!state.leadersOpen || !isAdminUser()) { box.innerHTML = ""; return; }
  const c = getSiteConfig();
  box.innerHTML = `
    <div class="overlay" data-close-leaders>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">Cabeçalho</div>
            <div class="modal-title">Dirigentes</div>
          </div>
          <button class="modal-close" data-close-leaders>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <p class="settings-hint">Vale para todos os usuários e também para a Programação Semanal.</p>
          <div class="field">
            <label class="field-label" for="cfg-leaderName">Pastor dirigente</label>
            <input id="cfg-leaderName" class="input" type="text" value="${escapeHtml(c.leaderName)}" placeholder="Ex: ${escapeHtml(CFG.leaderName)}" autocomplete="off">
          </div>
          <div class="field">
            <label class="field-label" for="cfg-viceName">Vice dirigente (opcional)</label>
            <input id="cfg-viceName" class="input" type="text" value="${escapeHtml(c.viceName)}" placeholder="Deixe em branco se não houver" autocomplete="off">
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-leaders>Cancelar</button>
          <button id="cfg-save-btn" class="btn btn-primary">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            Salvar
          </button>
        </div>
      </div>
    </div>`;
  box.querySelectorAll("[data-close-leaders]").forEach((el) => {
    el.addEventListener("click", () => { state.leadersOpen = false; renderLeadersModal(); });
  });
  $("#cfg-save-btn")?.addEventListener("click", async () => {
    const data = {
      leaderName: $("#cfg-leaderName")?.value.trim() || SITE_CONFIG_DEFAULTS.leaderName,
      viceName:   $("#cfg-viceName")?.value.trim() || "",
    };
    const btn = $("#cfg-save-btn"); if (btn) btn.disabled = true;
    const ok = await saveSiteConfig(data);
    if (ok) {
      showToast("Dirigentes atualizados", "success");
      state.leadersOpen = false;
      renderLeadersModal();
    } else if (btn) btn.disabled = false;
  });
  setTimeout(() => $("#cfg-leaderName")?.focus(), 30);
}

// Tela "Gabinetes": lista de agendamentos (dia, hora, nome) + botão Agendar
function renderGabListModal() {
  const box = $("#gab-list-container");
  if (!box) return;
  if (!state.gabListOpen || !canViewGab()) { box.innerHTML = ""; return; }
  const today = formatDate(new Date());
  const tab = state.gabListTab === "past" ? "past" : "next";
  const all = gabList().filter(g => g.date)
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const list = tab === "past" ? all.filter(g => g.date < today).reverse() : all.filter(g => g.date >= today);
  const editable = canEditGab();
  const rows = list.map(g => {
    const d = parseDate(g.date);
    const wk = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    return `
      <div class="gab-item">
        <div class="gab-date"><strong>${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}</strong>${escapeHtml(wk)}</div>
        <div class="gab-time">${g.time ? escapeHtml(formatTime(g.time)) : "—"}</div>
        <div class="gab-main">
          <div class="gab-person">${escapeHtml(g.person || "(sem nome)")}</div>
          ${g.pastor ? `<div class="gab-sub">${escapeHtml(g.pastor)}</div>` : ""}
          ${g.address ? `<div class="gab-sub">📍 ${escapeHtml(g.address)}</div>` : ""}
        </div>
        ${editable ? `<div class="gab-actions">
          <button type="button" class="gab-icon-btn" data-gab-msg="${g.id}" title="Enviar confirmação (WhatsApp)"><svg viewBox="0 0 24 24" width="16" height="16" fill="#25D366" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></button>
        <button type="button" class="gab-icon-btn" data-gab-edit="${g.id}" title="Editar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
          <button type="button" class="gab-icon-btn danger" data-gab-del="${g.id}" title="Remover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
        </div>` : ""}
      </div>`;
  }).join("");
  box.innerHTML = `
    <div class="overlay" data-close-gab-list>
      <div class="modal ${GK.id === "vis" ? "vis-theme" : ""}" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${GK.listEyebrow}</div>
            <div class="modal-title">${GK.plural}</div>
          </div>
          <button class="modal-close" data-close-gab-list>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="gab-list-head">
            <div class="view-mode-toggle" role="tablist">
              <button type="button" class="vm-btn ${tab === "next" ? "active" : ""}" data-gab-tab="next">Próximos</button>
              <button type="button" class="vm-btn ${tab === "past" ? "active" : ""}" data-gab-tab="past">Anteriores</button>
            </div>
            ${editable ? `<button type="button" class="gab-add-btn" data-gab-add="${today}" data-kind="${GK.id}">+ Agendar</button>` : ""}
          </div>
          ${editable ? `<div style="display:flex; gap:8px; flex-wrap:wrap; margin: 0 0 10px;">
            <button type="button" class="btn btn-secondary" data-gab-avail style="padding:7px 12px; font-size:13px;">${GK.availBtn}</button>
            <button type="button" class="btn btn-secondary" data-gab-share style="padding:7px 12px; font-size:13px;">Enviar horários (WhatsApp)</button>
          </div>` : ""}
          ${list.length ? rows : `<div class="gab-empty" style="padding: 14px 0;">${tab === "past" ? GK.emptyPast : GK.emptyNext}</div>`}
        </div>
      </div>
    </div>`;
  box.querySelectorAll("[data-close-gab-list]").forEach((el) => {
    el.addEventListener("click", () => { state.gabListOpen = false; renderGabListModal(); });
  });
  box.querySelectorAll("[data-gab-tab]").forEach((el) => {
    el.addEventListener("click", () => { state.gabListTab = el.dataset.gabTab; renderGabListModal(); });
  });
  box.querySelector("[data-gab-avail]")?.addEventListener("click", () => openGabAvail(gabLeader()));
  box.querySelector("[data-gab-share]")?.addEventListener("click", () => openGabShare());
  bindGabHandlers(box);
}

function renderGabModal() {
  const box = $("#gab-modal-container");
  if (!box) return;
  const g = state.editingGab;
  if (!g || !canEditGab()) { box.innerHTML = ""; return; }
  const isNew = g.mode === "new";
  const dateLabel = g.date ? parseDate(g.date).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
  box.innerHTML = `
    <div class="overlay" data-close-gab-modal>
      <div class="modal ${GK.id === "vis" ? "vis-theme" : ""}" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">${GK.label}</div>
            <div class="modal-title">${isNew ? GK.formNew : GK.formEdit}</div>
            ${dateLabel ? `<div class="modal-meta" style="text-transform: capitalize;">${escapeHtml(dateLabel)}</div>` : ""}
          </div>
          <button class="modal-close" data-close-gab-modal>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="field-row">
            <div class="field">
              <label class="field-label" for="gab-date">Data</label>
              <input id="gab-date" class="input" type="date" value="${escapeHtml(g.date)}">
            </div>
            <div class="field">
              <label class="field-label" for="gab-time">Horário</label>
              <input id="gab-time" class="input" type="time" value="${escapeHtml(g.time)}">
            </div>
          </div>
          <div id="gab-slots" class="field" style="margin-top:-4px;"></div>
          <div class="field">
            <label class="field-label" for="gab-person">${GK.personLbl}</label>
            <input id="gab-person" class="input" type="text" value="${escapeHtml(g.person)}" placeholder="${GK.personPh}" autocomplete="off">
          </div>
          ${GK.id === "vis" ? `<div class="field">
            <label class="field-label" for="gab-address">Endereço da visita (opcional)</label>
            <input id="gab-address" class="input" type="text" value="${escapeHtml(g.address || "")}" placeholder="Rua, número, bairro" autocomplete="off">
          </div>` : ""}
          <div class="field">
            <label class="field-label" for="gab-phone">WhatsApp (opcional)</label>
            <input id="gab-phone" class="input" type="tel" inputmode="tel" value="${escapeHtml(g.phone)}" placeholder="(61) 99999-9999" autocomplete="off">
          </div>
          <div class="field">
            <label class="field-label" for="gab-pastor">Pastor(a) responsável</label>
            <select id="gab-pastor" class="select">${buildGabPastorOptions(g.pastor)}</select>
            <div class="field-hint" style="margin-top:6px; color: var(--muted); font-size: 12px;">${GK.pastorHint}</div>
          </div>
          <div class="field">
            <label class="field-label" for="gab-notes">Observações (privadas)</label>
            <textarea id="gab-notes" class="textarea" placeholder="Assunto, lembretes... Só quem tem acesso a gabinetes vê.">${escapeHtml(g.notes)}</textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-gab-modal>Cancelar</button>
          <button id="gab-save" class="btn btn-primary">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            ${isNew ? "Agendar" : "Salvar"}
          </button>
        </div>
      </div>
    </div>`;

  box.querySelectorAll("[data-close-gab-modal]").forEach((el) => {
    el.addEventListener("click", () => { state.editingGab = null; renderGabModal(); });
  });
  $("#gab-save")?.addEventListener("click", async () => {
    const data = {
      date:   $("#gab-date").value,
      time:   $("#gab-time").value,
      person: $("#gab-person").value.trim(),
      pastor: $("#gab-pastor").value.trim(),
      phone:  $("#gab-phone").value.trim(),
      notes:  $("#gab-notes").value.trim(),
    };
    if (GK.id === "vis") data.address = ($("#gab-address")?.value || "").trim();
    if (!data.date) { showToast("Informe a data", "error"); return; }
    if (!data.time) { showToast("Informe o horário", "error"); return; }
    if (!data.person) { showToast(GK.personErr, "error"); return; }
    const btn = $("#gab-save"); if (btn) btn.disabled = true;
    const ok = await saveGab(g.mode === "edit" ? g.id : null, data);
    if (ok) {
      state.editingGab = null;
      renderGabModal();
      if (state.selectedDay) renderDayModal();
      const changed = g.mode !== "edit" || data.date !== g.date || data.time !== g.time || data.pastor !== (g.pastor || "");
      if (changed) openGabMsg({ ...data, id: g.mode === "edit" ? g.id : (state.lastGabId || null) });
    } else if (btn) btn.disabled = false;
  });
  const refreshSlots = () => {
    const holder = $("#gab-slots"); if (!holder) return;
    const date = $("#gab-date").value, pastor = $("#gab-pastor").value.trim(), time = $("#gab-time").value;
    const excl = g.mode === "edit" ? g.id : null;
    let html = "";
    if (date && gabAvailFor(pastor)) {
      const free = gabFreeSlots(pastor, date, excl);
      html = free.length
        ? `<div class="field-hint" style="color:var(--muted); font-size:12px; margin-bottom:6px;">Horários livres neste dia:</div><div style="display:flex; flex-wrap:wrap; gap:6px;">${free.map(t => `<button type="button" class="gab-slot-btn ${t === time ? "on" : ""}" data-slot="${t}">${formatTime(t)}</button>`).join("")}</div>`
        : `<div class="field-hint" style="color:var(--muted); font-size:12px;">${gabSlotsFor(pastor, date).length ? "Todos os horários deste dia já estão ocupados." : "Sem atendimento cadastrado neste dia para este(a) pastor(a)."} Você ainda pode digitar um horário.</div>`;
    }
    const c = date && time ? gabConflict(pastor, date, time, excl) : null;
    if (c) html += `<div style="color:#b3261e; font-size:13px; margin-top:8px; font-weight:600;">${escapeHtml(gabConflictMsg(c, pastor))}</div>`;
    holder.innerHTML = html;
    holder.querySelectorAll("[data-slot]").forEach(b => b.addEventListener("click", () => { $("#gab-time").value = b.dataset.slot; refreshSlots(); }));
  };
  ["#gab-date", "#gab-time", "#gab-pastor"].forEach(sel => { $(sel)?.addEventListener("input", refreshSlots); $(sel)?.addEventListener("change", refreshSlots); });
  refreshSlots();
  setTimeout(() => $("#gab-time")?.focus(), 30);
}

// ─── Helpers compartilhados de card de evento (usados em day modal e week view) ───

function eventCardHtml(e, dateStr) {
  const m = getMinistryInfo(e.ministry);
  const mLabel = m.label;
  const eId = e.isRecurring ? e.slotId : e.id;
  const isConfirming = confirmingDelete === eId;
  const isEmpty = isRecurringEmpty(e);

  return `
    <div class="event-card ${e.isRecurring ? "recurring" : ""}" data-card-id="${eId}" data-card-is-recurring="${e.isRecurring ? '1' : '0'}" data-card-date="${dateStr}">
      <div class="event-card-bar" style="background: ${m.color}"></div>
      <div class="event-card-body">
        <div class="event-card-top">
          <div style="min-width: 0; flex: 1;">
            <h4 class="event-card-title" style="--mcolor: ${m.color};">
              ${escapeHtml(e.title)}<span class="event-card-ministry-inline">${escapeHtml(mLabel)}</span>
            </h4>
          </div>
          <div class="event-card-actions">
            ${canEdit() ? `
              <button data-edit-id="${eId}" data-is-recurring="${e.isRecurring ? '1' : '0'}" data-card-date="${dateStr}" title="Editar">
                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
              ${isConfirming
                ? `<button class="delete-confirm" data-confirm-delete-id="${eId}" data-is-recurring="${e.isRecurring ? '1' : '0'}">Confirmar</button>`
                : `<button class="delete-btn" data-delete-id="${eId}" title="${e.isRecurring ? 'Cancelar este recorrente' : 'Excluir'}">
                    <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>`
              }
            ` : ''}
          </div>
        </div>
        <div class="event-meta">
          ${e.time ? `<span class="meta-item"><svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><strong>${escapeHtml(formatTime(e.time))}</strong></span>` : ""}
        </div>
        ${renderEventDetails(e, isEmpty)}
        ${e.notes ? `<div class="event-notes">${escapeHtml(e.notes)}</div>` : ""}
        ${e.flyer ? `
          <div class="event-flyer">
            <img class="event-flyer-img" src="${e.flyer}" alt="Flyer" data-flyer-card-view title="Ver flyer">
            <div class="event-flyer-actions">
              <button type="button" data-flyer-card-view title="Ver flyer">
                <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                Ver flyer
              </button>
              <button type="button" data-flyer-card-download title="Baixar flyer">
                <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              </button>
            </div>
          </div>` : ""}
      </div>
    </div>`;
}

function findEventByCard(id, isRec, dateStr) {
  if (isRec) {
    return getEventsForDate(dateStr).find(x => x.slotId === id);
  }
  return state.manualEvents.find(x => x.id === id);
}

function bindEventCardHandlers(rootEl) {
  if (!rootEl) return;

  // Card inteiro abre edição
  rootEl.querySelectorAll("[data-card-id]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.cardId;
      const isRec = el.dataset.cardIsRecurring === '1';
      const dateStr = el.dataset.cardDate;
      const ev = findEventByCard(id, isRec, dateStr);
      if (ev) {
        state.editingEvent = { ...ev, mode: "edit" };
        renderEventModal();
      }
    });
  });

  rootEl.querySelectorAll("[data-edit-id]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = el.dataset.editId;
      const isRec = el.dataset.isRecurring === '1';
      const dateStr = el.dataset.cardDate;
      const ev = findEventByCard(id, isRec, dateStr);
      if (ev) {
        state.editingEvent = { ...ev, mode: "edit" };
        renderEventModal();
      }
    });
  });

  rootEl.querySelectorAll("[data-delete-id]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      confirmingDelete = el.dataset.deleteId;
      render();
      setTimeout(() => {
        if (confirmingDelete === el.dataset.deleteId) {
          confirmingDelete = null;
          render();
        }
      }, 4000);
    });
  });

  rootEl.querySelectorAll("[data-confirm-delete-id]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = el.dataset.confirmDeleteId;
      const isRec = el.dataset.isRecurring === '1';
      confirmingDelete = null;
      if (isRec) cancelRecurring(id);
      else deleteManualEvent(id);
    });
  });

  // Flyer no card — visualizar (lightbox) e baixar. stopPropagation para não
  // disparar o clique do card (que abriria a edição).
  const flyerEventFromCard = (el) => {
    const card = el.closest("[data-card-id]");
    if (!card) return null;
    return findEventByCard(card.dataset.cardId, card.dataset.cardIsRecurring === '1', card.dataset.cardDate);
  };
  rootEl.querySelectorAll("[data-flyer-card-view]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const ev = flyerEventFromCard(el);
      if (ev && ev.flyer) openImageLightbox(ev.flyer, ev.title || "Flyer", slugFilename(ev.title || "evento", "flyer"));
    });
  });
  rootEl.querySelectorAll("[data-flyer-card-download]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const ev = flyerEventFromCard(el);
      if (ev && ev.flyer) downloadDataUrl(ev.flyer, slugFilename(ev.title || "evento", "flyer"));
    });
  });
}

// Renderiza o nome do(a) pregador(a)/professor(a) sempre em chip navy.
// Para convidados(as) acrescenta o sufixo dourado " · ✦ convidado(a)".
function personChipHtml(name, isGuest) {
  if (isGuest) {
    return `<span class="person-chip guest">${escapeHtml(name)} <span class="person-chip-suffix">· ✦ convidado(a)</span></span>`;
  }
  return `<span class="person-chip">${escapeHtml(name)}</span>`;
}

function renderEventDetails(e, isEmpty) {
  const fields = e.editableFields || (e.isRecurring ? [] : ["preacher", "professor", "lesson", "location"]);
  const parts = [];
  const askPerson = !ministryNoPreacher(e.ministry);   // false = tipo não pede pregador(a)/professor(a)

  // Pregador
  if (e.isRecurring ? fields.includes("preacher") : (e.preacher || !e.isRecurring)) {
    if (e.preacher) {
      const isGuest = lookupGuestStatus(e.preacher, e.preacherIsGuest);
      parts.push(`<div class="event-detail" title="Palavra">
        ${partIconSvg("preacher", "icon-sm event-detail-icon")}
        <span>${personChipHtml(e.preacher, isGuest)}</span>
      </div>`);
    } else if (e.isRecurring && fields.includes("preacher") && askPerson) {
      parts.push(`<div class="event-detail event-detail-empty">
        <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        Pregador(a) a definir
      </div>`);
    }
  }
  // Professor
  if (fields.includes("professor")) {
    if (e.professor) {
      const isGuest = lookupGuestStatus(e.professor, e.professorIsGuest);
      parts.push(`<div class="event-detail">
        <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
        <span><strong>Professor(a):</strong> ${personChipHtml(e.professor, isGuest)}</span>
      </div>`);
    } else if (e.isRecurring && askPerson) {
      parts.push(`<div class="event-detail event-detail-empty">
        <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
        Professor(a) a definir
      </div>`);
    }
  }
  // Lição
  if (fields.includes("lesson")) {
    if (e.lesson) {
      parts.push(`<div class="event-detail">
        <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <span><strong>Lição:</strong> ${escapeHtml(e.lesson)}</span>
      </div>`);
    } else if (e.isRecurring && askPerson) {
      parts.push(`<div class="event-detail event-detail-empty">
        <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        Lição a definir
      </div>`);
    }
  }
  // Participações (Cantor(a)/Banda, Outros…)
  for (const p of getParts(e)) {
    const k = partKind(p.kind);
    parts.push(`<div class="event-detail event-detail-part" title="${escapeHtml(k.label)}">
      ${partIconSvg(k.id, "icon-sm event-detail-icon")}
      <span class="event-detail-part-body">${personChipHtml(p.name, lookupGuestStatus(p.name))}</span>
    </div>`);
  }
  // Local
  if (e.location) {
    parts.push(`<div class="event-detail">
      <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      ${escapeHtml(e.location)}
    </div>`);
  } else if (e.isRecurring && fields.includes("location") && !ministryNoLocation(e.ministry)) {
    parts.push(`<div class="event-detail event-detail-empty">
      <svg class="icon-sm event-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      Local a definir
    </div>`);
  }
  return parts.join("");
}

// Botão/etiqueta "Pede pregador(a)" ⇄ "Sem pregador(a)" na aba Tipos de Eventos
function noPreacherToggleHtml(key) {
  const on = ministryNoPreacher(key);
  const style = on
    ? "background: var(--navy-deep); color: var(--gold-light); border: 1px solid var(--navy-deep);"
    : "background: transparent; color: var(--muted); border: 1px dashed var(--muted);";
  const label = on ? "Sem pregador(a)" : "Pede pregador(a)";
  if (!isAdminUser()) {
    return on ? `<span style="font-size: 11px; padding: 3px 8px; border-radius: 999px; white-space: nowrap; ${style}">${label}</span>` : "";
  }
  return `<button type="button" data-toggle-nopreacher="${escapeHtml(key)}" title="${on ? "Clique para voltar a pedir pregador(a)" : "Clique se este tipo de evento não tem pregador(a)/professor(a)"}"
    style="font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; cursor: pointer; white-space: nowrap; ${style}">${on ? "✓ " : ""}${label}</button>`;
}

// Botão/etiqueta "Pede local" ⇄ "Sem local" na aba Tipos de Eventos
function noLocationToggleHtml(key) {
  const on = ministryNoLocation(key);
  const style = on
    ? "background: var(--navy-deep); color: var(--gold-light); border: 1px solid var(--navy-deep);"
    : "background: transparent; color: var(--muted); border: 1px dashed var(--muted);";
  const label = on ? "Sem local" : "Pede local";
  if (!isAdminUser()) {
    return on ? `<span style="font-size: 11px; padding: 3px 8px; border-radius: 999px; white-space: nowrap; ${style}">${label}</span>` : "";
  }
  return `<button type="button" data-toggle-nolocation="${escapeHtml(key)}" title="${on ? "Clique para voltar a pedir local" : "Clique se este tipo de evento não precisa de local"}"
    style="font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; cursor: pointer; white-space: nowrap; ${style}">${on ? "✓ " : ""}${label}</button>`;
}
// As duas etiquetas juntas (pregador + local)
function ministryOptionTogglesHtml(key) {
  return `<span style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">${noPreacherToggleHtml(key)}${noLocationToggleHtml(key)}</span>`;
}

// ────────────────────────────────────────────────────────────────────────────
// MODAL: Configurações
// ────────────────────────────────────────────────────────────────────────────
let editingItem = null; // { type: "people"|"locations", value: "Nome antigo" } — para edição inline

function renderSettingsModal() {
  const container = $("#settings-modal-container");
  if (!container) return;
  if (!state.showSettings) {
    container.innerHTML = "";
    editingItem = null;
    return;
  }

  const tab = state.settingsTab;
  let bodyHtml = "";

  if (tab === "people") {
    const items = state.people;
    bodyHtml = `
      <p class="settings-hint">Cadastre aqui as pessoas e bandas que participam dos eventos: pregadores(as), professores(as), cantores(as), bandas e outros. Quem está nessa lista aparece como opção ao preencher eventos. Marque <strong>"Convidado(a)"</strong> em quem <strong>não é membro da Advec ${escapeHtml(CFG.shortName)}</strong> — o nome aparecerá destacado em dourado no calendário.</p>
      <div class="settings-list">
        ${items.length === 0
          ? `<div class="settings-empty">Ninguém cadastrado ainda. Use o campo abaixo para adicionar.</div>`
          : items.map(p => personItemHtml(p)).join("")
        }
      </div>
      <div class="settings-add-row">
        <input id="settings-new-person" type="text" placeholder="Ex: Pr. Márcio Nascimento ou Banda Vitória" autocomplete="off">
        <label class="field-checkbox" style="margin: 0; padding: 0 4px;">
          <input id="settings-new-person-guest" type="checkbox">
          <span>Convidado(a)</span>
        </label>
        <button id="settings-add-person" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
          Adicionar
        </button>
      </div>
    `;
  } else if (tab === "locations") {
    const items = state.locations;
    bodyHtml = `
      <p class="settings-hint">Lista de locais usada no formulário de evento e no filtro de busca por local.</p>
      <div class="settings-list">
        ${items.length === 0
          ? `<div class="settings-empty">Nenhum local cadastrado.</div>`
          : items.map(l => settingsItemHtml("locations", l)).join("")
        }
      </div>
      <div class="settings-add-row">
        <input id="settings-new-location" type="text" placeholder="Ex: Advec Águas Claras" autocomplete="off">
        <button id="settings-add-location" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
          Adicionar
        </button>
      </div>
    `;
  } else if (tab === "ministries") {
    // Renomeie esta variável local pra não conflitar com 'editingItem' usado em outras abas
    const editingCustomKey = isAdminUser() && editingItem && editingItem.type === "customMinistry" ? editingItem.value : null;

    // Lista de tipos FIXOS (com possibilidade de rename pelo admin)
    const fixedItems = Object.entries(MINISTRIES).map(([key, m]) => {
      const currentLabel = getMinistryLabel(key);
      const isRenamed = !!state.ministryLabels[key];
      const isEditing = isAdminUser() && editingItem && editingItem.type === "ministries" && editingItem.value === key;
      if (isEditing) {
        return `
          <div class="settings-item">
            <span class="settings-color-dot" style="background: ${m.color}"></span>
            <input type="text" class="settings-item-input" data-edit-input-key="${key}" value="${escapeHtml(currentLabel)}" autocomplete="off">
            <div class="settings-item-actions">
              <button class="settings-icon-btn primary" data-save-ministry="${key}" title="Salvar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
              </button>
              <button class="settings-icon-btn" data-cancel-edit title="Cancelar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
          </div>`;
      }
      return `
        <div class="settings-item">
          <span class="settings-color-dot" style="background: ${m.color}"></span>
          <span class="settings-item-name">${escapeHtml(currentLabel)}${isRenamed ? ' <em style="color: var(--muted); font-size: 11px;">(renomeado)</em>' : ''}</span>
          ${ministryOptionTogglesHtml(key)}
          <div class="settings-item-actions">
            ${isAdminUser() ? `<button class="settings-icon-btn" data-edit-ministry="${key}" title="Renomear">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            </button>
            ${isRenamed ? `<button class="settings-icon-btn danger" data-reset-ministry="${key}" title="Voltar ao padrão">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            </button>` : ''}` : ''}
          </div>
        </div>`;
    }).join("");

    // Lista de tipos PERSONALIZADOS (criados pelo admin)
    const customEntries = Object.entries(state.customMinistries || {})
      .sort(([, a], [, b]) => String(a.label).localeCompare(String(b.label), "pt-BR"));
    const customItems = customEntries.length === 0
      ? `<div class="settings-empty">Nenhum tipo personalizado cadastrado. Use o formulário abaixo para criar.</div>`
      : customEntries.map(([key, m]) => {
          const isEditing = editingCustomKey === key;
          if (isEditing) {
            return `
              <div class="settings-item" style="flex-wrap: wrap; gap: 8px;">
                ${colorPalettePicker(`cm-bg-${key}`, m.color, "Fundo")}
                ${colorPalettePicker(`cm-tx-${key}`, m.text,  "Letra")}
                <input type="text" class="settings-item-input" data-edit-cm-label="${key}" value="${escapeHtml(m.label)}" autocomplete="off" style="flex: 1; min-width: 140px;">
                <div class="settings-item-actions">
                  <button class="settings-icon-btn primary" data-save-cm="${key}" title="Salvar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                  </button>
                  <button class="settings-icon-btn" data-cancel-edit title="Cancelar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                  </button>
                </div>
              </div>`;
          }
          return `
            <div class="settings-item">
              <span class="settings-color-dot" style="background: ${m.color}; border: 2px solid ${m.text}"></span>
              <span class="settings-item-name">${escapeHtml(m.label)} <em style="color: var(--muted); font-size: 11px;">(personalizado)</em></span>
              ${ministryOptionTogglesHtml(key)}
              <div class="settings-item-actions">
                <button class="settings-icon-btn" data-edit-cm="${key}" title="Editar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                </button>
                <button class="settings-icon-btn danger" data-delete-cm="${key}" title="Excluir">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
            </div>`;
        }).join("");

    const addCustomForm = isAdminUser() ? `
      <div class="settings-add-row" style="flex-wrap: wrap; gap: 8px; align-items: center;">
        <input id="settings-new-cm-label" type="text" placeholder="Ex: Vigília de Oração" autocomplete="off" style="flex: 1; min-width: 180px;">
        ${colorPalettePicker("new-cm-bg", "#C9A14A", "Fundo")}
        ${colorPalettePicker("new-cm-tx", "#0B3A5B", "Letra")}
        <button id="settings-add-cm" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
          Adicionar tipo
        </button>
      </div>
    ` : "";

    bodyHtml = `
      <p class="settings-hint">Lista dos <strong>tipos fixos</strong> (cores da legenda oficial — só renomear) e dos <strong>tipos personalizados</strong> (admin cria com nome e cor à escolha).${isAdminUser() ? "" : "<br><strong>Apenas administradores podem alterar.</strong>"}</p>
      ${isAdminUser() ? `<p class="settings-hint" style="margin-top: 4px;">Clique em <strong>"Pede pregador(a)"</strong> para marcar um tipo como <strong>"Sem pregador(a)"</strong>: os eventos dele deixam de mostrar "Pregador(a) a definir", "Professor(a) a definir" e "Lição a definir". Se alguém preencher um nome mesmo assim, ele aparece normalmente. Da mesma forma, <strong>"Pede local"</strong> ⇄ <strong>"Sem local"</strong> esconde o "Local a definir".</p>` : ""}

      <div style="margin-top: 8px;">
        <div style="font-size: 12px; font-weight: 700; color: var(--muted); letter-spacing: .5px; text-transform: uppercase; margin-bottom: 6px;">Tipos fixos</div>
        <div class="settings-list">${fixedItems}</div>
      </div>

      <div style="margin-top: 16px;">
        <div style="font-size: 12px; font-weight: 700; color: var(--muted); letter-spacing: .5px; text-transform: uppercase; margin-bottom: 6px;">Tipos personalizados</div>
        <div class="settings-list">${customItems}</div>
        ${addCustomForm}
      </div>
    `;
  } else if (tab === "periods") {
    // Aba "Períodos Especiais" — editor+admin
    const editingPeriodId = editingItem && editingItem.type === "specialPeriod" ? editingItem.value : null;

    const periodItems = state.specialPeriods.length === 0
      ? `<div class="settings-empty">Nenhum período cadastrado. Use o formulário abaixo (ex: Semana de Jejum, Conferência, etc.).</div>`
      : state.specialPeriods.map(p => {
          const isEditing = editingPeriodId === p.id;
          if (isEditing) {
            return `
              <div class="settings-item" style="flex-wrap: wrap; gap: 6px;">
                <span class="settings-color-dot" style="background: #C9A14A; border: 2px solid #0B3A5B;"></span>
                <input type="text" class="settings-item-input" data-edit-sp-name="${p.id}" value="${escapeHtml(p.name)}" placeholder="Nome do evento" style="flex: 1; min-width: 140px;">
                <input type="date" class="settings-item-input" data-edit-sp-start="${p.id}" value="${escapeHtml(p.startDate)}" style="max-width: 145px;">
                <input type="date" class="settings-item-input" data-edit-sp-end="${p.id}"   value="${escapeHtml(p.endDate)}"   style="max-width: 145px;">
                <div class="settings-item-actions">
                  <button class="settings-icon-btn primary" data-save-sp="${p.id}" title="Salvar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                  </button>
                  <button class="settings-icon-btn" data-cancel-edit title="Cancelar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                  </button>
                </div>
              </div>`;
          }
          const fmtRange = (() => {
            const a = parseDate(p.startDate);
            const b = parseDate(p.endDate);
            const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
            return p.startDate === p.endDate ? fmt(a) : `${fmt(a)} a ${fmt(b)}`;
          })();
          return `
            <div class="settings-item">
              <span class="settings-color-dot" style="background: #C9A14A; border: 2px solid #0B3A5B;"></span>
              <span class="settings-item-name">
                <strong>${escapeHtml(p.name)}</strong>
                <em style="color: var(--muted); font-size: 12px; margin-left: 6px;">${escapeHtml(fmtRange)}</em>
              </span>
              <div class="settings-item-actions">
                ${canEdit() ? `<button class="settings-icon-btn" data-edit-sp="${p.id}" title="Editar">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                </button>
                <button class="settings-icon-btn danger" data-delete-sp="${p.id}" title="Excluir">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>` : ''}
              </div>
            </div>`;
        }).join("");

    // Sugere segunda-feira da semana atual como default
    const todayStr = formatDate(new Date());
    const addPeriodForm = canEdit() ? `
      <div class="settings-add-row" style="flex-wrap: wrap; gap: 8px; align-items: center;">
        <input id="settings-new-sp-name" type="text" placeholder="Ex: Semana de Jejum e Oração" autocomplete="off" style="flex: 1; min-width: 180px;">
        <label style="display:flex; align-items:center; gap:4px; font-size:12px; color:var(--muted);">
          De
          <input id="settings-new-sp-start" type="date" value="${todayStr}" style="max-width: 145px;">
        </label>
        <label style="display:flex; align-items:center; gap:4px; font-size:12px; color:var(--muted);">
          Até
          <input id="settings-new-sp-end" type="date" value="${todayStr}" style="max-width: 145px;">
        </label>
        <button id="settings-add-sp" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
          Adicionar período
        </button>
      </div>
    ` : "";

    bodyHtml = `
      <p class="settings-hint">Cadastre <strong>períodos especiais</strong> (Semana de Jejum, Conferência, eventos de vários dias). Eles aparecem como uma faixa <strong style="background:#C9A14A; color:#0B3A5B; padding: 0 6px; border-radius: 4px;">dourada com texto azul</strong> abaixo dos eventos nos dias do intervalo, no calendário e no PDF da Programação Semanal.</p>
      <div class="settings-list">${periodItems}</div>
      ${addPeriodForm}
    `;
  } else if (tab === "notices") {
    // Mês atual sendo visualizado por padrão (mas dropdown para escolher outros)
    const currentY = state.viewYear;
    const currentM = state.viewMonth;
    const currentKey = monthKey(currentY, currentM);
    const notice = state.monthlyNotices[currentKey] || {};
    // Lista dos próximos 18 meses + 6 anteriores para o dropdown
    const monthOptions = [];
    const baseDate = new Date(currentY, currentM, 1);
    for (let offset = -6; offset <= 18; offset++) {
      const d = new Date(baseDate);
      d.setMonth(d.getMonth() + offset);
      const k = monthKey(d.getFullYear(), d.getMonth());
      const label = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
      monthOptions.push(`<option value="${k}" ${k === currentKey ? "selected" : ""}>${escapeHtml(label.charAt(0).toUpperCase() + label.slice(1))}</option>`);
    }
    bodyHtml = `
      <p class="settings-hint">Cadastre aqui os <strong>avisos do mês</strong> que aparecem na "Programação Semanal" impressa. Esses textos mudam todo mês e são reaproveitados em todas as semanas dentro do mês.</p>
      <div class="field">
        <label class="field-label" for="notices-month-select">Mês</label>
        <select id="notices-month-select" class="select">${monthOptions.join("")}</select>
      </div>
      <div class="field">
        <label class="field-label" for="notices-reading">Leitura Bíblica do mês</label>
        <input id="notices-reading" class="input" type="text" value="${escapeHtml(notice.biblicalReading || "")}" placeholder="Ex: Ezequiel 21 ao 48 e Salmos 101 ao 110">
      </div>
      <div class="field">
        <label class="field-label" for="notices-prayer">Motivos de Oração</label>
        <input id="notices-prayer" class="input" type="text" value="${escapeHtml(notice.prayerMotives || "")}" placeholder="Ex: Você e sua família / Projetos Advec / Brasil, EUA e Portugal">
      </div>
      <div class="field">
        <label class="field-label" for="notices-verse">Versículo do mês</label>
        <textarea id="notices-verse" class="textarea" placeholder="Texto completo do versículo">${escapeHtml(notice.monthVerse || "")}</textarea>
      </div>
      <div class="field">
        <label class="field-label" for="notices-verse-ref">Referência do versículo</label>
        <input id="notices-verse-ref" class="input" type="text" value="${escapeHtml(notice.verseReference || "")}" placeholder="Ex: Salmo 103:1-2">
      </div>
      <div class="settings-add-row" style="justify-content: flex-end;">
        <button id="settings-save-notice" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          Salvar avisos
        </button>
      </div>
    `;
  } else if (tab === "users") {
    const users = state.users || [];
    bodyHtml = `
      <p class="settings-hint">Gerencie quem pode acessar a agenda. Aprovados podem entrar; usuários <strong>pending</strong> ficam bloqueados até você definir um papel.</p>
      <div class="settings-list">
        ${users.length === 0
          ? `<div class="settings-empty">Nenhum usuário ainda. Outras pessoas aparecerão aqui após o primeiro login.</div>`
          : users.sort((a,b) => {
              // pending primeiro, depois admin, editor, viewer
              const ord = { pending: 0, admin: 1, editor: 2, viewer: 3 };
              return (ord[a.role] ?? 9) - (ord[b.role] ?? 9);
            }).map(u => userItemHtml(u)).join("")
        }
      </div>
    `;
  } else if (tab === "recurring" && isAdminUser()) {
    const hojeStr = formatDate(new Date());
    const rules = getRecurringRules();

    // Situação de cada culto que pode mudar de dia
    const statusItems = MOVABLE_RECURRING.map(m => {
      const eff = effectiveDowFor(m.templateId, m.nativeDow, hojeStr);
      const futuras = rules
        .filter(r => r.templateId === m.templateId && r.from > hojeStr)
        .sort((a, b) => String(a.from).localeCompare(String(b.from)))
        .map(r => {
          const txt = (r.weekday === null || r.weekday === undefined)
            ? "<strong>deixa de acontecer</strong>"
            : `passa a ser <strong>${dowPhrase(r.weekday, m.monthly)}</strong>`;
          return `<div class="settings-hint" style="margin: 2px 0 0;">→ a partir de ${brDate(r.from)}, ${txt}</div>`;
        }).join("");
      const hoje = eff < 0
        ? "<strong>não acontece mais</strong>"
        : `<strong>${dowPhrase(eff, m.monthly)}</strong>`;
      return `
        <div class="settings-item" style="align-items: flex-start;">
          <div style="flex: 1; min-width: 0;">
            <span class="settings-item-name">${escapeHtml(m.label)}</span>
            <div class="settings-hint" style="margin: 2px 0 0;">Hoje: ${hoje}</div>
            ${(CFG.schedule.hints || []).filter(h => h.templateId === m.templateId && hojeStr < h.before).map(h => `<div class="settings-hint" style="margin: 2px 0 0;">→ ${h.html({ dowPhrase })}</div>`).join("")}
            ${futuras}
          </div>
        </div>`;
    }).join("");

    // Lista de mudanças cadastradas (com botão de desfazer)
    const rulesList = rules.length === 0
      ? `<div class="settings-empty">Nenhuma mudança cadastrada — cada culto segue o dia original.</div>`
      : [...rules]
          .sort((a, b) => String(a.from).localeCompare(String(b.from)))
          .map(r => {
            const m = MOVABLE_RECURRING.find(x => x.templateId === r.templateId);
            const label = m ? m.label : r.templateId;
            const desc = (r.weekday === null || r.weekday === undefined)
              ? "<strong>encerrado</strong>"
              : `passa a ser <strong>${dowPhrase(r.weekday, m && m.monthly)}</strong>`;
            const futura = String(r.from) > hojeStr;
            return `
              <div class="settings-item">
                <span class="settings-item-name">
                  ${escapeHtml(label)} — ${desc}
                  <em style="color: var(--muted); font-size: 12px;">· a partir de ${brDate(r.from)}${futura ? " (ainda não começou)" : ""}</em>
                </span>
                <div class="settings-item-actions">
                  <button class="settings-icon-btn danger" data-delete-rrule="${escapeHtml(String(r.id || ""))}" title="Desfazer esta mudança">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </div>`;
          }).join("");

    const cultoOptions = MOVABLE_RECURRING
      .map(m => `<option value="${m.templateId}">${escapeHtml(m.label)}</option>`).join("");
    const primeiroMonthly = !!(MOVABLE_RECURRING[0] && MOVABLE_RECURRING[0].monthly);
    const dowOptions = [1, 2, 3, 4, 5, 6, 0]
      .map(d => `<option value="${d}">${dowPhrase(d, primeiroMonthly).replace(/^./, c => c.toUpperCase())}</option>`).join("");

    bodyHtml = `
      <p class="settings-hint">
        Muda o <strong>dia da semana</strong> de um culto fixo de uma vez só, a partir da data que você escolher — sem precisar abrir dia por dia.
        Também dá para <strong>encerrar</strong> um culto fixo (ele deixa de aparecer da data em diante). Disponível apenas para administradores.
      </p>

      <div style="margin: 12px 0 18px; padding: 12px 14px; border: 1px solid var(--gold); border-radius: 12px; background: var(--paper);">
        <p class="settings-hint" style="margin: 0;">
          🛡️ <strong>Nada é apagado.</strong> A mudança vale só da data escolhida em diante: todas as semanas anteriores continuam
          exatamente como estão (pregadores, observações, cancelamentos). Qualquer mudança pode ser <strong>desfeita</strong> na lista abaixo,
          e tudo volta como era.
        </p>
      </div>

      <h4 style="margin: 0 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">Como está hoje</h4>
      <div class="settings-list">${statusItems}</div>
      <p class="settings-hint" style="margin-top: 6px;"><em>${CFG.schedule.description || ""}</em></p>

      <h4 style="margin: 20px 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">Nova mudança</h4>
      <div class="header-config-grid">
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="rr-template">Culto fixo</label>
            <select id="rr-template" class="select">${cultoOptions}</select>
          </div>
          <div class="field">
            <label class="field-label" for="rr-action">O que fazer</label>
            <select id="rr-action" class="select">
              <option value="move">Passar para outro dia da semana</option>
              <option value="end">Encerrar (não acontece mais)</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="rr-weekday">Novo dia</label>
            <select id="rr-weekday" class="select">${dowOptions}</select>
            <span class="settings-hint" id="rr-weekday-hint" style="margin: 4px 0 0;"></span>
          </div>
          <div class="field">
            <label class="field-label" for="rr-from">A partir de (inclusive)</label>
            <input id="rr-from" class="input" type="date" value="${hojeStr}">
          </div>
        </div>
        <label class="field-checkbox" style="align-items: flex-start; margin-top: 2px;">
          <input id="rr-transfer" type="checkbox" checked>
          <span>Levar junto o que já está escalado<br>
            <span style="font-size: 12px; color: var(--muted);">Copia pregador(a), lição, local, observações e flyer das próximas ocorrências do dia antigo para as datas do dia novo. Não apaga nem sobrescreve nada.</span>
          </span>
        </label>
      </div>
      <div class="settings-add-row" style="justify-content: flex-end;">
        <button id="rr-apply-btn" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          Aplicar mudança
        </button>
      </div>

      <h4 style="margin: 20px 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">Mudanças cadastradas</h4>
      <div class="settings-list">${rulesList}</div>
      <p class="settings-hint" style="margin-top: 6px;">
        Desfazer uma mudança (🗑) faz o culto voltar a seguir a regra anterior — nenhuma escala é perdida no caminho.
      </p>
    `;
  } else if (tab === "series" && isAdminUser()) {
    const hojeStr = formatDate(new Date());
    const series = getRecurringSeries();
    const allMin = getAllMinistries();
    const editing = state.seriesEditingId ? series.find(x => x.id === state.seriesEditingId) : null;
    const f = editing || {
      title: "", time: "20:00", ministry: "CULTOS", location: CFG.defaultLocation, preacher: "", notes: "",
      freq: "weekly", interval: 2, weekday: 3, nth: 1, start: hojeStr, end: "",
    };
    const freqValue = f.freq === "monthly" ? "monthly" : ("weekly" + Math.max(1, Number(f.interval || 1)));

    const minOptions = Object.entries(allMin)
      .map(([k, m]) => `<option value="${escapeHtml(k)}" ${k === f.ministry ? "selected" : ""}>${escapeHtml(m.label)}</option>`).join("");
    const dowOptions = [1, 2, 3, 4, 5, 6, 0]
      .map(d => `<option value="${d}" ${Number(f.weekday) === d ? "selected" : ""}>${DAY_NAMES_MED[d]}</option>`).join("");
    const nthOptions = [[1, "1ª"], [2, "2ª"], [3, "3ª"], [4, "4ª"], [-1, "Última"]]
      .map(([v, l]) => `<option value="${v}" ${Number(f.nth || 1) === v ? "selected" : ""}>${l}</option>`).join("");

    const list = series.length === 0
      ? `<div class="settings-empty">Nenhum evento recorrente criado ainda. Preencha o formulário acima para criar o primeiro.</div>`
      : [...series]
          .sort((a, b) => String(a.title).localeCompare(String(b.title), "pt-BR"))
          .map(sr => {
            const m = allMin[sr.ministry];
            const prox = seriesNextDates(sr, hojeStr, 1)[0];
            const status = sr.end && sr.end < hojeStr
              ? `<strong>encerrado</strong> em ${brDate(sr.end)}`
              : (prox ? `próxima: <strong>${brDate(prox)}</strong>` : "sem datas futuras");
            return `
              <div class="settings-item" style="align-items: flex-start; ${sr.id === state.seriesEditingId ? "outline: 2px solid var(--gold); outline-offset: -2px;" : ""}">
                <span style="width: 10px; height: 10px; border-radius: 50%; margin-top: 6px; flex-shrink: 0; background: ${m ? m.color : "#999"};"></span>
                <div style="flex: 1; min-width: 0;">
                  <span class="settings-item-name">${escapeHtml(sr.title)} <em style="color: var(--muted); font-size: 12px;">· ${formatTime(sr.time)}</em></span>
                  <div class="settings-hint" style="margin: 2px 0 0;">${seriesPhrase(sr)} · desde ${brDate(sr.start)}${sr.end ? ` até ${brDate(sr.end)}` : ""} · ${status}</div>
                </div>
                <div class="settings-item-actions">
                  <button class="settings-icon-btn" data-edit-series="${escapeHtml(sr.id)}" title="Editar / encerrar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  </button>
                  <button class="settings-icon-btn danger" data-delete-series="${escapeHtml(sr.id)}" title="Excluir">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </div>`;
          }).join("");

    bodyHtml = `
      <p class="settings-hint">
        Cria um evento que se repete sozinho no calendário — toda semana, a cada 2 semanas (quarta sim, quarta não) ou uma vez por mês.
        Depois de criado, cada data funciona como um culto fixo: dá para escalar pregador(a), trocar o local, pôr flyer ou cancelar um dia avulso.
      </p>

      <h4 style="margin: 16px 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">${editing ? "Editar evento recorrente" : "Novo evento recorrente"}</h4>
      <div class="header-config-grid">
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="sr-title">Nome do evento</label>
            <input id="sr-title" class="input" type="text" maxlength="80" placeholder="Ex.: Reunião de Oração" value="${escapeHtml(f.title || "")}">
          </div>
          <div class="field">
            <label class="field-label" for="sr-ministry">Tipo de evento</label>
            <select id="sr-ministry" class="select">${minOptions}</select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="sr-freq">Repetir</label>
            <select id="sr-freq" class="select">
              <option value="weekly1" ${freqValue === "weekly1" ? "selected" : ""}>Toda semana</option>
              <option value="weekly2" ${freqValue === "weekly2" ? "selected" : ""}>A cada 2 semanas (quinzenal)</option>
              <option value="weekly3" ${freqValue === "weekly3" ? "selected" : ""}>A cada 3 semanas</option>
              <option value="weekly4" ${freqValue === "weekly4" ? "selected" : ""}>A cada 4 semanas</option>
              <option value="monthly" ${freqValue === "monthly" ? "selected" : ""}>Uma vez por mês</option>
            </select>
          </div>
          <div class="field-row" style="gap: 8px;">
            <div class="field" id="sr-nth-wrap" style="${freqValue === "monthly" ? "" : "display:none;"}">
              <label class="field-label" for="sr-nth">Qual</label>
              <select id="sr-nth" class="select">${nthOptions}</select>
            </div>
            <div class="field" style="${freqValue === "monthly" ? "" : "grid-column: 1 / -1;"}" id="sr-weekday-wrap">
              <label class="field-label" for="sr-weekday">Dia da semana</label>
              <select id="sr-weekday" class="select">${dowOptions}</select>
            </div>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="sr-start">Começa em</label>
            <input id="sr-start" class="input" type="date" value="${escapeHtml(f.start || hojeStr)}">
            <span class="settings-hint" style="margin: 4px 0 0;" id="sr-start-hint"></span>
          </div>
          <div class="field">
            <label class="field-label" for="sr-end">Termina em (opcional)</label>
            <input id="sr-end" class="input" type="date" value="${escapeHtml(f.end || "")}">
            <span class="settings-hint" style="margin: 4px 0 0;">Em branco = sem data para acabar. Para encerrar, informe o último dia.</span>
          </div>
        </div>
        <div class="field-row">
          <div class="field-row" style="gap: 8px;">
            <div class="field">
              <label class="field-label" for="sr-time">Horário</label>
              <input id="sr-time" class="input" type="time" value="${escapeHtml(f.time || "20:00")}">
            </div>
            <div class="field">
              <label class="field-label" for="sr-location">Local padrão</label>
              <input id="sr-location" class="input" type="text" list="locations-list" value="${escapeHtml(f.location || "")}">
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="sr-preacher">Pregador(a) padrão (opcional)</label>
            <input id="sr-preacher" class="input" type="text" list="people-list" placeholder="Deixe em branco para escalar data a data" value="${escapeHtml(f.preacher || "")}">
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="sr-notes">Observações padrão (opcional)</label>
          <textarea id="sr-notes" class="textarea" rows="3" placeholder="Aparecem em todas as datas. Ex.: GVV Misto - Líder: ... (Anfitriã: ...)">${escapeHtml(f.notes || "")}</textarea>
          <div class="settings-hint" style="margin: 4px 0 0;">Dá para ajustar numa data específica abrindo o evento naquele dia.</div>
        </div>
        <div style="padding: 10px 14px; border: 1px solid var(--gold); border-radius: 12px; background: var(--paper);">
          <div class="settings-hint" style="margin: 0;" id="sr-preview"></div>
        </div>
      </div>
      <div class="settings-add-row" style="justify-content: flex-end; gap: 8px;">
        ${editing ? `<button id="sr-cancel-btn" class="btn btn-ghost">Cancelar edição</button>` : ``}
        <button id="sr-save-btn" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          ${editing ? "Salvar alterações" : "Criar evento recorrente"}
        </button>
      </div>

      <h4 style="margin: 20px 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">Eventos recorrentes criados</h4>
      <div class="settings-list">${list}</div>
      <p class="settings-hint" style="margin-top: 6px;">
        Para mudar a frequência ou o dia sem mexer nas datas que já passaram, edite o evento: o sistema pergunta se deve
        manter o passado como está. Para parar de vez, preencha "Termina em".
      </p>
    `;
  } else if (tab === "backup") {
    bodyHtml = `
      <p class="settings-hint">
        Faça <strong>backup completo</strong> do banco de dados em formato JSON, ou restaure a agenda a partir de um backup anterior.
        Recomendamos exportar pelo menos <strong>uma vez por mês</strong> e antes de qualquer alteração grande. Guarde o arquivo em um Google Drive ou pasta segura.
      </p>

      <div style="margin-top: 12px; padding: 16px; border: 1px solid var(--gold); border-radius: 12px; background: var(--paper);">
        <h4 style="margin: 0 0 8px; font-family: 'Fraunces', serif; color: var(--navy-deep);">↓ Exportar backup</h4>
        <p class="settings-hint" style="margin: 0 0 12px;">
          Inclui: eventos, overrides, cancelamentos, pessoas, locais, tipos de evento, avisos do mês e usuários.
        </p>
        <button id="backup-export-btn" class="btn btn-primary">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Baixar backup (.json)
        </button>
      </div>

      <div style="margin-top: 20px; padding: 16px; border: 1px dashed #C77; border-radius: 12px; background: #FFF6F0;">
        <h4 style="margin: 0 0 8px; font-family: 'Fraunces', serif; color: #8B2A0E;">↑ Restaurar de um backup</h4>
        <p class="settings-hint" style="margin: 0 0 12px;">
          <strong>Por segurança, a coleção de usuários NÃO é restaurada</strong> — para evitar perder acessos atuais. Restaure só os dados da agenda.
        </p>

        <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px;">
          <label class="field-checkbox" style="align-items: flex-start;">
            <input type="radio" name="backup-mode" value="merge" checked>
            <span><strong>Mesclar</strong> <em style="color: var(--muted)">(seguro)</em><br>
              <span style="font-size: 12px; color: var(--muted)">Adiciona e atualiza registros do backup. <strong>Não deleta</strong> nada que já existe no banco.</span>
            </span>
          </label>
          <label class="field-checkbox" style="align-items: flex-start;">
            <input type="radio" name="backup-mode" value="replace">
            <span><strong>Substituir tudo</strong> <em style="color: #8B2A0E">(destrutivo)</em><br>
              <span style="font-size: 12px; color: var(--muted)">Deixa o banco <strong>idêntico</strong> ao backup. Apaga eventos/dados criados depois da exportação. Exige confirmação digitada.</span>
            </span>
          </label>
        </div>

        <div class="settings-add-row" style="align-items: center; gap: 12px;">
          <input id="backup-import-file" type="file" accept="application/json,.json" style="flex: 1; min-width: 0;">
          <button id="backup-import-btn" class="btn btn-primary" style="background: #8B2A0E; border-color: #8B2A0E;">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Importar
          </button>
        </div>
        <div id="backup-import-status" style="margin-top: 10px; font-size: 13px; color: var(--muted);"></div>
      </div>
    `;
  }

  // Botões de tabs — adiciona Users e Backup só para admin
  const tabsHtml = `
    <button class="settings-tab ${tab === 'people' ? 'active' : ''}" data-settings-tab="people">Participantes</button>
    <button class="settings-tab ${tab === 'locations' ? 'active' : ''}" data-settings-tab="locations">Locais</button>
    <button class="settings-tab ${tab === 'ministries' ? 'active' : ''}" data-settings-tab="ministries">Tipos de Eventos</button>
    <button class="settings-tab ${tab === 'periods' ? 'active' : ''}" data-settings-tab="periods">Períodos Especiais</button>
    <button class="settings-tab ${tab === 'notices' ? 'active' : ''}" data-settings-tab="notices">Avisos do Mês</button>
    ${isAdminUser() ? `<button class="settings-tab ${tab === 'users' ? 'active' : ''}" data-settings-tab="users">Usuários</button>` : ''}
    ${isAdminUser() ? `<button class="settings-tab ${tab === 'recurring' ? 'active' : ''}" data-settings-tab="recurring">Cultos Fixos</button>` : ''}
    ${isAdminUser() ? `<button class="settings-tab ${tab === 'series' ? 'active' : ''}" data-settings-tab="series">Eventos Recorrentes</button>` : ''}
    ${isAdminUser() ? `<button class="settings-tab ${tab === 'backup' ? 'active' : ''}" data-settings-tab="backup">Backup</button>` : ''}
  `;

  container.innerHTML = `
    <div class="overlay" data-close-settings>
      <div class="modal modal-lg" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div>
            <div class="modal-eyebrow">CONFIGURAÇÕES</div>
            <h3 class="modal-title">Gerenciar dados</h3>
          </div>
          <button class="modal-close" data-close-settings>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="settings-tabs" role="tablist">${tabsHtml}</div>
          ${bodyHtml}
        </div>
      </div>
    </div>
  `;

  bindSettingsHandlers();
}

function userItemHtml(u) {
  const isMe = u.uid === state.auth.user?.uid;
  const initials = (u.displayName || u.email || "U").split(" ").map(s => s[0]).filter(Boolean).slice(0,2).join("").toUpperCase();
  const roleColors = {
    admin: "background: #1B5E20; color: #FFFDF7;",
    editor: "background: var(--navy-deep); color: var(--gold-light);",
    viewer: "background: var(--muted); color: var(--paper);",
    pending: "background: #FFD600; color: #3D2F00;",
  };
  const roleBadge = `<span class="user-list-role-badge" style="${roleColors[u.role] || ''}">${escapeHtml(ROLE_LABELS[u.role] || u.role)}</span>`;

  return `
    <div class="settings-item" style="flex-wrap: wrap;">
      <div class="user-avatar" style="width:32px;height:32px;font-size:13px;">${escapeHtml(initials)}</div>
      <div style="flex:1; min-width: 0;">
        <div style="font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(u.displayName || u.email)} ${isMe ? '<em style="color: var(--gold); font-size:11px; font-weight: 700;">(você)</em>' : ''}</div>
        <div style="font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(u.email || "—")}</div>
      </div>
      ${roleBadge}
      <select class="user-gab-select" data-user-uid="${u.uid}" ${(u.role === 'admin' || u.role === 'pending') ? 'disabled' : ''} title="Acesso aos gabinetes pastorais" style="padding:6px 8px; border-radius: 7px; border: 1px solid var(--line); background: var(--paper); font-size: 12px;">
        ${u.role === 'admin'
          ? `<option selected>Gabinetes e Visitas: edita (admin)</option>`
          : `<option value="none" ${(u.gabinetes !== 'view' && u.gabinetes !== 'edit') ? 'selected' : ''}>Gabinetes e Visitas: não visualiza</option>
             <option value="view" ${u.gabinetes === 'view' ? 'selected' : ''}>Gabinetes e Visitas: visualiza</option>
             <option value="edit" ${u.gabinetes === 'edit' ? 'selected' : ''}>Gabinetes e Visitas: edita</option>`}
      </select>
      <select class="user-role-select" data-user-uid="${u.uid}" ${isMe ? 'disabled' : ''} style="padding:6px 8px; border-radius: 7px; border: 1px solid var(--line); background: var(--paper); font-size: 12px;">
        <option value="pending" ${u.role === 'pending' ? 'selected' : ''}>Pendente</option>
        <option value="viewer" ${u.role === 'viewer' ? 'selected' : ''}>Somente leitura</option>
        <option value="editor" ${u.role === 'editor' ? 'selected' : ''}>Editor</option>
        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrador</option>
      </select>
      <div class="settings-item-actions">
        <button class="settings-icon-btn danger" data-delete-user="${u.uid}" ${isMe ? 'disabled' : ''} title="Remover usuário">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
        </button>
      </div>
    </div>`;
}

function personItemHtml(person) {
  const isEditing = editingItem && editingItem.type === "people" && editingItem.value === person.name;
  if (isEditing) {
    return `
      <div class="settings-item">
        <input type="text" class="settings-item-input" data-edit-input-value="${escapeHtml(person.name)}" data-edit-input-type="people" value="${escapeHtml(person.name)}" autocomplete="off">
        <label class="field-checkbox" style="margin: 0; padding: 0 4px; font-size: 12px;">
          <input type="checkbox" data-edit-guest ${person.isGuest ? "checked" : ""}>
          <span>Convidado(a)</span>
        </label>
        <label class="field-checkbox" style="margin: 0; padding: 0 4px; font-size: 12px;">
          <input type="checkbox" data-edit-gab ${person.gabPastor ? "checked" : ""}>
          <span>Pastor(a) que atende gabinete</span>
        </label>
        <label class="field-checkbox" style="margin: 0; padding: 0 4px; font-size: 12px;">
          <input type="checkbox" data-edit-vis ${person.visPastor ? "checked" : ""}>
          <span>Pastor(a) que faz visitas</span>
        </label>
        <div class="settings-item-actions">
          <button class="settings-icon-btn primary" data-save-edit data-type="people" data-old="${escapeHtml(person.name)}" title="Salvar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          </button>
          <button class="settings-icon-btn" data-cancel-edit title="Cancelar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
      </div>`;
  }
  const guestBadge = person.isGuest
    ? `<span class="guest-tag" style="margin-left: 4px;">✦ convidado(a)</span>`
    : "";
  const gabBadge = person.gabPastor
    ? `<span class="guest-tag" style="margin-left: 4px; background: var(--navy); color: #fff;">Atende gabinete</span>`
    : "";
  const visBadge = person.visPastor
    ? `<span class="guest-tag" style="margin-left: 4px; background: #1F7A6B; color: #fff;">Faz visitas</span>`
    : "";
  const pinBadge = person.isPinned
    ? `<span class="pin-badge" title="Fixado no topo">📌</span>`
    : "";
  const pinBtnTitle = person.isPinned ? "Desafixar do topo" : "Fixar no topo";
  const pinIconColor = person.isPinned ? "var(--gold)" : "currentColor";
  const hasPhoto = !!person.photo;
  const avatar = hasPhoto
    ? `<img class="person-photo-thumb" src="${person.photo}" alt="${escapeHtml(person.name)}" data-view-person-photo data-value="${escapeHtml(person.name)}" title="Ver foto">`
    : `<div class="person-photo-thumb person-photo-placeholder" title="Sem foto">${escapeHtml(personInitials(person.name))}</div>`;
  return `
    <div class="settings-item">
      ${avatar}
      ${pinBadge}
      <span class="settings-item-name">${escapeHtml(person.name)}${guestBadge}${gabBadge}${visBadge}</span>
      <div class="settings-item-actions">
        <button class="settings-icon-btn" data-photo-person data-value="${escapeHtml(person.name)}" title="${hasPhoto ? 'Trocar foto' : 'Adicionar foto'}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
        </button>
        <button class="settings-icon-btn ${person.isPinned ? 'pinned' : ''}" data-pin-person data-value="${escapeHtml(person.name)}" data-pinned="${person.isPinned ? '1' : '0'}" title="${pinBtnTitle}">
          <svg viewBox="0 0 24 24" fill="none" stroke="${pinIconColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
        </button>
        <button class="settings-icon-btn" data-edit-item data-type="people" data-value="${escapeHtml(person.name)}" title="Renomear / alterar status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
        </button>
        <button class="settings-icon-btn danger" data-delete-item data-type="people" data-value="${escapeHtml(person.name)}" title="Excluir">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>`;
}

function settingsItemHtml(type, value) {
  const isEditing = editingItem && editingItem.type === type && editingItem.value === value;
  if (isEditing) {
    return `
      <div class="settings-item">
        <input type="text" class="settings-item-input" data-edit-input-value="${escapeHtml(value)}" data-edit-input-type="${type}" value="${escapeHtml(value)}" autocomplete="off">
        <div class="settings-item-actions">
          <button class="settings-icon-btn primary" data-save-edit data-type="${type}" data-old="${escapeHtml(value)}" title="Salvar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          </button>
          <button class="settings-icon-btn" data-cancel-edit title="Cancelar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
      </div>`;
  }
  return `
    <div class="settings-item">
      <span class="settings-item-name">${escapeHtml(value)}</span>
      <div class="settings-item-actions">
        <button class="settings-icon-btn" data-edit-item data-type="${type}" data-value="${escapeHtml(value)}" title="Renomear">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
        </button>
        <button class="settings-icon-btn danger" data-delete-item data-type="${type}" data-value="${escapeHtml(value)}" title="Excluir">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>`;
}

function bindSettingsHandlers() {
  const container = $("#settings-modal-container");
  if (!container) return;

  // Color palettes (delegação para todos os pickers desta aba)
  bindColorPalettes(container);

  // Fechar
  container.querySelectorAll("[data-close-settings]").forEach(el => {
    el.addEventListener("click", () => {
      state.showSettings = false;
      editingItem = null;
      render();
    });
  });

  // Trocar de aba
  container.querySelectorAll("[data-settings-tab]").forEach(el => {
    el.addEventListener("click", async () => {
      const newTab = el.dataset.settingsTab;
      // Defesa: tabs admin-only não podem ser abertas por não-admin
      if ((newTab === "users" || newTab === "backup" || newTab === "series" || newTab === "recurring" || newTab === "header") && !isAdminUser()) {
        showToast("Acesso restrito a administradores", "error");
        return;
      }
      state.settingsTab = newTab;
      state.seriesEditingId = null;
      editingItem = null;
      // Se mudou para a aba de usuários, carrega a lista
      if (state.settingsTab === "users" && isAdminUser()) {
        await loadUsersList();
      }
      renderSettingsModal();
    });
  });

  // Aba Avisos do Mês: handlers
  const noticesSelect = $("#notices-month-select");
  if (noticesSelect) {
    noticesSelect.addEventListener("change", () => {
      const [y, m] = noticesSelect.value.split("-").map(Number);
      state.viewYear = y;
      state.viewMonth = m - 1;   // dropdown usa 1-12, state usa 0-11
      renderSettingsModal();      // re-renderiza a aba com os campos do mês escolhido
    });
  }
  $("#settings-save-notice")?.addEventListener("click", async () => {
    if (!noticesSelect) return;
    const [y, m] = noticesSelect.value.split("-").map(Number);
    const data = {
      biblicalReading: $("#notices-reading")?.value.trim() || "",
      prayerMotives:   $("#notices-prayer")?.value.trim() || "",
      monthVerse:      $("#notices-verse")?.value.trim() || "",
      verseReference:  $("#notices-verse-ref")?.value.trim() || "",
    };
    await saveMonthlyNotice(y, m - 1, data);
  });

  // Aba Usuários: handlers
  container.querySelectorAll(".user-role-select").forEach(el => {
    el.addEventListener("change", async (ev) => {
      const uid = el.dataset.userUid;
      await setUserRole(uid, ev.target.value);
      renderSettingsModal();
    });
  });
  container.querySelectorAll(".user-gab-select").forEach(el => {
    el.addEventListener("change", async (ev) => {
      await setUserGabinetes(el.dataset.userUid, ev.target.value);
      renderSettingsModal();
    });
  });
  container.querySelectorAll("[data-delete-user]").forEach(el => {
    el.addEventListener("click", async () => {
      const uid = el.dataset.deleteUser;
      const u = state.users.find(x => x.uid === uid);
      if (!u) return;
      if (!confirm(`Remover acesso de "${u.displayName || u.email}"?\n\nEle(a) cairá na tela de "Aguardando aprovação" no próximo acesso.`)) return;
      await deleteUserDoc(uid);
      renderSettingsModal();
    });
  });

  // Adicionar pessoa
  $("#settings-add-person")?.addEventListener("click", () => {
    const inp = $("#settings-new-person");
    const guestInp = $("#settings-new-person-guest");
    if (!inp) return;
    const ok = addPerson(inp.value, guestInp?.checked);
    if (!ok) {
      showToast(inp.value.trim() ? "Pessoa já cadastrada" : "Digite um nome", "error");
      return;
    }
    inp.value = "";
    if (guestInp) guestInp.checked = false;
    showToast("Cadastrado(a)", "success");
    render();
  });
  $("#settings-new-person")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#settings-add-person")?.click();
  });

  // Adicionar local
  $("#settings-add-location")?.addEventListener("click", () => {
    const inp = $("#settings-new-location");
    if (!inp) return;
    const ok = addLocation(inp.value);
    if (!ok) {
      showToast(inp.value.trim() ? "Local já cadastrado" : "Digite um nome", "error");
      return;
    }
    inp.value = "";
    showToast("Local adicionado", "success");
    render();
  });
  $("#settings-new-location")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#settings-add-location")?.click();
  });

  // Editar item (pessoa ou local)
  container.querySelectorAll("[data-edit-item]").forEach(el => {
    el.addEventListener("click", () => {
      editingItem = { type: el.dataset.type, value: el.dataset.value };
      renderSettingsModal();
      // Foca o input automaticamente
      setTimeout(() => container.querySelector(".settings-item-input")?.focus(), 30);
    });
  });

  // Salvar edição (rename pessoa/local)
  container.querySelectorAll("[data-save-edit]").forEach(el => {
    el.addEventListener("click", async () => {
      const type = el.dataset.type;
      const oldName = el.dataset.old;
      const inp = container.querySelector(".settings-item-input");
      if (!inp) return;
      const newName = inp.value;
      if (type === "people") {
        const guestInp = container.querySelector("[data-edit-guest]");
        // Aplica rename + atualiza status convidado(a)
        const gabInp = container.querySelector("[data-edit-gab]");
        const ok = await renamePerson(oldName, newName);
        if (!ok) { showToast("Nome inválido ou já existente", "error"); return; }
        if (guestInp) await setPersonGuest(newName, guestInp.checked);
        if (gabInp) await setPersonGab(newName, gabInp.checked);
        const visInp = container.querySelector("[data-edit-vis]");
        if (visInp) await setPersonVis(newName, visInp.checked);
      } else {
        const ok = renameLocation(oldName, newName);
        if (!ok) { showToast("Nome inválido ou já existente", "error"); return; }
      }
      editingItem = null;
      showToast("Atualizado", "success");
      render();
    });
  });

  // Cancelar edição
  container.querySelectorAll("[data-cancel-edit]").forEach(el => {
    el.addEventListener("click", () => {
      editingItem = null;
      renderSettingsModal();
    });
  });

  // Enter no input de edição = salvar
  container.querySelectorAll(".settings-item-input").forEach(el => {
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        container.querySelector("[data-save-edit], [data-save-ministry]")?.click();
      } else if (e.key === "Escape") {
        editingItem = null;
        renderSettingsModal();
      }
    });
  });

  // Excluir (pessoa ou local) com confirmação
  container.querySelectorAll("[data-delete-item]").forEach(el => {
    el.addEventListener("click", () => {
      const type = el.dataset.type;
      const value = el.dataset.value;
      const label = type === "people" ? "essa pessoa" : "esse local";
      if (!confirm(`Tem certeza que deseja excluir ${label}: "${value}"?\n\nObs: eventos já cadastrados com esse nome NÃO são alterados — só desaparece da lista.`)) return;
      if (type === "people") removePerson(value);
      else removeLocation(value);
      showToast("Removido", "success");
      render();
    });
  });

  // Fixar/desafixar pessoa no topo
  container.querySelectorAll("[data-pin-person]").forEach(el => {
    el.addEventListener("click", () => {
      const name = el.dataset.value;
      const currentlyPinned = el.dataset.pinned === "1";
      setPersonPinned(name, !currentlyPinned);
      showToast(currentlyPinned ? "Desafixado" : "Fixado no topo", "success");
      render();
    });
  });

  // Foto da pessoa — adicionar/trocar
  container.querySelectorAll("[data-photo-person]").forEach(el => {
    el.addEventListener("click", async () => {
      const name = el.dataset.value;
      const url = await pickImageFile(512, 250 * 1024); // foto pequena e quadrada-ish
      if (!url) return;
      const ok = await setPersonPhoto(name, url);
      if (ok) showToast("Foto salva", "success");
    });
  });

  // Foto da pessoa — visualizar (clique no avatar) + baixar/remover no lightbox
  container.querySelectorAll("[data-view-person-photo]").forEach(el => {
    el.addEventListener("click", () => {
      const name = el.dataset.value;
      const person = state.people.find(p => masterKey(p.name) === masterKey(name));
      if (!person || !person.photo) return;
      const canRemove = canEdit();
      openImageLightbox(
        person.photo,
        person.name,
        slugFilename(person.name, "foto"),
        canRemove ? async () => {
          if (!confirm(`Remover a foto de "${person.name}"?`)) { render(); return; }
          const ok = await setPersonPhoto(person.name, null);
          if (ok) showToast("Foto removida", "success");
        } : null
      );
    });
  });

  // Tipos de eventos: editar label
  container.querySelectorAll("[data-toggle-nopreacher]").forEach(el => {
    el.addEventListener("click", async () => {
      const key = el.dataset.toggleNopreacher;
      const on = !ministryNoPreacher(key);
      el.disabled = true;
      const ok = await setMinistryNoPreacher(key, on);
      if (ok) showToast(on ? "Este tipo não pede mais pregador(a)" : "Este tipo volta a pedir pregador(a)", "success");
      el.disabled = false;
    });
  });

  container.querySelectorAll("[data-toggle-nolocation]").forEach(el => {
    el.addEventListener("click", async () => {
      const key = el.dataset.toggleNolocation;
      const on = !ministryNoLocation(key);
      el.disabled = true;
      const ok = await setMinistryNoLocation(key, on);
      if (ok) showToast(on ? "Este tipo não pede mais local" : "Este tipo volta a pedir local", "success");
      el.disabled = false;
    });
  });

  container.querySelectorAll("[data-edit-ministry]").forEach(el => {
    el.addEventListener("click", () => {
      editingItem = { type: "ministries", value: el.dataset.editMinistry };
      renderSettingsModal();
      setTimeout(() => container.querySelector(".settings-item-input")?.focus(), 30);
    });
  });
  container.querySelectorAll("[data-save-ministry]").forEach(el => {
    el.addEventListener("click", () => {
      const key = el.dataset.saveMinistry;
      const inp = container.querySelector(`[data-edit-input-key="${key}"]`);
      if (!inp) return;
      const ok = setMinistryLabel(key, inp.value);
      if (!ok) { showToast("Nome inválido", "error"); return; }
      editingItem = null;
      showToast("Tipo renomeado", "success");
      render();
    });
  });
  container.querySelectorAll("[data-reset-ministry]").forEach(el => {
    el.addEventListener("click", () => {
      resetMinistryLabel(el.dataset.resetMinistry);
      showToast("Voltou ao padrão", "success");
      render();
    });
  });

  // ── Tipos personalizados (custom ministries) — admin only ──
  $("#settings-add-cm")?.addEventListener("click", async () => {
    if (!isAdminUser()) return;
    const lbl = $("#settings-new-cm-label")?.value || "";
    const col = getColorPaletteValue(container, "new-cm-bg") || "#C9A14A";
    const txt = getColorPaletteValue(container, "new-cm-tx") || "#0B3A5B";
    const ok = await addCustomMinistry({ label: lbl, color: col, text: txt });
    if (ok) {
      $("#settings-new-cm-label").value = "";
      showToast("Tipo personalizado adicionado", "success");
    }
  });
  container.querySelectorAll("[data-edit-cm]").forEach(el => {
    el.addEventListener("click", () => {
      editingItem = { type: "customMinistry", value: el.dataset.editCm };
      renderSettingsModal();
    });
  });
  container.querySelectorAll("[data-save-cm]").forEach(el => {
    el.addEventListener("click", async () => {
      const key = el.dataset.saveCm;
      const lblEl = container.querySelector(`[data-edit-cm-label="${key}"]`);
      if (!lblEl) return;
      const col = getColorPaletteValue(container, `cm-bg-${key}`);
      const txt = getColorPaletteValue(container, `cm-tx-${key}`);
      const ok = await updateCustomMinistry(key, { label: lblEl.value, color: col, text: txt });
      if (ok) {
        editingItem = null;
        showToast("Tipo atualizado", "success");
        render();
      }
    });
  });
  container.querySelectorAll("[data-delete-cm]").forEach(el => {
    el.addEventListener("click", async () => {
      const key = el.dataset.deleteCm;
      const cm = state.customMinistries[key];
      if (!cm) return;
      if (!confirm(`Excluir o tipo personalizado "${cm.label}"?`)) return;
      await deleteCustomMinistry(key);
    });
  });

  // ── Períodos Especiais — editor+admin ──
  $("#settings-add-sp")?.addEventListener("click", async () => {
    if (!canEdit()) return;
    const name      = $("#settings-new-sp-name")?.value || "";
    const startDate = $("#settings-new-sp-start")?.value || "";
    const endDate   = $("#settings-new-sp-end")?.value   || "";
    // Cor fixa: dourado fundo + azul navy texto (conforme decisão de 28/mai/2026)
    const ok = await addSpecialPeriod({ name, startDate, endDate, bgColor: "#C9A14A", textColor: "#0B3A5B" });
    if (ok) {
      $("#settings-new-sp-name").value = "";
      showToast("Período adicionado", "success");
    }
  });
  container.querySelectorAll("[data-edit-sp]").forEach(el => {
    el.addEventListener("click", () => {
      editingItem = { type: "specialPeriod", value: el.dataset.editSp };
      renderSettingsModal();
    });
  });
  container.querySelectorAll("[data-save-sp]").forEach(el => {
    el.addEventListener("click", async () => {
      const id = el.dataset.saveSp;
      const fields = {
        name:      container.querySelector(`[data-edit-sp-name="${id}"]`)?.value || "",
        startDate: container.querySelector(`[data-edit-sp-start="${id}"]`)?.value || "",
        endDate:   container.querySelector(`[data-edit-sp-end="${id}"]`)?.value   || "",
        // Cor sempre fixa
        bgColor:   "#C9A14A",
        textColor: "#0B3A5B",
      };
      if (!fields.name.trim()) { showToast("Nome obrigatório", "error"); return; }
      if (!fields.startDate || !fields.endDate) { showToast("Datas obrigatórias", "error"); return; }
      if (fields.endDate < fields.startDate) { showToast("Data final precisa ser ≥ inicial", "error"); return; }
      const ok = await updateSpecialPeriod(id, fields);
      if (ok) {
        editingItem = null;
        showToast("Período atualizado", "success");
        render();
      }
    });
  });
  container.querySelectorAll("[data-delete-sp]").forEach(el => {
    el.addEventListener("click", async () => {
      const id = el.dataset.deleteSp;
      const p = state.specialPeriods.find(x => x.id === id);
      if (!p) return;
      if (!confirm(`Excluir o período "${p.name}"?`)) return;
      await deleteSpecialPeriod(id);
    });
  });

  // ── Aba Cabeçalho: salvar / restaurar (admin-only) ──
  // ── Aba Cultos Fixos: aplicar / desfazer mudança de dia (admin-only) ──
  $("#rr-apply-btn")?.addEventListener("click", async () => {
    if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
    const templateId = $("#rr-template")?.value;
    const action     = $("#rr-action")?.value || "move";
    const from       = $("#rr-from")?.value || "";
    const transfer   = !!$("#rr-transfer")?.checked;
    const weekday    = action === "end" ? null : Number($("#rr-weekday")?.value);

    const m = MOVABLE_RECURRING.find(x => x.templateId === templateId);
    if (!m) { showToast("Selecione um culto", "error"); return; }
    if (!from || from.length < 10) { showToast("Informe a data de início", "error"); return; }

    const hojeStr = formatDate(new Date());
    if (from < hojeStr && !confirm(
      `A data ${brDate(from)} já passou.\n\n` +
      "A mudança também vai valer para as semanas entre essa data e hoje — os eventos daqueles dias deixam de aparecer no dia antigo.\n" +
      "Nada é apagado do banco e dá pra desfazer, mas o normal é escolher uma data de hoje em diante.\n\nContinuar mesmo assim?"
    )) return;

    const oldDow = effectiveDowFor(templateId, m.nativeDow, from);
    if (action === "move" && weekday === oldDow) {
      showToast("Esse culto já acontece nesse dia da semana", "error"); return;
    }

    const msg = action === "end"
      ? `Encerrar "${m.label}" a partir de ${brDate(from)}?\n\nAs ocorrências anteriores continuam intactas e a mudança pode ser desfeita.`
      : `"${m.label}" passa a ser ${dowPhrase(weekday, m.monthly)}, a partir de ${brDate(from)}?\n\n` +
        `Até ${brDate(from)} tudo continua como está${oldDow >= 0 ? ` (${dowPhrase(oldDow, m.monthly)})` : ""}. A mudança pode ser desfeita depois.`;
    if (!confirm(msg)) return;

    const btn = $("#rr-apply-btn");
    const orig = btn ? btn.innerHTML : "";
    if (btn) { btn.disabled = true; btn.innerHTML = "Aplicando…"; }
    try {
      const novaRegra = {
        id: "r" + Date.now().toString(36),
        templateId, weekday, from,
        rev: RULES_REV,
      };
      const ok = await saveRecurringRules([...getRecurringRules(), novaRegra]);
      if (!ok) return;
      showToast(action === "end" ? "Culto encerrado a partir da data" : "Culto movido de dia", "success");

      if (transfer && action === "move" && oldDow >= 0) {
        const n = await transferRecurringSchedule(templateId, oldDow, weekday, from);
        if (n > 0) showToast(`${n} escala(s) copiada(s) para o novo dia`, "success");
      }
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = orig; }
    }
  });

  // Ajusta os rótulos do seletor de dia conforme o culto escolhido
  // (mensal = "3ª terça do mês"; semanal = "toda terça")
  const rrSyncWeekdayLabels = () => {
    const m = MOVABLE_RECURRING.find(x => x.templateId === $("#rr-template")?.value);
    const monthly = !!(m && m.monthly);
    const sel = $("#rr-weekday");
    if (sel) {
      Array.from(sel.options).forEach(o => {
        o.textContent = dowPhrase(Number(o.value), monthly).replace(/^./, c => c.toUpperCase());
      });
    }
    const hint = $("#rr-weekday-hint");
    if (hint) {
      hint.textContent = monthly
        ? "Esse culto acontece só uma vez por mês, na 3ª ocorrência do dia escolhido (entre os dias 15 e 21)."
        : "";
    }
  };
  $("#rr-template")?.addEventListener("change", rrSyncWeekdayLabels);
  if ($("#rr-template")) rrSyncWeekdayLabels();

  // Mostra/esconde o seletor de dia conforme a ação escolhida
  $("#rr-action")?.addEventListener("change", () => {
    const isEnd = $("#rr-action")?.value === "end";
    const sel = $("#rr-weekday");
    if (sel) { sel.disabled = isEnd; sel.style.opacity = isEnd ? "0.45" : "1"; }
    const cb = $("#rr-transfer");
    if (cb) { cb.disabled = isEnd; cb.checked = isEnd ? false : cb.checked; }
  });

  container.querySelectorAll("[data-delete-rrule]").forEach(el => {
    el.addEventListener("click", async () => {
      if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
      const id = el.dataset.deleteRrule;
      const rules = getRecurringRules();
      const r = rules.find(x => String(x.id) === String(id));
      if (!r) return;
      const m = MOVABLE_RECURRING.find(x => x.templateId === r.templateId);
      if (!confirm(
        `Desfazer a mudança de "${m ? m.label : r.templateId}" (a partir de ${brDate(r.from)})?\n\n` +
        "O culto volta a seguir a regra anterior. Nenhuma escala é apagada."
      )) return;
      const ok = await saveRecurringRules(rules.filter(x => String(x.id) !== String(id)));
      if (ok) showToast("Mudança desfeita", "success");
    });
  });

  // ── Aba Eventos Recorrentes (séries criadas pela tela, admin-only) ──
  const srReadForm = () => {
    const freqSel = $("#sr-freq")?.value || "weekly1";
    const monthly = freqSel === "monthly";
    return {
      title:    ($("#sr-title")?.value || "").trim(),
      ministry: $("#sr-ministry")?.value || "CULTOS",
      freq:     monthly ? "monthly" : "weekly",
      interval: monthly ? 1 : Number(freqSel.replace("weekly", "")) || 1,
      nth:      monthly ? Number($("#sr-nth")?.value || 1) : null,
      weekday:  Number($("#sr-weekday")?.value),
      start:    $("#sr-start")?.value || "",
      end:      $("#sr-end")?.value || "",
      time:     $("#sr-time")?.value || "20:00",
      location: ($("#sr-location")?.value || "").trim(),
      preacher: ($("#sr-preacher")?.value || "").trim(),
      notes:    ($("#sr-notes")?.value || "").trim(),
    };
  };
  const srUpdatePreview = () => {
    const prev = $("#sr-preview");
    if (!prev) return;
    const f = srReadForm();
    const monthly = f.freq === "monthly";
    const nthWrap = $("#sr-nth-wrap"), wdWrap = $("#sr-weekday-wrap");
    if (nthWrap) nthWrap.style.display = monthly ? "" : "none";
    if (wdWrap) wdWrap.style.gridColumn = monthly ? "" : "1 / -1";
    const hint = $("#sr-start-hint");
    if (hint) hint.textContent = (!monthly && f.interval > 1)
      ? "A 1ª ocorrência é o primeiro dia escolhido a partir desta data; a contagem das semanas parte dela."
      : "";
    if (!f.start) { prev.innerHTML = "Informe a data de início para ver as próximas datas."; return; }
    const datas = seriesNextDates(f, f.start, 8);
    prev.innerHTML = datas.length
      ? `📅 <strong>${seriesPhrase(f)}</strong>, às ${formatTime(f.time)}. Próximas datas: ${datas.map(brDate).map(d => d.slice(0, 5)).join(", ")}${datas.length === 8 ? "…" : ""}`
      : "Nenhuma data cai dentro do período escolhido — confira o dia da semana e as datas.";
  };
  ["#sr-freq", "#sr-nth", "#sr-weekday", "#sr-start", "#sr-end", "#sr-time"].forEach(sel => {
    $(sel)?.addEventListener("change", srUpdatePreview);
    $(sel)?.addEventListener("input", srUpdatePreview);
  });
  if ($("#sr-preview")) srUpdatePreview();

  $("#sr-cancel-btn")?.addEventListener("click", () => {
    state.seriesEditingId = null;
    renderSettingsModal();
  });

  container.querySelectorAll("[data-edit-series]").forEach(el => {
    el.addEventListener("click", () => {
      state.seriesEditingId = el.dataset.editSeries;
      renderSettingsModal();
      container.querySelector(".modal-body, .settings-body")?.scrollTo?.({ top: 0, behavior: "smooth" });
    });
  });

  container.querySelectorAll("[data-delete-series]").forEach(el => {
    el.addEventListener("click", async () => {
      if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
      const id = el.dataset.deleteSeries;
      const all = getRecurringSeries();
      const sr = all.find(x => x.id === id);
      if (!sr) return;
      const hojeStr = formatDate(new Date());
      const passou = sr.start < hojeStr;
      if (!confirm(
        `Excluir "${sr.title}"?\n\n` +
        (passou
          ? "⚠️ Ele some do calendário em TODAS as datas, inclusive as que já passaram.\nSe a ideia é só parar daqui pra frente, use ✏️ Editar e preencha \"Termina em\"."
          : "Ele some do calendário em todas as datas.") +
        "\n\nContinuar?"
      )) return;
      const ok = await saveRecurringSeries(all.filter(x => x.id !== id));
      if (ok) {
        if (state.seriesEditingId === id) state.seriesEditingId = null;
        showToast("Evento recorrente excluído", "success");
      }
    });
  });

  $("#sr-save-btn")?.addEventListener("click", async () => {
    if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
    const f = srReadForm();
    if (!f.title) { showToast("Informe o nome do evento", "error"); return; }
    if (!f.start || f.start.length < 10) { showToast("Informe a data de início", "error"); return; }
    if (f.end && f.end < f.start) { showToast("A data de término é anterior ao início", "error"); return; }
    if (seriesNextDates(f, f.start, 1).length === 0) {
      showToast("Nenhuma data cai no período escolhido — confira o dia da semana", "error"); return;
    }

    const all = getRecurringSeries();
    const hojeStr = formatDate(new Date());
    const btn = $("#sr-save-btn");
    const orig = btn ? btn.innerHTML : "";
    if (btn) { btn.disabled = true; btn.innerHTML = "Salvando…"; }
    try {
      const old = state.seriesEditingId ? all.find(x => x.id === state.seriesEditingId) : null;
      let novaLista;
      if (!old) {
        const nova = { id: "s" + Date.now().toString(36), ...f };
        novaLista = [...all, nova];
        const datas = seriesNextDates(nova, nova.start, 3).map(brDate);
        if (!confirm(`Criar "${nova.title}" — ${seriesPhrase(nova)}, às ${formatTime(nova.time)}?\n\nPrimeiras datas: ${datas.join(", ")}…`)) return;
      } else {
        const padraoMudou = ["freq", "interval", "nth", "weekday", "start"].some(k => String(old[k] ?? "") !== String(f[k] ?? ""));
        const temPassado = old.start < hojeStr;
        if (padraoMudou && temPassado && f.start <= hojeStr) {
          // Mudou dia/frequência de uma série que já aconteceu: oferece preservar o passado
          if (confirm(
            `Manter as datas que já passaram exatamente como estão?\n\n` +
            `OK → "${old.title}" continua como era até ontem e a nova regra (${seriesPhrase(f)}) vale de hoje (${brDate(hojeStr)}) em diante.\n` +
            `Cancelar → escolher se a mudança vale para todas as datas.`
          )) {
            const encerrada = { ...old, end: prevDayStr(hojeStr) };
            const nova = { ...f, id: "s" + Date.now().toString(36), start: hojeStr };
            novaLista = all.map(x => x.id === old.id ? encerrada : x).concat(nova);
          } else {
            if (!confirm("A mudança vai valer para TODAS as datas, inclusive as que já passaram. Continuar?")) return;
            novaLista = all.map(x => x.id === old.id ? { ...old, ...f } : x);
          }
        } else {
          novaLista = all.map(x => x.id === old.id ? { ...old, ...f } : x);
        }
      }
      const ok = await saveRecurringSeries(novaLista);
      if (ok) {
        showToast(old ? "Evento recorrente atualizado" : "Evento recorrente criado", "success");
        state.seriesEditingId = null;
        renderSettingsModal();
      }
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = orig; }
    }
  });

  // ── Aba Backup: handlers (admin-only) ──
  $("#backup-export-btn")?.addEventListener("click", async () => {
    if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
    const btn = $("#backup-export-btn");
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = "Coletando dados…";
    try {
      await exportBackup();
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  });

  $("#backup-import-btn")?.addEventListener("click", async () => {
    if (!isAdminUser()) { showToast("Acesso restrito a administradores", "error"); return; }
    const fileInput = $("#backup-import-file");
    const statusEl  = $("#backup-import-status");
    const file = fileInput?.files?.[0];
    if (!file) { showToast("Selecione um arquivo .json primeiro", "error"); return; }
    const mode = container.querySelector('input[name="backup-mode"]:checked')?.value || "merge";

    // Confirmação extra para modo destrutivo
    if (mode === "replace") {
      const typed = prompt(
        'ATENÇÃO: o modo "Substituir tudo" vai APAGAR dados que não estão no backup.\n\n' +
        'Para confirmar, digite: RESTAURAR'
      );
      if (typed !== "RESTAURAR") {
        showToast("Importação cancelada", "info");
        return;
      }
    } else {
      if (!confirm("Importar o backup no modo MESCLAR?\n\nDados existentes serão atualizados; nada será apagado.")) return;
    }

    const btn = $("#backup-import-btn");
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = "Importando…";
    if (statusEl) statusEl.textContent = "Lendo arquivo…";
    try {
      await importBackup(file, mode, (msg) => { if (statusEl) statusEl.textContent = msg; });
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  });
}

// ────────────────────────────────────────────────────────────────────────────
// BACKUP — Exportar e importar JSON com todas as coleções
// ────────────────────────────────────────────────────────────────────────────

// Todas as coleções entram no export (para registro completo).
const BACKUP_COLLECTIONS = [
  "events", "overrides", "cancelled", "people", "locations",
  "ministryLabels", "customMinistries", "monthlyNotices", "specialPeriods", "gabinetes", "config", "users"
];

// "users" NÃO é restaurado para evitar lockout do admin e overwrite de roles atuais.
const BACKUP_RESTORABLE = [
  "events", "overrides", "cancelled", "people", "locations",
  "ministryLabels", "customMinistries", "monthlyNotices", "specialPeriods", "gabinetes", "config"
];

// Converte Firestore Timestamps (que vêm como objetos { seconds, nanoseconds })
// para strings ISO antes de serializar. Aceita também Timestamp objects da SDK.
function serializeForBackup(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(serializeForBackup);
  if (typeof value === "object") {
    // Firestore Timestamp da SDK tem método toDate()
    if (typeof value.toDate === "function") {
      try { return value.toDate().toISOString(); } catch (_) { /* fallback abaixo */ }
    }
    // Formato bruto
    if (typeof value.seconds === "number" && typeof value.nanoseconds === "number") {
      return new Date(value.seconds * 1000 + Math.floor(value.nanoseconds / 1e6)).toISOString();
    }
    const out = {};
    for (const k of Object.keys(value)) out[k] = serializeForBackup(value[k]);
    return out;
  }
  return value;
}

async function exportBackup() {
  if (!isAdminUser()) { showToast("Só admin pode exportar", "error"); return; }
  try {
    const data = {
      version: 1,
      app: CFG.backupApp,
      exportedAt: new Date().toISOString(),
      exportedBy: state.auth.user?.email || "?",
      collections: {}
    };
    let total = 0;
    const skipped = [];
    for (const col of BACKUP_COLLECTIONS) {
      try {
        const snap = await getDocs(collection(fbDb, col));
        data.collections[col] = {};
        snap.forEach(d => {
          data.collections[col][d.id] = serializeForBackup(d.data());
          total++;
        });
      } catch (colErr) {
        // Não aborta o backup inteiro se uma coleção específica falhar
        // (ex.: "config" antes das Security Rules serem publicadas).
        console.warn(`[exportBackup] coleção "${col}" ignorada:`, colErr?.message || colErr);
        data.collections[col] = {};
        skipped.push(col);
      }
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19); // 2026-05-18T14-32-05
    a.download = `agenda-advec-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Backup baixado — ${total} registros em ${BACKUP_COLLECTIONS.length - skipped.length} coleções${skipped.length ? ` (ignoradas: ${skipped.join(", ")})` : ""}`, "success");
  } catch (err) {
    console.error("[exportBackup]", err);
    showToast("Erro ao exportar: " + err.message, "error");
  }
}

async function importBackup(file, mode, onProgress) {
  if (!isAdminUser()) { showToast("Só admin pode importar", "error"); return; }
  if (!file) { showToast("Selecione um arquivo", "error"); return; }
  const setStatus = (msg) => { if (typeof onProgress === "function") onProgress(msg); };

  // 1) Ler e validar o arquivo
  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch (err) {
    showToast("Arquivo inválido (não é JSON): " + err.message, "error");
    setStatus("");
    return;
  }
  if (!parsed || typeof parsed !== "object" || !parsed.collections || typeof parsed.collections !== "object") {
    showToast("Arquivo não parece um backup da agenda (sem campo 'collections')", "error");
    setStatus("");
    return;
  }
  if (parsed.app && parsed.app !== CFG.backupApp) {
    if (!confirm(`O backup é de outro app ("${parsed.app}"). Continuar mesmo assim?`)) {
      setStatus("");
      return;
    }
  }

  // 2) Contar quantos registros serão tocados
  let toRestore = 0;
  for (const col of BACKUP_RESTORABLE) {
    const src = parsed.collections[col] || {};
    toRestore += Object.keys(src).length;
  }
  setStatus(`Encontrados ${toRestore} registros para restaurar…`);

  // 3) Executar
  let restored = 0, deleted = 0, errors = 0;
  try {
    for (const col of BACKUP_RESTORABLE) {
      const src = parsed.collections[col] || {};
      const ids = Object.keys(src);

      // Modo replace: deletar tudo que existe atualmente mas não está no backup
      if (mode === "replace") {
        setStatus(`Substituindo "${col}"…`);
        const currentSnap = await getDocs(collection(fbDb, col));
        for (const docSnap of currentSnap.docs) {
          if (!(docSnap.id in src)) {
            try {
              await deleteDoc(doc(fbDb, col, docSnap.id));
              deleted++;
            } catch (err) {
              console.error(`[importBackup] erro ao deletar ${col}/${docSnap.id}:`, err);
              errors++;
            }
          }
        }
      } else {
        setStatus(`Mesclando "${col}"…`);
      }

      // Restaurar (setDoc sobrescreve / cria)
      for (const id of ids) {
        try {
          await setDoc(doc(fbDb, col, id), src[id]);
          restored++;
          if (restored % 10 === 0) setStatus(`Restaurando… ${restored}/${toRestore}`);
        } catch (err) {
          console.error(`[importBackup] erro ao gravar ${col}/${id}:`, err);
          errors++;
        }
      }
    }

    const parts = [`${restored} restaurados`];
    if (deleted) parts.push(`${deleted} removidos`);
    if (errors) parts.push(`${errors} erros`);
    const msg = `Importação concluída — ${parts.join(", ")}`;
    setStatus(msg);
    showToast(msg, errors ? "error" : "success");
  } catch (err) {
    console.error("[importBackup]", err);
    setStatus("Erro: " + err.message);
    showToast("Erro ao importar: " + err.message, "error");
  }
}

// ────────────────────────────────────────────────────────────────────────────
// MODAL: Criar/editar evento
// ────────────────────────────────────────────────────────────────────────────
// Monta as <option> do select de Pregador(a)/Professor(a):
// - lista todas as pessoas cadastradas (ordem alfabética)
// - se o valor atual não está na lista (ex: evento antigo), inclui como temporário
// - opção "" no topo (em branco)
function buildPeopleOptions(currentValue) {
  const current = String(currentValue || "").trim();
  const peopleSet = new Set(state.people.map(p => masterKey(p.name)));
  const opts = [`<option value="">— Selecione —</option>`];

  state.people.forEach(p => {
    const sel = masterKey(p.name) === masterKey(current) ? "selected" : "";
    const tag = p.isGuest ? " ✦ convidado(a)" : "";
    opts.push(`<option value="${escapeHtml(p.name)}" ${sel}>${escapeHtml(p.name)}${tag}</option>`);
  });

  // Se o nome atual existir mas NÃO estiver cadastrado, inclui como "legado"
  if (current && !peopleSet.has(masterKey(current))) {
    opts.push(`<option value="${escapeHtml(current)}" selected>${escapeHtml(current)} (não cadastrado)</option>`);
  }
  return opts.join("");
}

// ════════════════════════════════════════════════════════════════════════════
// IMAGENS — upload, visualização e download
// As imagens (foto do pregador e flyer do evento) são guardadas como data URL
// (base64) DENTRO do próprio documento do Firestore (people / events / overrides).
// O Firestore limita 1 MB por documento, então TODA imagem é redimensionada e
// comprimida no navegador antes de salvar. Não usa Firebase Storage — nenhuma
// configuração extra no Console é necessária.
// ════════════════════════════════════════════════════════════════════════════

// Lê um File de imagem e devolve um data URL JPEG redimensionado (lado maior
// ≤ maxDim) e comprimido para ficar abaixo de ~maxBytes (reduz a qualidade
// iterativamente). base64 ocupa ~1,37x o tamanho em bytes.
function fileToResizedDataUrl(file, maxDim = 1200, maxBytes = 700 * 1024) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      reject(new Error("Selecione um arquivo de imagem")); return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width >= height && width > maxDim) {
          height = Math.round(height * maxDim / width); width = maxDim;
        } else if (height > width && height > maxDim) {
          width = Math.round(width * maxDim / height); height = maxDim;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        // Fundo branco para imagens com transparência (PNG) não virarem preto no JPEG
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.9;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > maxBytes * 1.37 && quality > 0.4) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("Não foi possível ler a imagem"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Erro ao abrir o arquivo"));
    reader.readAsDataURL(file);
  });
}

// Abre o seletor de arquivo, processa a imagem e devolve o data URL (ou null).
function pickImageFile(maxDim, maxBytes) {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.style.display = "none";
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const file = inp.files && inp.files[0];
      inp.remove();
      if (!file) { resolve(null); return; }
      try {
        showToast("Processando imagem…", "success");
        const dataUrl = await fileToResizedDataUrl(file, maxDim, maxBytes);
        resolve(dataUrl);
      } catch (err) {
        showToast("Erro na imagem: " + err.message, "error");
        resolve(null);
      }
    }, { once: true });
    inp.click();
  });
}

// Baixa um data URL como arquivo.
function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename || "imagem.jpg";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Gera um nome de arquivo "limpo" a partir de um texto.
function slugFilename(text, prefix) {
  const base = String(text || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${prefix || "img"}_${base || "sem_nome"}.jpg`;
}

// Lightbox para visualizar uma imagem em tela cheia, com botão de baixar e
// (opcionalmente) remover. `onRemove` recebe uma função e, se fornecida, mostra
// o botão "Remover".
function openImageLightbox(dataUrl, title, filename, onRemove) {
  let host = document.getElementById("image-lightbox-container");
  if (!host) {
    host = document.createElement("div");
    host.id = "image-lightbox-container";
  }
  document.body.appendChild(host);   // sempre por cima de outras janelas abertas
  const close = () => { host.innerHTML = ""; };
  host.innerHTML = `
    <div class="overlay img-lightbox-overlay" data-close-lightbox>
      <div class="img-lightbox" onclick="event.stopPropagation()">
        <div class="img-lightbox-head">
          <span class="img-lightbox-title">${escapeHtml(title || "Imagem")}</span>
          <div class="img-lightbox-buttons">
            <button class="btn btn-light btn-sm" data-download-lightbox>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Baixar
            </button>
            ${onRemove ? `<button class="btn btn-light btn-sm danger" data-remove-lightbox>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              Remover
            </button>` : ""}
            <button class="btn btn-secondary btn-sm" data-close-lightbox>Fechar</button>
          </div>
        </div>
        <div class="img-lightbox-body">
          <img src="${dataUrl}" alt="${escapeHtml(title || "Imagem")}">
        </div>
      </div>
    </div>`;
  host.querySelectorAll("[data-close-lightbox]").forEach(el =>
    el.addEventListener("click", close));
  host.querySelector("[data-download-lightbox]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    downloadDataUrl(dataUrl, filename || "imagem.jpg");
  });
  host.querySelector("[data-remove-lightbox]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    close();
    if (typeof onRemove === "function") onRemove();
  });
}

// Iniciais para o avatar placeholder de uma pessoa sem foto.
function personInitials(name) {
  return String(name || "")
    .split(" ").map(s => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
}

// Lê os valores atuais dos campos do modal de evento para dentro de
// state.editingEvent. Usado antes de re-renderizar o modal (ex.: ao adicionar/
// trocar/remover o flyer) para não perder o que já foi digitado.
function syncEventFormToState() {
  const e = state.editingEvent; if (!e) return;
  const t = $("#ev-title"); if (t) e.title = t.value;
  const d = $("#ev-date"); if (d) e.date = d.value;
  const tm = $("#ev-time"); if (tm) e.time = tm.value;
  const mn = $("#ev-ministry"); if (mn) e.ministry = mn.value;
  const pr = $("#ev-preacher"); if (pr) e.preacher = pr.value;
  const pts = readEventParts(); if (pts) e.participations = pts;
  const pf = $("#ev-professor"); if (pf) e.professor = pf.value;
  const ls = $("#ev-lesson"); if (ls) e.lesson = ls.value;
  const lc = $("#ev-location"); if (lc) e.location = lc.value;
  const nt = $("#ev-notes"); if (nt) e.notes = nt.value;
  const sw = $("#ev-show-in-weekly"); if (sw) e.showInWeeklyProgram = sw.checked;
  const ft = $("#ev-featured"); if (ft) e.featuredInWeekly = ft.checked;
}

function renderEventModal() {
  if (!state.editingEvent) {
    $("#event-modal-container").innerHTML = "";
    return;
  }
  const e = state.editingEvent;
  const isNew = e.mode === "new";
  const isRecurring = e.isRecurring;
  const viewMode = !canEdit(); // viewer abre o modal só pra leitura

  const formData = {
    title: e.title || "",
    date: e.date || formatDate(new Date()),
    time: e.time || "",
    ministry: e.ministry || "CULTOS",
    preacher: e.preacher || "",
    professor: e.professor || "",
    lesson: e.lesson || "",
    location: e.location || "",
    notes: e.notes || "",
    flyer: e.flyer || "",
  };
  const formParts = Array.isArray(e.participations) ? e.participations.filter(p => p && p.name) : [];
  // Evento manual: EDP pede só Professor(a) e Lição; os demais tipos pedem Pregador(a).
  // (a tela alterna sozinha quando o tipo muda; veja applyTypeBlocks)
  const isEdpNow = !isRecurring && formData.ministry === "EDP";

  const fields = isRecurring ? (e.editableFields || []) : ["preacher", "professor", "lesson", "location"];
  const showPreacher  = !isRecurring || fields.includes("preacher");
  const showProfessor = fields.includes("professor");
  const showLesson    = fields.includes("lesson");
  const showLocation  = !isRecurring || fields.includes("location");
  // ministry: read-only se recorrente

  const m = getMinistryInfo(formData.ministry);
  const dateLabel = parseDate(formData.date).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Lista combinada (fixos + customs) ordenada alfabeticamente pelo label,
  // exceto DIVERSOS que fica por último para ser o "fallback".
  const allMin = getAllMinistries();
  const minEntries = Object.entries(allMin).sort(([ka, a], [kb, b]) => {
    if (ka === "DIVERSOS") return 1;
    if (kb === "DIVERSOS") return -1;
    return String(a.label).localeCompare(String(b.label), "pt-BR");
  });
  const ministryOptions = minEntries.map(([k, mn]) =>
    `<option value="${k}" ${k === formData.ministry ? "selected" : ""}>${escapeHtml(mn.label)}</option>`
  ).join("");

  // Cabeçalho do form para evento recorrente.
  // Título e horário agora são EDITÁVEIS (gravam override). O tipo continua fixo.
  const recurringInfoBlock = isRecurring ? `
    <div class="recurring-info">
      <div class="recurring-info-row">
        <span class="recurring-info-label">Quando</span>
        <span class="recurring-info-value">${dateLabel}</span>
      </div>
      <div class="recurring-info-row">
        <span class="recurring-info-label">Tipo</span>
        <span class="recurring-info-tag" style="background: ${m.color}; color: ${m.text};">${escapeHtml(m.label)}</span>
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="ev-title">Descrição do evento</label>
      <input id="ev-title" class="input" type="text" value="${escapeHtml(formData.title)}" placeholder="Ex: Santa Ceia (Transmissão)">
    </div>
    <div class="field">
      <label class="field-label" for="ev-time">Horário</label>
      <input id="ev-time" class="input" type="time" value="${formData.time}">
    </div>
  ` : "";

  // Form completo (para evento manual ou parte editável de recorrente)
  const manualFieldsBlock = !isRecurring ? `
    <div class="field">
      <label class="field-label" for="ev-title">Título do evento *</label>
      <input id="ev-title" class="input" type="text" value="${escapeHtml(formData.title)}" placeholder="Ex: Casamento, Conferência..." required autofocus>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="ev-date">Data *</label>
        <input id="ev-date" class="input" type="date" value="${formData.date}" required>
      </div>
      <div class="field">
        <label class="field-label" for="ev-time">Horário</label>
        <input id="ev-time" class="input" type="time" value="${formData.time}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="ev-ministry">Tipo de evento *</label>
      <select id="ev-ministry" class="select">${ministryOptions}</select>
      <div class="field-hint">
        <span id="ministry-preview-dot" class="chip-dot" style="background: ${m.color}"></span>
        <span id="ministry-preview-label">${escapeHtml(m.label)}</span>
      </div>
    </div>
  ` : "";

  $("#event-modal-container").innerHTML = `
    <div class="overlay" data-close-event-modal>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-title">${isNew ? "Novo evento" : (isRecurring ? "Editar evento recorrente" : "Editar evento")}</div>
          </div>
          <button class="modal-close" data-close-event-modal>
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div id="event-form" class="modal-body">
          ${recurringInfoBlock}
          ${manualFieldsBlock}
          ${showPreacher ? `
            <div class="field" data-block="preacher" style="${isEdpNow ? "display: none;" : ""}">
              <label class="field-label" for="ev-preacher">Pregador(a)</label>
              <div class="select-with-action">
                <select id="ev-preacher" class="select">${buildPeopleOptions(formData.preacher)}</select>
                <button type="button" id="ev-preacher-add" class="btn btn-light btn-icon-add" title="Cadastrar novo(a)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                </button>
              </div>
              <div class="field-hint guest-hint" id="ev-preacher-hint" style="display: none;">
                <span class="guest-tag">✦ convidado(a)</span>
              </div>
            </div>
          ` : ""}
          ${showProfessor ? `
            <div class="field" data-block="edp" style="${(!isRecurring && !isEdpNow) ? "display: none;" : ""}">
              <label class="field-label" for="ev-professor">Professor(a)</label>
              <div class="select-with-action">
                <select id="ev-professor" class="select">${buildPeopleOptions(formData.professor)}</select>
                <button type="button" id="ev-professor-add" class="btn btn-light btn-icon-add" title="Cadastrar novo(a)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                </button>
              </div>
              <div class="field-hint guest-hint" id="ev-professor-hint" style="display: none;">
                <span class="guest-tag">✦ convidado(a)</span>
              </div>
            </div>
          ` : ""}
          ${showLesson ? `
            <div class="field" data-block="edp" style="${(!isRecurring && !isEdpNow) ? "display: none;" : ""}">
              <label class="field-label" for="ev-lesson">Lição</label>
              <input id="ev-lesson" class="input" type="text" value="${escapeHtml(formData.lesson)}" placeholder="Ex: Lição 5 — Fé">
            </div>
          ` : ""}
          <div class="field" id="ev-parts-field">
            <label class="field-label">Participações</label>
            <div id="ev-parts-list">${formParts.map(p => partRowHtml(partKind(p.kind).id, p.name)).join("")}</div>
            <button type="button" id="ev-parts-add" class="btn btn-light btn-sm" data-add-person-inline style="margin-top: 2px;">+ Adicionar participação</button>
            <div class="field-hint" style="margin-top: 6px; color: var(--muted); font-size: 12px;">Escolha o tipo (Louvor, Palavra ou Outros) e o nome no cadastro de Participantes. Pode adicionar quantas precisar.</div>
          </div>
          ${showLocation ? `
            <div class="field">
              <label class="field-label" for="ev-location">Local</label>
              <input id="ev-location" class="input" type="text" list="locations-list" value="${escapeHtml(formData.location)}" placeholder="Selecione ou digite o local">
            </div>
          ` : ""}
          <div class="field">
            <label class="field-label" for="ev-notes">Observações</label>
            <textarea id="ev-notes" class="textarea" placeholder="Detalhes, observações, lembretes...">${escapeHtml(formData.notes)}</textarea>
          </div>
          <div class="field" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 4px;">
            <label class="field-label">Flyer do evento (imagem)</label>
            ${formData.flyer ? `
              <div class="flyer-edit-row">
                <img class="flyer-thumb" src="${formData.flyer}" alt="Flyer" data-flyer-view title="Ver flyer">
                <div class="flyer-edit-actions">
                  <button type="button" class="btn btn-light btn-sm" data-flyer-view>👁 Ver</button>
                  <button type="button" class="btn btn-light btn-sm" data-flyer-download>⬇ Baixar</button>
                  <button type="button" class="btn btn-light btn-sm" data-flyer-pick>🔄 Trocar</button>
                  <button type="button" class="btn btn-light btn-sm danger" data-flyer-remove>✕ Remover</button>
                </div>
              </div>
            ` : `
              <button type="button" class="btn btn-light" data-flyer-pick style="width:100%; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                Adicionar flyer
              </button>
            `}
            <div class="field-hint" style="margin-top:6px; color: var(--muted); font-size: 12px;">A imagem fica guardada junto ao evento e é reduzida automaticamente para carregar rápido.</div>
          </div>
          <div class="field" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 4px;">
            <label class="field-checkbox" style="cursor: pointer; display: flex; align-items: flex-start; gap: 10px;">
              <input id="ev-show-in-weekly" type="checkbox" ${e.showInWeeklyProgram !== false ? "checked" : ""}>
              <span><strong>Mostrar na Programação Semanal</strong><br>
                <span style="color: var(--muted); font-size: 12px;">Quando marcado, este evento aparece na seção <em>Programação da Semana</em> do PDF. Desmarque para eventos internos que não devem ser anunciados.</span>
              </span>
            </label>
          </div>
          <div class="field" style="padding-top: 8px;">
            <label class="field-checkbox" style="cursor: pointer; display: flex; align-items: flex-start; gap: 10px;">
              <input id="ev-featured" type="checkbox" ${e.featuredInWeekly ? "checked" : ""}>
              <span><strong>Destacar como aviso para as próximas semanas</strong><br>
                <span style="color: var(--muted); font-size: 12px;">Aparece na seção <em>Avisos para as Próximas Semanas</em> do PDF semanal até o dia do evento chegar. Útil para anúncios antecipados.</span>
              </span>
            </label>
          </div>
          ${(isRecurring && isAdminUser()) ? `
          <div class="field" style="border-top: 2px solid var(--gold); padding-top: 14px; margin-top: 4px; background: rgba(201,161,74,0.06); border-radius: 10px; padding: 14px;">
            <label class="field-checkbox" style="cursor: pointer; display: flex; align-items: flex-start; gap: 10px;">
              <input id="ev-apply-future" type="checkbox" onchange="var pc=document.getElementById('ev-apply-preacher'); pc.disabled=!this.checked; if(!this.checked){pc.checked=false;} document.getElementById('ev-apply-preacher-wrap').style.opacity=this.checked?'1':'0.55';">
              <span><strong>🔑 Aplicar nesta e nas próximas ocorrências</strong><br>
                <span style="color: var(--muted); font-size: 12px;">Apenas administrador. Replica a <strong>descrição</strong> e o <strong>horário</strong> deste evento para todas as próximas datas iguais (mesmo culto), a partir de hoje. Útil quando um horário fixo muda de vez. As demais informações (lição, observações, etc.) continuam sendo salvas só nesta data.</span>
              </span>
            </label>
            ${showPreacher ? `
            <label id="ev-apply-preacher-wrap" class="field-checkbox" style="cursor: pointer; display: flex; align-items: flex-start; gap: 10px; margin-top: 12px; padding-left: 26px; opacity: .55;">
              <input id="ev-apply-preacher" type="checkbox" disabled>
              <span><strong>Copiar também o(a) pregador(a)</strong><br>
                <span style="color: var(--muted); font-size: 12px;">Marque junto com a opção acima. O(a) pregador(a) escolhido(a) neste evento passa a ser o(a) pregador(a) de todas as próximas datas desse culto (ex.: Santa Ceia local sempre com o mesmo pregador).</span>
              </span>
            </label>` : ""}
          </div>
          ` : ""}
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-event-modal>${viewMode ? "Fechar" : "Cancelar"}</button>
          ${viewMode ? "" : `<button id="save-event" class="btn btn-primary">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            ${isNew ? "Criar evento" : "Salvar"}
          </button>`}
        </div>
      </div>
    </div>
  `;

  // Viewer: desabilita TODOS os inputs/selects/textareas do modal (somente leitura)
  if (viewMode) {
    const container = $("#event-modal-container");
    container?.querySelectorAll("input, select, textarea").forEach(el => {
      el.disabled = true;
    });
    // Esconde os botões "+" de cadastro inline (não fazem sentido pra viewer)
    container?.querySelectorAll("[data-add-person-inline]").forEach(el => el.style.display = "none");
    // Esconde os botões de edição do flyer (manter apenas ver/baixar)
    container?.querySelectorAll("[data-flyer-pick], [data-flyer-remove]").forEach(el => el.style.display = "none");
  }

  // ministry preview (apenas para manual)
  const minSelect = $("#ev-ministry");
  // EDP → só Professor(a) e Lição; qualquer outro tipo → só Pregador(a)
  const applyTypeBlocks = () => {
    if (!minSelect) return;
    const edp = minSelect.value === "EDP";
    $("#event-modal-container").querySelectorAll('[data-block="preacher"]').forEach(b => { b.style.display = edp ? "none" : ""; });
    $("#event-modal-container").querySelectorAll('[data-block="edp"]').forEach(b => { b.style.display = edp ? "" : "none"; });
  };
  if (minSelect) {
    minSelect.addEventListener("change", (ev) => {
      const mn = getMinistryInfo(ev.target.value);
      $("#ministry-preview-dot").style.background = mn.color;
      $("#ministry-preview-label").textContent = mn.label;
      applyTypeBlocks();
    });
  }

  // Participações: adicionar/remover linhas e cadastrar pessoa/banda sem sair do form
  const partsList = $("#ev-parts-list");
  $("#ev-parts-add")?.addEventListener("click", () => {
    partsList.insertAdjacentHTML("beforeend", partRowHtml("singer", ""));
  });
  partsList?.addEventListener("click", async (ev) => {
    const row = ev.target.closest(".part-row"); if (!row) return;
    if (ev.target.closest(".part-remove")) { row.remove(); return; }
    if (ev.target.closest(".part-person-add")) {
      const name = window.prompt("Nome da pessoa ou banda a cadastrar:");
      if (!name || !name.trim()) return;
      const isGuest = window.confirm(`"${name.trim()}" é convidado(a) (não é da Advec ${CFG.shortName})?\n\nOK = convidado(a) · Cancelar = membro local`);
      const ok = await addPerson(name, isGuest);
      if (!ok) { showToast("Já existe alguém com esse nome", "error"); return; }
      const sel = row.querySelector(".part-name");
      sel.innerHTML = buildPeopleOptions(name.trim());
      sel.value = name.trim();
      showToast("Cadastrado(a)", "success");
    }
  });

  // Botões "+" para cadastrar pregador(a)/professor(a) sem sair do form
  const handleAddPersonInline = (selectId, hintId) => () => {
    const name = window.prompt("Nome da pessoa ou banda a cadastrar:");
    if (!name || !name.trim()) return;
    const isGuest = window.confirm(`"${name.trim()}" é convidado(a) (não é da Advec ${CFG.shortName})?\n\nOK = convidado(a) · Cancelar = membro local`);
    const ok = addPerson(name, isGuest);
    if (!ok) {
      showToast("Já existe alguém com esse nome", "error");
      return;
    }
    const sel = $(selectId);
    if (sel) {
      const cleanName = name.trim();
      sel.innerHTML = buildPeopleOptions(cleanName);
      sel.value = cleanName;
      updateGuestHint(sel, $(hintId));
    }
    showToast("Cadastrado(a)", "success");
  };
  $("#ev-preacher-add")?.addEventListener("click", handleAddPersonInline("#ev-preacher", "#ev-preacher-hint"));
  $("#ev-professor-add")?.addEventListener("click", handleAddPersonInline("#ev-professor", "#ev-professor-hint"));

  // Sincroniza o hint "✦ convidado(a)" com a seleção atual
  function updateGuestHint(selectEl, hintEl) {
    if (!selectEl || !hintEl) return;
    hintEl.style.display = lookupGuestStatus(selectEl.value) ? "" : "none";
  }
  const preacherSel = $("#ev-preacher");
  const preacherHint = $("#ev-preacher-hint");
  if (preacherSel && preacherHint) {
    updateGuestHint(preacherSel, preacherHint);
    preacherSel.addEventListener("change", () => updateGuestHint(preacherSel, preacherHint));
  }
  const professorSel = $("#ev-professor");
  const professorHint = $("#ev-professor-hint");
  if (professorSel && professorHint) {
    updateGuestHint(professorSel, professorHint);
    professorSel.addEventListener("change", () => updateGuestHint(professorSel, professorHint));
  }

  // Close
  $("#event-modal-container").querySelectorAll("[data-close-event-modal]").forEach((el) => {
    el.addEventListener("click", () => {
      state.editingEvent = null;
      renderEventModal();
    });
  });

  // ── Flyer do evento ──
  const flyerName = () => slugFilename(state.editingEvent?.title || "evento", "flyer");
  $("#event-modal-container").querySelectorAll("[data-flyer-pick]").forEach(el => {
    el.addEventListener("click", async () => {
      const url = await pickImageFile(1400, 750 * 1024);
      if (!url) return;
      syncEventFormToState();           // preserva o que já foi digitado
      state.editingEvent.flyer = url;
      renderEventModal();               // re-renderiza mostrando a prévia
    });
  });
  $("#event-modal-container").querySelectorAll("[data-flyer-view]").forEach(el => {
    el.addEventListener("click", () => {
      if (state.editingEvent?.flyer) {
        openImageLightbox(state.editingEvent.flyer, state.editingEvent.title || "Flyer", flyerName());
      }
    });
  });
  $("#event-modal-container").querySelectorAll("[data-flyer-download]").forEach(el => {
    el.addEventListener("click", () => {
      if (state.editingEvent?.flyer) downloadDataUrl(state.editingEvent.flyer, flyerName());
    });
  });
  $("#event-modal-container").querySelectorAll("[data-flyer-remove]").forEach(el => {
    el.addEventListener("click", () => {
      syncEventFormToState();
      state.editingEvent.flyer = null;
      renderEventModal();
    });
  });

  // Save
  $("#save-event")?.addEventListener("click", () => {
    const editing = state.editingEvent;
    // Campo escondido (tipo de evento não usa) não é gravado: fica vazio.
    const vis = (id) => { const el = $(id); if (!el) return false; const b = el.closest("[data-block]"); return !b || b.style.display !== "none"; };
    const val = (id) => vis(id) ? ($(id).value || "").trim() : "";
    const data = {
      preacher: val("#ev-preacher"),
      professor: val("#ev-professor"),
      lesson: val("#ev-lesson"),
      participations: readEventParts() || [],
      notes: $("#ev-notes")?.value.trim() || "",
      featuredInWeekly: $("#ev-featured")?.checked || false,
      showInWeeklyProgram: $("#ev-show-in-weekly")?.checked !== false,  // default true
      flyer: editing.flyer || null,   // imagem do flyer (data URL) ou null
    };
    // location só existe no form quando é manual
    const locInput = $("#ev-location");
    if (locInput) data.location = locInput.value.trim();

    if (editing.isRecurring) {
      // Título e horário agora são editáveis no recorrente
      const recTitle = $("#ev-title")?.value.trim();
      const recTime = $("#ev-time")?.value;
      if (recTitle !== undefined && recTitle !== "") data.title = recTitle;
      if (recTime) data.time = recTime;

      const applyFuture = $("#ev-apply-future")?.checked && isAdminUser();
      if (applyFuture) {
        // 🔑 Admin: replicar APENAS descrição + horário para esta e as próximas
        // ocorrências do mesmo template (mesmo culto), a partir de hoje.
        const copyPreacher = !!$("#ev-apply-preacher")?.checked;
        if (copyPreacher && !data.preacher) showToast("Escolha o(a) pregador(a) para copiar nas próximas datas.", "error");
        applyRecurringToFuture(editing, {
          title: data.title, time: data.time,
          ...(copyPreacher && data.preacher ? { preacher: data.preacher } : {}),
        });
        // E grava o restante (pregador*, lição, etc.) só nesta data (*o pregador só vai para
        // as próximas datas se "Copiar também o(a) pregador(a)" estiver marcado)
        updateRecurringOverride(editing.slotId, data);
      } else {
        // Atualiza override só desta ocorrência
        updateRecurringOverride(editing.slotId, data);
      }
    } else if (editing.mode === "edit") {
      // Atualiza evento manual
      const fullData = {
        ...data,
        title: $("#ev-title").value.trim(),
        date: $("#ev-date").value,
        time: $("#ev-time").value,
        ministry: $("#ev-ministry").value,
      };
      if (!fullData.title || !fullData.date) {
        showToast("Preencha o título e a data.", "error");
        return;
      }
      updateManualEvent(editing.id, fullData);
    } else {
      // Cria novo manual
      const fullData = {
        ...data,
        title: $("#ev-title").value.trim(),
        date: $("#ev-date").value,
        time: $("#ev-time").value,
        ministry: $("#ev-ministry").value,
      };
      if (!fullData.title || !fullData.date) {
        showToast("Preencha o título e a data.", "error");
        return;
      }
      addManualEvent(fullData);
    }
    state.editingEvent = null;
    renderEventModal();
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PROGRAMAÇÃO SEMANAL — geração de PDF/Impressão
// Imprime os eventos da semana selecionada (segunda → domingo) com:
//   • AVISOS PARA TODOS OS CULTOS (do mês corrente OU mês anterior, dependendo
//     da Santa Ceia — ver getNoticeForWeek)
//   • PROGRAMAÇÃO DA SEMANA (eventos por dia)
//   • AVISOS PARA AS PRÓXIMAS SEMANAS (eventos futuros marcados como destaque)
// ════════════════════════════════════════════════════════════════════════════

// Retorna a data da Santa Ceia do mês (1º domingo do mês — ou 2º domingo se o
// 1º domingo cair no dia 01). Date local @ 00:00.
function getSantaCeiaDate(year, monthIndex) {
  const first = new Date(year, monthIndex, 1);
  const dayOfWeek = first.getDay(); // 0=Dom, 1=Seg ... 6=Sáb
  const daysToSunday = (7 - dayOfWeek) % 7;
  const firstSunday = new Date(year, monthIndex, 1 + daysToSunday);
  if (firstSunday.getDate() === 1) {
    firstSunday.setDate(firstSunday.getDate() + 7);
  }
  return firstSunday;
}

// Regra de negócio: os avisos do mês são trocados NO culto de Santa Ceia do 1º domingo.
// Como a troca acontece DURANTE esse culto de domingo, a semana cujo domingo é a própria
// Santa Ceia (e qualquer semana anterior) ainda exibe os avisos do mês ANTERIOR. Só a partir
// da semana SEGUINTE à Santa Ceia entram os avisos do mês atual.
// Ex.: semana 01–07/06 (Santa Ceia em 07/06) → avisos de MAIO; semana 08–14/06 → avisos de JUNHO.
// "lastDayOfWeek" é o domingo da semana mostrada.
function getNoticeForWeek(lastDayOfWeek) {
  const refYear = lastDayOfWeek.getFullYear();
  const refMonth = lastDayOfWeek.getMonth();
  const santaCeia = getSantaCeiaDate(refYear, refMonth);
  // Estritamente DEPOIS da Santa Ceia (a partir do domingo seguinte) → mês atual.
  // No dia da Santa Ceia ou antes → mês anterior.
  if (lastDayOfWeek.getTime() > santaCeia.getTime()) {
    return {
      notice: getMonthlyNotice(refYear, refMonth) || {},
      sourceYear: refYear,
      sourceMonth: refMonth,
      fromPreviousMonth: false,
    };
  }
  const prev = new Date(refYear, refMonth - 1, 1);
  return {
    notice: getMonthlyNotice(prev.getFullYear(), prev.getMonth()) || {},
    sourceYear: prev.getFullYear(),
    sourceMonth: prev.getMonth(),
    fromPreviousMonth: true,
  };
}

// Verifica no cadastro (state.people) se a pessoa está marcada como convidado(a).
function isPersonGuest(name) {
  if (!name) return false;
  const k = masterKey(name);
  const p = state.people.find(x => masterKey(x.name) === k);
  return !!(p && p.isGuest);
}

function buildWeeklyProgramHtml() {
  // Usa a semana selecionada (state.weekStart é a SEGUNDA-feira).
  // Imprime exatamente 7 dias (segunda → domingo).
  if (!state.weekStart) {
    showToast("Selecione uma semana primeiro (modo Semana)", "error");
    return null;
  }
  const monday = parseDate(state.weekStart);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    days.push(d);
  }
  const firstDay = days[0];
  const lastDay = days[days.length - 1];

  // Avisos vigentes: a Santa Ceia do 1º domingo marca a troca dos avisos.
  // Usamos o domingo da semana mostrada como referência (ver getNoticeForWeek).
  const noticeInfo = getNoticeForWeek(lastDay);
  const notice = noticeInfo.notice;

  // Eventos da janela (7 dias), com filtros DESLIGADOS (impressão sempre completa).
  // Filtra eventos com showInWeeklyProgram === false (não devem aparecer no PDF).
  const eventsByDay = days.map(d => {
    const dateStr = formatDate(d);
    return {
      date: d,
      dateStr,
      events: getEventsForDate(dateStr)
        .filter(ev => ev.showInWeeklyProgram !== false)
        .sort((a, b) => (a.time || "").localeCompare(b.time || "")),
    };
  });

  // Eventos futuros marcados como "featuredInWeekly" — para a seção
  // "AVISOS PARA AS PRÓXIMAS SEMANAS". Inclui apenas eventos depois do domingo da semana atual.
  const featuredEvents = [];
  const lastDayStr = formatDate(lastDay);
  for (const ev of state.manualEvents) {
    if (ev.featuredInWeekly && ev.date > lastDayStr) {
      featuredEvents.push(ev);
    }
  }
  for (const slotId in state.recurringOverrides) {
    const ov = state.recurringOverrides[slotId];
    if (!ov.featuredInWeekly) continue;
    const dateMatch = slotId.match(/(\d{4}-\d{2}-\d{2})$/);
    if (!dateMatch) continue;
    const slotDate = dateMatch[1];
    if (slotDate <= lastDayStr) continue;
    const recList = getRecurringEventsForDate(slotDate);
    const t = recList.find(r => r.slotId === slotId);
    if (!t) continue;
    featuredEvents.push({ ...t, ...ov, date: slotDate });
  }
  featuredEvents.sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  // Helpers de formatação
  const fmtDateLong = (d) => {
    return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  };
  const DOW_LABEL_FULL = ["Domingo", "Segunda-Feira", "Terça-Feira", "Quarta-Feira", "Quinta-Feira", "Sexta-Feira", "Sábado"];
  const MONTH_SHORT_LIST = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  // Programação da semana — 1 bloco por dia. Mostra o dia se há eventos OU se há período especial ativo.
  const dowBlocks = eventsByDay.map(({ date, dateStr, events }) => {
    const periods = getSpecialPeriodsForDate(dateStr);
    const dayNotice = getDayNotice(dateStr);
    const dayOthers = getDayOthers(dateStr);
    if (!events.length && periods.length === 0 && !dayNotice && dayOthers.length === 0) return "";
    const dowName = DOW_LABEL_FULL[date.getDay()];
    const dayNum = date.getDate();
    const monthShort = MONTH_SHORT_LIST[date.getMonth()];
    const rows = events.map(ev => {
      const parts = [];
      if (ev.time) parts.push(formatTime(ev.time));
      if (ev.title) parts.push(ev.title);
      if (ev.lesson) parts.push(ev.lesson);
      const who = ev.preacher || ev.professor || "";
      const main = parts.join(" | ");
      const guestTag = isPersonGuest(who)
        ? ` <span class="guest-tag">✦ convidado(a)</span>`
        : "";
      const extra = partsPrintText(ev);
      return `<li>${escapeHtml(main)}${who ? ` <strong>— ${escapeHtml(who)}</strong>${guestTag}` : ""}${extra ? ` <em>(${escapeHtml(extra)})</em>` : ""}</li>`;
    }).join("");
    const periodLis = periods.map(p =>
      `<li class="period-li"><span class="period-chip" style="background: #C9A14A; color: #0B3A5B;">${escapeHtml(p.name)}</span></li>`
    ).join("");
    const noServLi = dayNotice
      ? `<li style="list-style:none;margin-left:-18px;"><span style="display:inline-block;background:#000;color:#ff2a2a;font-weight:700;padding:3px 10px;border-radius:4px;">${escapeHtml(NOSERVICE_TEXT)}</span>${(dayNotice.reason || "").trim() ? ` <em>— ${escapeHtml(dayNotice.reason.trim())}</em>` : ""}</li>`
      : "";
    const othersLis = dayOthers.map(t => `<li style="list-style:none;margin-left:-18px;"><em>Aviso: ${escapeHtml(t)}</em></li>`).join("");
    const allRows = noServLi + othersLis + rows + periodLis;
    const body = allRows ? `<ul class="dow-events">${allRows}</ul>` : '';
    return `
      <div class="dow-block">
        <div class="dow-label">${dowName} <span class="day-num">${dayNum} ${monthShort}</span></div>
        ${body}
      </div>
    `;
  }).join("");

  // Avisos para as próximas semanas (eventos futuros marcados)
  const proximasSemanasHtml = featuredEvents.length === 0
    ? ""
    : `
      <h2>Avisos para as Próximas Semanas</h2>
      <ul class="avisos">${featuredEvents.map(ev => {
          const d = parseDate(ev.date);
          const dayName = DOW_LABEL_FULL[d.getDay()];
          const fmt = fmtDateLong(d);
          const time = ev.time ? `, às ${formatTime(ev.time)}` : "";
          const local = ev.location ? ` — ${ev.location}` : "";
          const title = ev.title || "";
          const notes = ev.notes ? ` (${ev.notes})` : "";
          return `<li>Dia ${escapeHtml(fmt)} (${dayName})${time} | <strong>${escapeHtml(title)}</strong>${escapeHtml(local)}${escapeHtml(notes)}</li>`;
        }).join("")}</ul>
    `;

  // Avisos para todos os cultos
  const avisosCultos = `
    ${notice.biblicalReading ? `<li><strong>Leitura Bíblica do Mês:</strong> ${escapeHtml(notice.biblicalReading)}</li>` : ""}
    ${notice.prayerMotives ? `<li><strong>Motivos de Oração:</strong> ${escapeHtml(notice.prayerMotives)}</li>` : ""}
    ${notice.monthVerse ? `<li><strong>Versículo do Mês:</strong> ${escapeHtml(notice.monthVerse)}${notice.verseReference ? ` <strong>${escapeHtml(notice.verseReference)}</strong>` : ""}</li>` : ""}
  `;
  const hasNotices = !!(notice.biblicalReading || notice.prayerMotives || notice.monthVerse);

  // Período no header (ex: "11 a 17 de Maio")
  const sameMonth = firstDay.getMonth() === lastDay.getMonth();
  const periodLabel = sameMonth
    ? `${firstDay.getDate()} a ${lastDay.getDate()} de ${firstDay.toLocaleDateString("pt-BR", { month: "long" })}`
    : `${firstDay.getDate()} ${MONTH_SHORT_LIST[firstDay.getMonth()]} a ${lastDay.getDate()} ${MONTH_SHORT_LIST[lastDay.getMonth()]}`;

  // Logo da igreja: pega o src da imagem do topbar (assim acompanha trocas de logo)
  const churchLogoImg = document.querySelector(".logo-wrap img");
  const churchLogoSrc = churchLogoImg ? churchLogoImg.src : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Programação Semanal — ${CFG.churchName}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,900&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  @page { size: A4 portrait; margin: 10mm 11mm; }
  :root {
    --navy-deep: #0B3A5B;
    --navy: #11507F;
    --gold: #C9A14A;
    --gold-light: #E5C97D;
    --gold-soft: #F1E4BD;
    --cream: #FAF6EC;
    --paper: #FFFDF7;
    --ink: #1a1a1a;
    --muted: #6b6b6b;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    font-family: 'Manrope', Arial, Helvetica, sans-serif;
    font-size: 9.5pt;
    color: var(--ink);
    line-height: 1.35;
    margin: 0;
    padding: 0;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
  }
  /* HEADER */
  .header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    background: linear-gradient(135deg, #0B3A5B 0%, #11507F 60%, #1B6FA3 100%);
    color: var(--paper);
    border-radius: 10px;
    margin-bottom: 10px;
  }
  .header .logo {
    width: 44px; height: 44px;
    border-radius: 50%;
    background: var(--paper);
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    border: 2px solid var(--gold);
    overflow: hidden;
  }
  .header .logo svg { width: 26px; height: 26px; }
  .header .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .header .title-wrap { flex: 1; }
  .header h1 {
    font-family: 'Fraunces', Georgia, serif;
    font-size: 18pt;
    font-weight: 900;
    margin: 0;
    letter-spacing: .5px;
    color: var(--paper);
    line-height: 1.05;
  }
  .header .subtitle {
    font-size: 8pt;
    margin-top: 2px;
    color: var(--gold-light);
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  .header .period {
    text-align: right;
    font-size: 8.5pt;
    color: var(--gold-light);
    border-left: 1px solid rgba(229,201,125,.4);
    padding-left: 12px;
    line-height: 1.25;
  }
  .header .period strong { display: block; color: var(--paper); font-size: 10pt; font-weight: 800; margin-bottom: 1px; letter-spacing: .3px; }
  /* SEÇÃO — usa Manrope (mais legível em maiúsculas) */
  h2 {
    font-family: 'Manrope', Arial, sans-serif;
    font-size: 11pt;
    font-weight: 800;
    color: var(--navy-deep);
    margin: 10px 0 6px;
    padding: 0 0 4px;
    border-bottom: 2px solid var(--gold);
    letter-spacing: .3px;
    text-transform: uppercase;
  }
  /* AVISOS (lista) */
  ul.avisos { list-style: none; margin: 0; padding: 0; }
  ul.avisos li {
    padding: 3px 0 3px 18px;
    position: relative;
    font-size: 9.5pt;
    color: var(--ink);
    line-height: 1.4;
  }
  ul.avisos li::before {
    content: "✦";
    position: absolute;
    left: 0;
    top: 4px;
    color: var(--gold);
    font-size: 9.5pt;
  }
  ul.avisos li strong { color: var(--navy-deep); font-weight: 700; }
  /* DIAS DA SEMANA — Manrope no lugar de Fraunces */
  .dow-block {
    margin-bottom: 6px;
    page-break-inside: avoid;
  }
  .dow-label {
    background: var(--navy-deep);
    color: var(--gold-light);
    font-family: 'Manrope', Arial, sans-serif;
    font-weight: 800;
    font-size: 9.5pt;
    letter-spacing: .8px;
    padding: 4px 12px;
    border-radius: 5px 5px 0 0;
    text-transform: uppercase;
  }
  .dow-label .day-num {
    color: var(--gold);
    font-size: 10pt;
    margin-left: 6px;
    font-weight: 700;
  }
  .dow-events {
    list-style: none;
    margin: 0;
    padding: 5px 12px 6px;
    border: 1px solid var(--gold);
    border-top: none;
    border-radius: 0 0 5px 5px;
    background: var(--cream);
  }
  .dow-events li {
    padding: 2px 0 2px 14px;
    position: relative;
    font-size: 9.5pt;
    color: var(--ink);
    line-height: 1.35;
  }
  .dow-events li::before {
    content: "●";
    position: absolute;
    left: 0;
    top: 5px;
    color: var(--gold);
    font-size: 6pt;
  }
  .dow-events li strong {
    color: var(--navy-deep);
    font-weight: 700;
  }
  /* Chip "convidado(a)" — discreto, dourado em italic */
  .guest-tag {
    display: inline-block;
    font-style: italic;
    font-size: 8.5pt;
    color: #8a6d24;
    background: var(--gold-soft);
    padding: 0 6px;
    border-radius: 8px;
    margin-left: 4px;
    white-space: nowrap;
  }
  /* Chip de Período Especial dentro do card do dia — inline, alinhado à esquerda */
  .dow-events li.period-li {
    padding-left: 0;
    margin-top: 2px;
  }
  .dow-events li.period-li::before { content: none; }
  .period-chip {
    display: inline-block;
    font-size: 9pt;
    font-weight: 700;
    letter-spacing: .3px;
    padding: 2px 10px;
    border-radius: 4px;
  }
  /* FOOTER */
  .footer {
    margin-top: 12px;
    padding-top: 5px;
    border-top: 1px solid var(--gold);
    text-align: center;
    font-size: 7.5pt;
    color: var(--muted);
  }
  .empty {
    padding: 6px 12px;
    background: var(--cream);
    border-left: 4px solid var(--gold);
    color: var(--muted);
    font-style: italic;
    font-size: 9pt;
  }
  /* AÇÕES (visível só no navegador, sumido na impressão) */
  .print-actions {
    position: fixed; top: 12px; right: 12px; z-index: 999;
    background: #fff; padding: 8px; border: 1px solid #ccc; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.15);
  }
  .print-actions button {
    font-family: 'Manrope', Arial, sans-serif;
    font-size: 11pt; padding: 6px 14px; cursor: pointer;
    border: 1px solid var(--navy-deep); background: #fff; color: var(--navy-deep); border-radius: 4px;
  }
  .print-actions button.primary { background: var(--navy-deep); color: var(--gold-light); border-color: var(--navy-deep); }
  .print-actions button + button { margin-left: 6px; }
  @media print {
    .print-actions { display: none; }
    body { padding: 0; }
  }
</style>
</head>
<body>
  <div class="print-actions">
    <button class="primary" onclick="window.print()">Imprimir / Salvar como PDF</button>
    <button onclick="window.close()">Fechar</button>
  </div>

  <div class="header">
    <div class="logo">
      ${churchLogoSrc
        ? `<img src="${churchLogoSrc}" alt="Logo ${CFG.churchName}" />`
        : `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 4 L26 26 L20 26 L16 16 L12 26 L6 26 Z" fill="#0B3A5B"/><circle cx="16" cy="16" r="14" stroke="#C9A14A" stroke-width="2" fill="none"/></svg>`
      }
    </div>
    <div class="title-wrap">
      <h1>Programação Semanal</h1>
      <div class="subtitle">${escapeHtml(getSiteConfig().churchName)} · Agenda Oficial</div>
    </div>
    <div class="period">
      <strong>${escapeHtml(periodLabel)}</strong>
      ${firstDay.getFullYear()} · ${escapeHtml(getSiteConfig().yearScript)} ${escapeHtml(getSiteConfig().yearShout)}
    </div>
  </div>

  <h2>Avisos para Todos os Cultos</h2>
  ${hasNotices
    ? `<ul class="avisos">${avisosCultos}</ul>`
    : `<div class="empty">Sem avisos cadastrados para este mês. Cadastre em <strong>Configurações → Avisos do Mês</strong>.</div>`
  }

  <h2>Programação da Semana</h2>
  ${dowBlocks || `<div class="empty">Nenhum evento nesta semana.</div>`}

  ${proximasSemanasHtml}

  <div class="footer">
    Gerado em ${new Date().toLocaleString("pt-BR")} · ${escapeHtml(getSiteConfig().churchName)} — ${escapeHtml(getSiteConfig().leaderName)} (Dirigente)${getSiteConfig().viceName ? ` · ${escapeHtml(getSiteConfig().viceName)} (Vice)` : ""}
  </div>
</body>
</html>`;
}

function openWeeklyProgram() {
  const html = buildWeeklyProgramHtml();
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) {
    showToast("Permita pop-ups para abrir a Programação Semanal", "error");
    return;
  }
  w.document.write(html);
  w.document.close();
  w.focus();
}

// ════════════════════════════════════════════════════════════════════════════
// EVENT BINDINGS GERAIS
// ════════════════════════════════════════════════════════════════════════════
$("#prev-month").addEventListener("click", () => {
  if (state.viewMode === "week") {
    const d = parseDate(state.weekStart);
    d.setDate(d.getDate() - 7);
    state.weekStart = formatDate(d);
    state.viewYear = d.getFullYear();
    state.viewMonth = d.getMonth();
  } else {
    if (state.viewMonth === 0) { state.viewMonth = 11; state.viewYear--; }
    else state.viewMonth--;
  }
  render();
});
$("#next-month").addEventListener("click", () => {
  if (state.viewMode === "week") {
    const d = parseDate(state.weekStart);
    d.setDate(d.getDate() + 7);
    state.weekStart = formatDate(d);
    state.viewYear = d.getFullYear();
    state.viewMonth = d.getMonth();
  } else {
    if (state.viewMonth === 11) { state.viewMonth = 0; state.viewYear++; }
    else state.viewMonth++;
  }
  render();
});
// Define a visão (mês + semana) para HOJE. Usado tanto na inicialização da
// aplicação (abrir sempre no mês/semana atual) quanto no botão "Hoje".
// Se hoje for antes de dezembro/2026 (agenda inativa), cai para dezembro/2026.
function setTodayView() {
  const t = new Date();
  if (isMonthInactive(t.getFullYear(), t.getMonth())) {
    state.viewYear = 2026;
    state.viewMonth = 11;
    state.weekStart = formatDate(startOfWeek(new Date(2026, 11, 14)));
  } else {
    state.viewYear = t.getFullYear();
    state.viewMonth = t.getMonth();
    state.weekStart = formatDate(startOfWeek(t));
  }
}
const goToToday = () => { setTodayView(); render(); };
// Entra na visão Semana SEMPRE na semana atual (se hoje for antes do início da agenda, na 1ª semana ativa).
function goToCurrentWeek() {
  state.viewMode = "week";
  setTodayView();
  render();
}
// Celular (< 640px): visão padrão = Semana; computador/tablet: Mês.
const isMobileScreen = () => window.matchMedia("(max-width: 639px)").matches;
function applyDefaultView() {
  setTodayView();
  state.viewMode = isMobileScreen() ? "week" : "month";
}

// Inicializa a visão no mês e na semana atuais já no carregamento (antes do
// primeiro render, que só ocorre após o login). A navegação posterior atualiza
// o state normalmente, então isto roda só uma vez.
applyDefaultView();
// Aplica o cabeçalho com os valores padrão já no carregamento (o listener do
// Firestore sobrescreve com a config salva assim que o usuário aprovado entra).
applyHeaderConfig();
// Ao voltar para a aba/app depois de um tempo em segundo plano (comum no celular), reabre na semana/mês atual
// — somente se não houver nenhuma janela aberta (para não perder o que a pessoa estava preenchendo).
{
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!hiddenAt || Date.now() - hiddenAt < 30 * 60 * 1000) return;
    hiddenAt = 0;
    if (state.auth.view !== "app" || document.querySelector(".overlay")) return;
    applyDefaultView();
    render();
  });
}
$("#today-btn").addEventListener("click", goToToday);
$("#today-btn-mobile").addEventListener("click", goToToday);

// Toggle Mês / Semana
$("#view-month-btn").addEventListener("click", () => {
  if (state.viewMode === "month") return;
  state.viewMode = "month";
  render();
});
$("#view-week-btn").addEventListener("click", () => {
  if (state.viewMode === "week") return;
  goToCurrentWeek();
});

$("#add-btn").addEventListener("click", () => {
  state.editingEvent = { mode: "new" };
  renderEventModal();
});
$("#filter-btn").addEventListener("click", () => {
  state.showFilters = !state.showFilters;
  render();
});
$("#print-weekly-btn").addEventListener("click", () => {
  openWeeklyProgram();
});
$(".leadership")?.addEventListener("click", () => {
  if (!isAdminUser()) return;
  state.leadersOpen = true;
  renderLeadersModal();
});

$("#vis-list-btn")?.addEventListener("click", () => {
  if (!canViewGab()) return;
  GK = GKINDS.vis;
  state.gabListOpen = true;
  state.gabListTab = "next";
  renderGabListModal();
});
$("#gab-list-btn")?.addEventListener("click", () => {
  if (!canViewGab()) return;
  GK = GKINDS.gab;
  state.gabListOpen = true;
  state.gabListTab = "next";
  renderGabListModal();
});

// ── Participantes (consulta): lista somente leitura com foto e download, para todos os usuários ──
function ensurePeopleViewBtn() {
  if (document.getElementById("people-view-btn")) return;
  const anchor = document.getElementById("filter-btn");
  if (!anchor) return;
  const b = document.createElement("button");
  b.id = "people-view-btn"; b.className = "btn btn-light"; b.title = "Participantes (consulta e fotos)"; b.setAttribute("aria-label", "Participantes");
  b.innerHTML = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg><span>Participantes</span>`;
  anchor.insertAdjacentElement("beforebegin", b);
  b.addEventListener("click", () => { state.peopleViewOpen = true; state.peopleViewQ = ""; renderPeopleViewModal(); });
}
function peopleViewListHtml() {
  const q = masterKey(state.peopleViewQ || "");
  const list = state.people.filter(p => !q || masterKey(p.name).includes(q));
  if (!list.length) return `<div class="gab-empty" style="padding:14px 0;">Nenhum participante encontrado.</div>`;
  return list.map(p => {
    const av = p.photo
      ? `<img class="person-photo-thumb" src="${p.photo}" alt="${escapeHtml(p.name)}" data-pv-view="${escapeHtml(p.name)}" title="Ver foto" style="cursor:pointer;">`
      : `<div class="person-photo-thumb person-photo-placeholder" title="Sem foto">${escapeHtml(personInitials(p.name))}</div>`;
    const guest = p.isGuest ? `<span class="guest-tag" style="margin-left:4px;">✦ convidado(a)</span>` : "";
    const dl = p.photo ? `<button type="button" class="settings-icon-btn" data-pv-dl="${escapeHtml(p.name)}" title="Baixar foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg></button>` : "";
    return `<div class="settings-item">${av}<span class="settings-item-name">${escapeHtml(p.name)}${guest}</span><div class="settings-item-actions">${dl}</div></div>`;
  }).join("");
}
function renderPeopleViewModal() {
  const box = gabBox("people-view-container");
  if (!state.peopleViewOpen) { box.innerHTML = ""; return; }
  box.innerHTML = `
    <div class="overlay" data-close-pv>
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title-block">
            <div class="modal-eyebrow">Consulta</div>
            <div class="modal-title">Participantes</div>
          </div>
          <button class="modal-close" data-close-pv><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <div class="modal-body">
          <input id="pv-search" class="input" type="search" placeholder="Buscar participante…" autocomplete="off" style="margin-bottom:10px;">
          <div id="pv-list">${peopleViewListHtml()}</div>
        </div>
      </div>
    </div>`;
  const bindList = () => {
    box.querySelectorAll("[data-pv-view]").forEach(el => el.addEventListener("click", () => {
      const p = state.people.find(x => masterKey(x.name) === masterKey(el.dataset.pvView)); if (!p || !p.photo) return;
      openImageLightbox(p.photo, p.name, slugFilename(p.name, "foto"), null);
    }));
    box.querySelectorAll("[data-pv-dl]").forEach(el => el.addEventListener("click", () => {
      const p = state.people.find(x => masterKey(x.name) === masterKey(el.dataset.pvDl)); if (!p || !p.photo) return;
      downloadDataUrl(p.photo, slugFilename(p.name, "foto"));
    }));
  };
  bindList();
  box.querySelectorAll("[data-close-pv]").forEach(el => el.addEventListener("click", () => { state.peopleViewOpen = false; renderPeopleViewModal(); }));
  box.querySelector("#pv-search").addEventListener("input", (e) => {
    state.peopleViewQ = e.target.value; box.querySelector("#pv-list").innerHTML = peopleViewListHtml(); bindList();
  });
}

$("#settings-btn").addEventListener("click", () => {
  state.showSettings = true;
  editingItem = null;
  render();
});
$("#show-all-btn").addEventListener("click", () => {
  state.selectedMinistries = new Set(Object.keys(getAllMinistries()));
  recomputeSearchMatches();
  render();
});
$("#hide-all-btn").addEventListener("click", () => {
  state.selectedMinistries.clear();
  recomputeSearchMatches();
  render();
});
$("#weekdays-show-all-btn").addEventListener("click", () => {
  state.selectedWeekdays = new Set([0, 1, 2, 3, 4, 5, 6]);
  recomputeSearchMatches();
  render();
});
$("#weekdays-hide-all-btn").addEventListener("click", () => {
  state.selectedWeekdays.clear();
  recomputeSearchMatches();
  render();
});

// Inputs de busca — debounce simples para evitar render a cada tecla
let searchDebounceTimer = null;
function scheduleSearchUpdate(key, value) {
  state[key] = value;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    recomputeSearchMatches();
    render();
  }, 180);
}
$("#search-text").addEventListener("input", (e) => scheduleSearchUpdate("searchText", e.target.value));
$("#search-preacher").addEventListener("input", (e) => scheduleSearchUpdate("searchPreacher", e.target.value));
$("#search-location").addEventListener("input", (e) => scheduleSearchUpdate("searchLocation", e.target.value));
$("#clear-search-btn").addEventListener("click", () => {
  state.searchText = "";
  state.searchPreacher = "";
  state.searchLocation = "";
  state.searchMatches = [];
  state.searchPos = -1;
  $("#search-text").value = "";
  $("#search-preacher").value = "";
  $("#search-location").value = "";
  render();
});

// Botão "×" individual de cada campo (limpa só aquele campo) + select-ao-focar
document.querySelectorAll(".search-input-wrap").forEach(wrap => {
  const input = wrap.querySelector(".search-input");
  const btn   = wrap.querySelector(".search-clear");
  if (!input || !btn) return;
  // Ao focar com valor: seleciona tudo (permite digitar pra substituir
  // e força a dropdown do <datalist> a reabrir após qualquer toque de tecla)
  input.addEventListener("focus", () => {
    if (input.value.length > 0) input.select();
  });
  // Clicar no "×": limpa, foca e dispara o evento input pra recomputar busca
  btn.addEventListener("mousedown", (e) => {
    // Usa mousedown pra evitar perder o foco do input antes do clique processar
    e.preventDefault();
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  });
});

// Navegação ◀ ▶ pelos resultados da busca
function goToMatch(delta) {
  const total = state.searchMatches.length;
  if (total === 0) return;
  if (state.searchPos < 0) {
    state.searchPos = delta > 0 ? 0 : total - 1;
  } else {
    state.searchPos = (state.searchPos + delta + total) % total;
  }
  navigateToCurrentMatch();
}
$("#search-next-btn").addEventListener("click", () => goToMatch(+1));
$("#search-prev-btn").addEventListener("click", () => goToMatch(-1));

// Enter / Shift+Enter em qualquer um dos inputs de busca também navega
function attachEnterNavigation(input) {
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    // Garantir que o debounce já processou o último valor
    clearTimeout(searchDebounceTimer);
    state[input === $("#search-text") ? "searchText"
        : input === $("#search-preacher") ? "searchPreacher"
        : "searchLocation"] = input.value;
    recomputeSearchMatches();
    if (state.searchMatches.length > 0) {
      goToMatch(e.shiftKey ? -1 : +1);
    } else {
      render();
    }
  });
}
attachEnterNavigation($("#search-text"));
attachEnterNavigation($("#search-preacher"));
attachEnterNavigation($("#search-location"));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (state.editingGab) { state.editingGab = null; renderGabModal(); }
    else if (state.gabAvailOpen) { state.gabAvailOpen = null; renderGabAvailModal(); }
    else if (state.peopleViewOpen) { state.peopleViewOpen = false; renderPeopleViewModal(); }
    else if (state.gabMsgOpen) { state.gabMsgOpen = null; renderGabMsgModal(); }
    else if (state.gabShareOpen) { state.gabShareOpen = null; renderGabShareModal(); }
    else if (state.leadersOpen) { state.leadersOpen = false; renderLeadersModal(); }
    else if (state.gabListOpen) { state.gabListOpen = false; renderGabListModal(); }
    else if (state.editingEvent) { state.editingEvent = null; renderEventModal(); }
    else if (state.selectedDay) { state.selectedDay = null; renderDayModal(); }
    else if (state.showSettings) { state.showSettings = false; editingItem = null; render(); }
  }
});

// Sincroniza a altura do topbar+toolbar com CSS vars para o sticky encaixar
function syncStickyOffsets() {
  const root = document.documentElement.style;
  const tb = document.querySelector(".topbar");
  if (tb) {
    const h = Math.round(tb.getBoundingClientRect().height);
    root.setProperty("--topbar-h", h + "px");
  }
  const tl = document.querySelector(".toolbar");
  if (tl) {
    // Inclui margin-bottom para que .weekdays grude exatamente abaixo do toolbar
    const cs = getComputedStyle(tl);
    const h = tl.getBoundingClientRect().height + (parseFloat(cs.marginBottom) || 0);
    root.setProperty("--toolbar-h", Math.round(h) + "px");
  }
}
window.addEventListener("resize", syncStickyOffsets);
// ResizeObserver pega mudanças de altura por wrap (ex.: girar o celular ou redimensionar muito)
if (typeof ResizeObserver !== "undefined") {
  const topbarEl = document.querySelector(".topbar");
  const toolbarEl = document.querySelector(".toolbar");
  const ro = new ResizeObserver(syncStickyOffsets);
  if (topbarEl) ro.observe(topbarEl);
  if (toolbarEl) ro.observe(toolbarEl);
}

// Carrega dados salvos no navegador (se houver) ANTES do primeiro render
loadPersistedState();

// ════════════════════════════════════════════════════════════════════════════
// BINDINGS — Telas de autenticação
// ════════════════════════════════════════════════════════════════════════════
function switchAuthMode(mode) {
  ["google", "email", "register"].forEach(m => {
    $(`#auth-mode-${m}`)?.classList.toggle("hidden", m !== mode);
  });
  state.auth.loginError = "";
  $("#auth-error")?.classList.add("hidden");
}

$("#auth-google-btn")?.addEventListener("click", () => loginWithGoogle());
$("#auth-show-email")?.addEventListener("click", () => switchAuthMode("email"));
$("#auth-back-google")?.addEventListener("click", () => switchAuthMode("google"));
$("#auth-show-register")?.addEventListener("click", () => switchAuthMode("register"));
$("#auth-back-login")?.addEventListener("click", () => switchAuthMode("email"));

$("#auth-email-login-btn")?.addEventListener("click", () => {
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  if (!email || !password) {
    state.auth.loginError = "Preencha email e senha.";
    renderAuthScreens();
    return;
  }
  loginWithEmail(email, password);
});
// Enter no formulário de login
["#auth-email", "#auth-password"].forEach(sel => {
  $(sel)?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#auth-email-login-btn")?.click();
  });
});

$("#auth-register-btn")?.addEventListener("click", () => {
  const email = $("#auth-reg-email").value.trim();
  const p1 = $("#auth-reg-password").value;
  const p2 = $("#auth-reg-password2").value;
  if (!email || !p1) {
    state.auth.loginError = "Preencha todos os campos.";
    renderAuthScreens(); return;
  }
  if (p1.length < 6) {
    state.auth.loginError = "Senha precisa ter pelo menos 6 caracteres.";
    renderAuthScreens(); return;
  }
  if (p1 !== p2) {
    state.auth.loginError = "As senhas não conferem.";
    renderAuthScreens(); return;
  }
  registerWithEmail(email, p1);
});
["#auth-reg-email", "#auth-reg-password", "#auth-reg-password2"].forEach(sel => {
  $(sel)?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#auth-register-btn")?.click();
  });
});

$("#auth-forgot")?.addEventListener("click", () => {
  const email = $("#auth-email").value.trim();
  if (!email) {
    state.auth.loginError = "Digite seu email primeiro.";
    renderAuthScreens(); return;
  }
  resetPassword(email);
});

$("#auth-pending-logout")?.addEventListener("click", () => doLogout());

// Fecha o menu do usuário ao clicar fora
document.addEventListener("click", (e) => {
  const badge = $("#user-badge");
  const menu = $("#user-menu");
  if (badge && menu && !badge.contains(e.target)) {
    menu.classList.add("hidden");
  }
});

render();
syncStickyOffsets();

