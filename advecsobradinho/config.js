// Configuração da igreja — ADVEC Sobradinho
// Tudo que é DIFERENTE entre as igrejas fica aqui. O restante do código é compartilhado (pasta ../core).

// ─────────────── Estrutura de cultos (padrão da agenda) ───────────────
//   Dez/2026 ......... Palavra: terça | Vitória: quinta | 3ª terça: Santa Ceia (Pr. Willian Borges)
//                      | 3ª quinta: Santa Ceia Regional (Pr. Cesar Carreira)
//   Jan/2027 em diante: Culto da Palavra deixa de existir | quinta: "Culto da Palavra e da Vitória"
//                      | 3ª terça: Santa Ceia Regional | 3ª quinta: Santa Ceia (Pr. Willian Borges)
//   A semana de 04 a 09/01/2027 fica como estava (Palavra na terça 05/01, Vitória na quinta 07/01).
// Mudanças futuras: use "Nova mudança" na aba Cultos Fixos (não precisa mexer aqui).
const STRUCTURE_2027_FROM = "2027-01-01";
const PALAVRA_VITORIA_FROM = "2027-01-10";

const schedule = {
  sunday: { santaCeiaMorningOnlyFrom: STRUCTURE_2027_FROM },

  // Cultos que podem ser movidos de dia pela tela. (templateIds mantidos: as escalas já cadastradas
  // ficam guardadas por templateId + data.)
  movable: [
    { templateId: "seg_vit_2000",       label: "Culto da Vitória (Palavra e Vitória em 2027)", nativeDow: 4 },
    { templateId: "qua_palavra_2000",   label: "Culto da Palavra",       nativeDow: 2 },
    { templateId: "qua_santaceia_2000", label: "Santa Ceia (3ª do mês)", nativeDow: 4, monthly: true },
  ],

  // Dia padrão (sem mudança cadastrada). -1 = não acontece.
  baseDow(templateId, fallbackDow, dateStr) {
    if (templateId === "qua_santaceia_2000") return dateStr >= STRUCTURE_2027_FROM ? 4 : 2;
    if (templateId === "qua_palavra_2000")   return dateStr >= PALAVRA_VITORIA_FROM ? -1 : 2;
    return fallbackDow;
  },

  weekdayEvents({ dateStr, date, dow, template, effectiveDowFor, occursOnDate, isThirdWeekdayOfMonth }) {
    const ev = [];

    // Santa Ceia mensal (3ª ocorrência do dia em vigor): 3ª terça até dez/2026 → 3ª quinta em 2027.
    const santaCeiaDow = effectiveDowFor("qua_santaceia_2000", 4, dateStr);
    const isSantaCeiaDay = santaCeiaDow >= 0 && dow === santaCeiaDow && isThirdWeekdayOfMonth(date, santaCeiaDow);
    if (isSantaCeiaDay) {
      ev.push(template("qua_santaceia_2000", "Santa Ceia", "20:00", "SANTA_CEIA", ["preacher", "location"],
        { location: "Advec Sobradinho", preacher: "Pr. Willian Borges" }));
    }

    // Santa Ceia Regional (BSB): 3ª quinta em dez/2026; 3ª TERÇA a partir de 01/01/2027.
    const regionalDow = dateStr >= STRUCTURE_2027_FROM ? 2 : 4;
    const isRegionalDay = dow === regionalDow && date.getDate() >= 15 && date.getDate() <= 21;
    if (isRegionalDay) {
      ev.push(template("qui_sc_regional_2000", "Santa Ceia Regional", "20:00", "ADVEC_BSB", ["preacher"],
        { location: "Advec Brasília", preacher: "Pr. Cesar Carreira" }));
    }

    // Cultos semanais: no dia de Santa Ceia (local ou Regional) o culto semanal não acontece.
    if (occursOnDate("seg_vit_2000", 4, dateStr, dow) && !isSantaCeiaDay && !isRegionalDay) {
      ev.push(template("seg_vit_2000", dateStr >= PALAVRA_VITORIA_FROM ? "Culto da Palavra e da Vitória" : "Culto da Vitória",
        "20:00", "CULTOS", ["preacher"]));
    }
    if (occursOnDate("qua_palavra_2000", 2, dateStr, dow) && !isSantaCeiaDay && !isRegionalDay) {
      ev.push(template("qua_palavra_2000", "Culto da Palavra", "20:00", "CULTOS", ["preacher"]));
    }
    return ev;
  },

  // Avisos mostrados na aba Cultos Fixos enquanto a data não chegou
  hints: [
    { templateId: "qua_santaceia_2000", before: STRUCTURE_2027_FROM,
      html: ({ dowPhrase }) => `a partir de 01/01/2027, passa a ser <strong>${dowPhrase(4, true)}</strong> <em style="color: var(--muted);">(padrão da agenda)</em>` },
    { templateId: "qua_palavra_2000", before: PALAVRA_VITORIA_FROM,
      html: () => `a partir de 10/01/2027, <strong>deixa de acontecer</strong> <em style="color: var(--muted);">(padrão da agenda; a quinta vira “Culto da Palavra e da Vitória”)</em>` },
  ],

  description: 'Estrutura padrão da agenda: Culto da Palavra na terça (até 05/01/2027), Culto da Vitória na quinta (a partir de 10/01/2027, "Culto da Palavra e da Vitória") e Santa Ceia mensal (3ª terça até dez/2026, 3ª quinta a partir de 01/01/2027). Use "Nova mudança" só quando algo mudar.',
};

export default {
  slug: "advecsobradinho",                    // nome da pasta (usado em caches do navegador)
  churchName: "ADVEC Sobradinho",
  shortName: "Sobradinho",
  leaderName: "Pr. Willian Borges",           // dirigente padrão (o administrador pode trocar na própria agenda)
  viceName: "",
  adminEmail: "wllnbrgs@gmail.com",    // vira administrador no primeiro login
  backupApp: "agenda-advec-sobradinho",
  agendaStart: "2026-12-01",                // meses anteriores ficam desativados
  defaultLocation: "Advec Sobradinho",
  defaultLocations: ["Advec Sobradinho", "Advec Brasília", "Advec Planaltina", "Advec Samambaia", "Advec Valparaíso", "Advec Taguatinga", "Outro local"],
  autoPinNames: ["Pr. Márcio Nascimento", "Dc. Willian Borges"],   // pastores fixados no topo da lista de pregadores
  // logo: "https://...",                   // opcional: logo própria (padrão: ../core/logo.jpg)
  // Projeto Firebase PRÓPRIO desta igreja (banco, usuários e regras separados)
  firebase: {
      "apiKey": "AIzaSyCbPaoAz3p2FcbWg1pnCMdlj6asE6m7pf0",
      "authDomain": "agenda-advec-sobradinho.firebaseapp.com",
      "projectId": "agenda-advec-sobradinho",
      "storageBucket": "agenda-advec-sobradinho.firebasestorage.app",
      "messagingSenderId": "91451080116",
      "appId": "1:91451080116:web:4bf3679da1ce6a7b1fc6e1"
  },
  schedule,
};
