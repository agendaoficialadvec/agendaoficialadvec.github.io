// Configuração da igreja — ADVEC Nome da Igreja
// Tudo que é DIFERENTE entre as igrejas fica aqui. O restante do código é compartilhado (pasta ../core).

// ─────────────── Estrutura de cultos (padrão da agenda) ───────────────
// ⚠️ MODELO: ajuste os dias, horários e nomes para a sua igreja. Cada igreja tem o seu bloco.
//   • Domingo: EDP 9h, Celebração 10h e 18h30; 1º domingo = Santa Ceia (transmissão).
//   • Terça: Culto da Palavra 20h  |  Quinta: Culto da Vitória 20h  |  3ª quarta: Santa Ceia 20h.
// Dia da semana: 0=domingo, 1=segunda, 2=terça, 3=quarta, 4=quinta, 5=sexta, 6=sábado.
// Mudanças que acontecerem depois: use "Nova mudança" na aba Cultos Fixos (não precisa mexer aqui).
const schedule = {
  sunday: {},   // ex.: { santaCeiaMorningOnlyFrom: "2027-01-01" } = Santa Ceia só de manhã a partir da data

  movable: [
    { templateId: "qua_palavra_2000",   label: "Culto da Palavra",       nativeDow: 2 },
    { templateId: "seg_vit_2000",       label: "Culto da Vitória",       nativeDow: 4 },
    { templateId: "qua_santaceia_2000", label: "Santa Ceia (3ª do mês)", nativeDow: 3, monthly: true },
  ],

  weekdayEvents({ dateStr, date, dow, template, effectiveDowFor, occursOnDate, isThirdWeekdayOfMonth }) {
    const ev = [];
    const santaCeiaDow = effectiveDowFor("qua_santaceia_2000", 3, dateStr);
    const isSantaCeiaDay = santaCeiaDow >= 0 && dow === santaCeiaDow && isThirdWeekdayOfMonth(date, santaCeiaDow);
    if (isSantaCeiaDay) {
      ev.push(template("qua_santaceia_2000", "Santa Ceia", "20:00", "SANTA_CEIA", ["preacher", "location"],
        { location: "Advec Nome da Igreja", preacher: "" }));
    }
    if (occursOnDate("qua_palavra_2000", 2, dateStr, dow) && !isSantaCeiaDay) {
      ev.push(template("qua_palavra_2000", "Culto da Palavra", "20:00", "CULTOS", ["preacher"]));
    }
    if (occursOnDate("seg_vit_2000", 4, dateStr, dow) && !isSantaCeiaDay) {
      ev.push(template("seg_vit_2000", "Culto da Vitória", "20:00", "CULTOS", ["preacher"]));
    }
    return ev;
  },

  hints: [],
  description: 'Estrutura padrão da agenda: Culto da Palavra na terça, Culto da Vitória na quinta e Santa Ceia na 3ª quarta. Use "Nova mudança" só quando algo mudar.',
};

export default {
  slug: "advecnovaigreja",                    // nome da pasta (usado em caches do navegador)
  churchName: "ADVEC Nome da Igreja",
  shortName: "Nome da Igreja",
  leaderName: "Pr. Nome do Dirigente",           // dirigente padrão (o administrador pode trocar na própria agenda)
  viceName: "",
  adminEmail: "wllnbrgs@gmail.com",    // vira administrador no primeiro login
  backupApp: "agenda-advec-novaigreja",
  agendaStart: "2026-12-01",                // meses anteriores ficam desativados
  defaultLocation: "Advec Nome da Igreja",
  defaultLocations: ["Advec NOME-DA-IGREJA", "Advec Brasília", "Advec Sobradinho", "Advec Valparaíso", "Advec Planaltina", "Outro local"],
  autoPinNames: [],   // pastores fixados no topo da lista de pregadores
  // logo: "https://...",                   // opcional: logo própria (padrão: ../core/logo.jpg)
  // ⚠️ Projeto Firebase NOVO para cada igreja (veja COMO-ADICIONAR-IGREJA.md)
  firebase: {
      "apiKey": "COLE_AQUI_apiKey",
      "authDomain": "COLE_AQUI_authDomain",
      "projectId": "COLE_AQUI_projectId",
      "storageBucket": "COLE_AQUI_storageBucket",
      "messagingSenderId": "COLE_AQUI_messagingSenderId",
      "appId": "COLE_AQUI_appId"
  },
  schedule,
};
