// Configuração da igreja — ADVEC Planaltina
// Tudo que é DIFERENTE entre as igrejas fica aqui. O restante do código é compartilhado (pasta ../core).

// ─────────────── Estrutura de cultos (padrão da agenda) ───────────────
//   Agenda começa em 01/01/2027.
//   Domingo: igual às outras igrejas (EDP, Cultos de Celebração, Santa Ceia do 1º domingo em transmissão).
//   Quarta: "Quarta da Vitória" 20h | 3ª quarta: Santa Ceia 20h (Pr. Roni Lisboa)
//   3ª terça: Santa Ceia Regional 20h (Pr. Cesar Carreira, Advec Brasília) — igual às outras igrejas.
//   Profetizando: 04, 05 e 06/01/2027 (cadastrado como evento; sem culto semanal nesses dias).
//   Não há outros eventos fixos em Planaltina.
// Mudanças futuras: use "Nova mudança" na aba Cultos Fixos (não precisa mexer aqui).
const STRUCTURE_2027_FROM = "2027-01-01";
const PROFETIZANDO_DATES = ["2027-01-04", "2027-01-05", "2027-01-06"];

const schedule = {
  sunday: { santaCeiaMorningOnlyFrom: STRUCTURE_2027_FROM },

  movable: [
    { templateId: "seg_vit_2000",       label: "Quarta da Vitória",       nativeDow: 3 },
    { templateId: "qua_santaceia_2000", label: "Santa Ceia (3ª do mês)", nativeDow: 3, monthly: true },
  ],

  baseDow(templateId, fallbackDow, dateStr) {
    return fallbackDow;
  },

  weekdayEvents({ dateStr, date, dow, template, effectiveDowFor, occursOnDate, isThirdWeekdayOfMonth }) {
    const ev = [];

    // Santa Ceia mensal: 3ª quarta, 20h, Pr. Roni Lisboa.
    const santaCeiaDow = effectiveDowFor("qua_santaceia_2000", 3, dateStr);
    const isSantaCeiaDay = santaCeiaDow >= 0 && dow === santaCeiaDow && isThirdWeekdayOfMonth(date, santaCeiaDow);
    if (isSantaCeiaDay) {
      ev.push(template("qua_santaceia_2000", "Santa Ceia", "20:00", "SANTA_CEIA", ["preacher", "location"],
        { location: "Advec Planaltina", preacher: "Pr. Roni Lisboa" }));
    }

    // Santa Ceia Regional (BSB): 3ª terça, 20h (igual às outras igrejas).
    const isRegionalDay = dow === 2 && date.getDate() >= 15 && date.getDate() <= 21;
    if (isRegionalDay) {
      ev.push(template("qui_sc_regional_2000", "Santa Ceia Regional", "20:00", "ADVEC_BSB", ["preacher"],
        { location: "Advec Brasília", preacher: "Pr. Cesar Carreira" }));
    }

    // Quarta da Vitória: não acontece na Santa Ceia nem na semana do Profetizando.
    const noWeekly = isSantaCeiaDay || isRegionalDay || PROFETIZANDO_DATES.includes(dateStr);
    if (occursOnDate("seg_vit_2000", 3, dateStr, dow) && !noWeekly) {
      ev.push(template("seg_vit_2000", "Quarta da Vitória", "20:00", "CULTOS", ["preacher"]));
    }
    return ev;
  },

  hints: [],
  description: 'Estrutura padrão da agenda: Quarta da Vitória na quarta (3ª quarta: Santa Ceia, Pr. Roni Lisboa) e Santa Ceia Regional na 3ª terça; domingos com EDP e Cultos de Celebração. Use "Nova mudança" só quando algo mudar.',
};

export default {
  slug: "advecplanaltina",                    // nome da pasta (usado em caches do navegador)
  churchName: "ADVEC Planaltina",
  shortName: "Planaltina",
  leaderName: "Pr. Roni Lisboa",           // dirigente padrão (o administrador pode trocar na própria agenda)
  viceName: "",
  adminEmail: "wllnbrgs@gmail.com",    // vira administrador no primeiro login
  backupApp: "agenda-advec-planaltina",
  agendaStart: "2027-01-01",                // meses anteriores ficam desativados
  defaultLocation: "Advec Planaltina",
  defaultLocations: ["Advec Planaltina", "Advec Brasília", "Advec Samambaia", "Advec Sobradinho", "Advec Taguatinga", "Advec Valparaíso", "Outro local"],
  autoPinNames: ["Pr. Roni Lisboa"],   // pastores fixados no topo da lista de pregadores
  // logo: "https://...",                   // opcional: logo própria (padrão: ../core/logo.jpg)
  // ⚠️ Projeto Firebase NOVO para esta igreja (veja CONFIGURAR-PLANALTINA.md)
  firebase: {
      "apiKey": "AIzaSyCB6Iev25EmoSEpsOKydu6LxhLj1oFr1ls",
      "authDomain": "agenda-advec-planaltina.firebaseapp.com",
      "projectId": "agenda-advec-planaltina",
      "storageBucket": "agenda-advec-planaltina.firebasestorage.app",
      "messagingSenderId": "120610858076",
      "appId": "1:120610858076:web:0d9e29319540565a89b299"
  },
  schedule,
};
