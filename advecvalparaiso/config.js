// Configuração da igreja — ADVEC Valparaíso
// Tudo que é DIFERENTE entre as igrejas fica aqui. O restante do código é compartilhado (pasta ../core).

// ─────────────── Estrutura de cultos (padrão da agenda) ───────────────
//   Dez/2026 ......... Segunda: Culto da Palavra (3ª segunda: Santa Ceia, Pr. Márcio Nascimento)
//                      | Quarta: Culto da Vitória | 3ª quinta: Santa Ceia Regional (Pr. Cesar Carreira)
//   Jan/2027 em diante: Culto da Palavra (segunda) deixa de existir | Quarta: "Culto da Palavra e da
//                      Vitória" (3ª quarta: Santa Ceia, Pr. Márcio Nascimento)
//                      | 3ª terça: Santa Ceia Regional (Pr. Cesar Carreira)
//   Semana do Profetizando (04 a 06/01/2027): cadastrada como evento; sem culto semanal nesses dias.
// Mudanças futuras: use "Nova mudança" na aba Cultos Fixos (não precisa mexer aqui).
const STRUCTURE_2027_FROM = "2027-01-01";
const PALAVRA_VITORIA_FROM = "2027-01-01";
const PROFETIZANDO_DATES = ["2027-01-04", "2027-01-05", "2027-01-06"];

const schedule = {
  sunday: { santaCeiaMorningOnlyFrom: STRUCTURE_2027_FROM },

  movable: [
    { templateId: "seg_vit_2000",       label: "Culto da Vitória (Palavra e Vitória em 2027)", nativeDow: 3 },
    { templateId: "qua_palavra_2000",   label: "Culto da Palavra",       nativeDow: 1 },
    { templateId: "qua_santaceia_2000", label: "Santa Ceia (3ª do mês)", nativeDow: 3, monthly: true },
  ],

  baseDow(templateId, fallbackDow, dateStr) {
    if (templateId === "qua_santaceia_2000") return dateStr >= STRUCTURE_2027_FROM ? 3 : 1;
    if (templateId === "qua_palavra_2000")   return dateStr >= PALAVRA_VITORIA_FROM ? -1 : 1;
    return fallbackDow;
  },

  weekdayEvents({ dateStr, date, dow, template, effectiveDowFor, occursOnDate, isThirdWeekdayOfMonth }) {
    const ev = [];

    // Santa Ceia mensal: 3ª segunda até dez/2026 → 3ª quarta a partir de 01/01/2027.
    const santaCeiaDow = effectiveDowFor("qua_santaceia_2000", 3, dateStr);
    const isSantaCeiaDay = santaCeiaDow >= 0 && dow === santaCeiaDow && isThirdWeekdayOfMonth(date, santaCeiaDow);
    if (isSantaCeiaDay) {
      ev.push(template("qua_santaceia_2000", "Santa Ceia", "20:00", "SANTA_CEIA", ["preacher", "location"],
        { location: "Advec Valparaíso", preacher: "Pr. Márcio Nascimento" }));
    }

    // Santa Ceia Regional (BSB): 3ª quinta em dez/2026; 3ª TERÇA a partir de 01/01/2027.
    const regionalDow = dateStr >= STRUCTURE_2027_FROM ? 2 : 4;
    const isRegionalDay = dow === regionalDow && date.getDate() >= 15 && date.getDate() <= 21;
    if (isRegionalDay) {
      ev.push(template("qui_sc_regional_2000", "Santa Ceia Regional", "20:00", "ADVEC_BSB", ["preacher"],
        { location: "Advec Brasília", preacher: "Pr. Cesar Carreira" }));
    }

    // Cultos semanais: não acontecem nos dias de Santa Ceia (local ou Regional) nem na semana do Profetizando.
    const noWeekly = isSantaCeiaDay || isRegionalDay || PROFETIZANDO_DATES.includes(dateStr);
    if (occursOnDate("seg_vit_2000", 3, dateStr, dow) && !noWeekly) {
      ev.push(template("seg_vit_2000", dateStr >= PALAVRA_VITORIA_FROM ? "Culto da Palavra e da Vitória" : "Culto da Vitória",
        "20:00", "CULTOS", ["preacher"]));
    }
    if (occursOnDate("qua_palavra_2000", 1, dateStr, dow) && !noWeekly) {
      ev.push(template("qua_palavra_2000", "Culto da Palavra", "20:00", "CULTOS", ["preacher"]));
    }
    return ev;
  },

  hints: [
    { templateId: "qua_santaceia_2000", before: STRUCTURE_2027_FROM,
      html: ({ dowPhrase }) => `a partir de 01/01/2027, passa a ser <strong>${dowPhrase(3, true)}</strong> <em style="color: var(--muted);">(padrão da agenda)</em>` },
    { templateId: "qua_palavra_2000", before: PALAVRA_VITORIA_FROM,
      html: () => `a partir de 01/01/2027, <strong>deixa de acontecer</strong> <em style="color: var(--muted);">(padrão da agenda; a quarta vira “Culto da Palavra e da Vitória”)</em>` },
  ],

  description: 'Estrutura padrão da agenda: Culto da Palavra na segunda e Culto da Vitória na quarta (até dez/2026), com Santa Ceia mensal na 3ª segunda; a partir de 01/01/2027, "Culto da Palavra e da Vitória" na quarta (Santa Ceia na 3ª quarta). Use "Nova mudança" só quando algo mudar.',
};

export default {
  slug: "advecvalparaiso",                    // nome da pasta (usado em caches do navegador)
  churchName: "ADVEC Valparaíso",
  shortName: "Valparaíso",
  leaderName: "Pr. Márcio Nascimento",           // dirigente padrão (o administrador pode trocar na própria agenda)
  viceName: "",
  adminEmail: "wllnbrgs@gmail.com",    // vira administrador no primeiro login
  backupApp: "agenda-advec-valparaiso",
  agendaStart: "2026-12-01",                // meses anteriores ficam desativados
  defaultLocation: "Advec Valparaíso",
  defaultLocations: ["Advec Valparaíso", "Advec Brasília", "Advec Planaltina", "Advec Samambaia", "Advec Sobradinho", "Advec Taguatinga", "Outro local"],
  autoPinNames: ["Pr. Márcio Nascimento"],   // pastores fixados no topo da lista de pregadores
  // logo: "https://...",                   // opcional: logo própria (padrão: ../core/logo.jpg)
  // Projeto Firebase PRÓPRIO desta igreja (banco, usuários e regras separados)
  firebase: {
      "apiKey": "AIzaSyBQSpZan9L1eHwbdegQ_zICnDuAfB1co4E",
      "authDomain": "agenda-advec-valparaiso.firebaseapp.com",
      "projectId": "agenda-advec-valparaiso",
      "storageBucket": "agenda-advec-valparaiso.firebasestorage.app",
      "messagingSenderId": "1097311861782",
      "appId": "1:1097311861782:web:c71457a1b4b72afb1a0937"
  },
  schedule,
};
