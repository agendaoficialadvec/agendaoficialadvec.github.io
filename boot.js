// Inicializa a agenda de uma igreja: confere o config.js, monta a página e carrega o app.
import THEME from "./theme.js";

const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function showSetupMessage(CFG, why) {
  document.body.innerHTML = `
    <div style="max-width: 560px; margin: 12vh auto; padding: 28px; font-family: system-ui, sans-serif; text-align: center; color: #143240;">
      <h1 style="font-size: 22px; margin: 0 0 10px;">Agenda ${esc(CFG && CFG.churchName || "ADVEC")}</h1>
      <p style="line-height: 1.5; color: #555;">${why}<br>Siga o passo a passo do arquivo <strong>COMO-ADICIONAR-IGREJA.md</strong>.</p>
    </div>`;
}

export async function start(CFG) {
  try {
    if (!CFG || !CFG.firebase || String(CFG.firebase.apiKey || "").startsWith("COLE_AQUI")) {
      showSetupMessage(CFG, "Falta colar os dados do Firebase no arquivo <strong>config.js</strong> desta pasta (bloco <code>firebase</code>).");
      return;
    }
    window.AGENDA_CONFIG = CFG;

    const base = new URL("./", import.meta.url);

    // Versão do sistema (core/version.json, lido sempre do servidor). Vai na URL dos arquivos para o
    // navegador nunca ficar com cópia antiga depois de uma atualização.
    let ver = "0";
    try {
      const vr = await fetch(new URL("version.json", base) + "?t=" + Date.now(), { cache: "no-store" });
      if (vr.ok) ver = String((await vr.json()).v || "0");
    } catch (_) {}
    const q = "?v=" + encodeURIComponent(ver);
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = new URL("app.css", base).href + q;
    document.head.appendChild(css);
    const logoSrc = CFG.logo || new URL("logo.jpg", base).href;
    const res = await fetch(new URL("body.html", base) + q);
    if (!res.ok) throw new Error("body.html: HTTP " + res.status);
    let html = await res.text();
    const tokens = {
      CHURCH_NAME: CFG.churchName, CHURCH_SHORT: CFG.shortName, LEADER_NAME: CFG.leaderName, LOGO_SRC: logoSrc,
      YEAR: THEME.year, YEAR_SCRIPT: THEME.yearScript, YEAR_SHOUT: THEME.yearShout,
      VERSE_TITLE: THEME.verseTitle, VERSE_REF: THEME.verseRef,
    };
    for (const [k, val] of Object.entries(tokens)) html = html.split("{{" + k + "}}").join(esc(val));
    document.body.innerHTML = html;
    if (CFG.churchName) document.title = CFG.churchName + " — Agenda";

    // Dirigentes guardados no aparelho (gravados quando a agenda carrega): evita o "pisca" ao abrir
    try {
      const l = JSON.parse(localStorage.getItem("advec_leaders_" + CFG.slug) || "null");
      if (l) {
        if (l.l) document.getElementById("hdr-leader").textContent = l.l;
        if (l.v) {
          document.getElementById("hdr-vice").textContent = l.v;
          document.getElementById("hdr-vice-row").style.display = "";
        }
      }
    } catch (_) {}

    await import("./app.js" + q);
  } catch (err) {
    console.error("[agenda] falha ao iniciar:", err);
    showSetupMessage(CFG, "Não foi possível carregar a agenda (" + esc(err && err.message || err) + "). Atualize a página com Ctrl + Shift + R.");
  }
}
