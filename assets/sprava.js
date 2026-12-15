// Administrace pro tátu: přihlášení, menu podle druhu zboží, úprava ceny u položky.
(() => {
  const $ = (id) => document.getElementById(id);
  const kc = (n) => new Intl.NumberFormat("cs-CZ").format(n) + " Kč";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const KLIC = "ekopaliva-sprava";

  let prihlaseni = null; // { jmeno, heslo }
  try { prihlaseni = JSON.parse(sessionStorage.getItem(KLIC)); } catch {}
  let pole = [];
  let upravovany = null;

  /* ── přihlášení ── */
  const api = (telo) =>
    fetch("/api/cenik", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...prihlaseni, ...telo }) })
      .then(async (r) => ({ status: r.status, data: await r.json().catch(() => ({})) }));

  $("prihlaseni-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const tl = f.querySelector("button");
    $("prihlaseni-zprava").textContent = "";
    if (!f.jmeno.value.trim() || !f.heslo.value) { $("prihlaseni-zprava").textContent = "Vyplňte jméno i heslo."; return; }
    tl.disabled = true;
    tl.textContent = "Přihlašuji…";
    try {
      prihlaseni = { jmeno: f.jmeno.value.trim(), heslo: f.heslo.value };
      const { status, data } = await api({ akce: "prihlaseni" });
      if (!data.ok) {
        prihlaseni = null;
        $("prihlaseni-zprava").textContent = data.chyba ?? (status >= 500 ? "Server teď neodpovídá. Zkuste to za chvíli." : "Přihlášení se nepovedlo.");
        return;
      }
      sessionStorage.setItem(KLIC, JSON.stringify(prihlaseni));
      f.heslo.value = "";
      spust();
    } catch {
      prihlaseni = null;
      $("prihlaseni-zprava").textContent = "Nepodařilo se spojit se serverem. Zkontrolujte internet.";
    } finally {
      tl.disabled = false;
      tl.textContent = "Přihlásit";
    }
  });

  function odhlas(zprava = "") {
    sessionStorage.removeItem(KLIC);
    prihlaseni = null;
    $("aplikace").hidden = true;
    $("prihlaseni").hidden = false;
    $("prihlaseni-zprava").textContent = zprava;
    $("prihlaseni-form").jmeno.focus();
  }
  $("odhlasit").addEventListener("click", () => odhlas());

  /* ── načtení a zobrazení ── */
  async function spust() {
    $("prihlaseni").hidden = true;
    $("aplikace").hidden = false;
    $("uzivatel").textContent = prihlaseni.jmeno;
    try {
      const r = await fetch("/api/cenik", { cache: "no-store" });
      const d = await r.json();
      pole = d.pole;
      $("platnost").textContent = `Ceny platí od ${d.platnost}`;
    } catch {
      oznam("Ceník se nepodařilo načíst. Obnovte stránku.", true);
    }
    vykresli();
  }

  const aktualniSekce = () => (window.SEKCE[location.hash.slice(1)] ? location.hash.slice(1) : "drevo");
  window.addEventListener("hashchange", () => { upravovany = null; skryjOznameni(); vykresli(); });

  function vykresli() {
    const sekce = aktualniSekce();
    $("nadpis-sekce").textContent = window.SEKCE[sekce];
    document.querySelectorAll(".adm-menu a").forEach((a) => a.setAttribute("aria-current", a.dataset.sekce === sekce ? "true" : "false"));
    $("polozky").innerHTML = pole
      .filter((p) => p.sekce === sekce)
      .map((p) => p.klic === upravovany
        ? `<tr class="je-upravovano" data-klic="${p.klic}">
            <td>${esc(p.polozka).replace(/ (\d+) cm/g, " $1\u00a0cm")}</td><td>${esc(p.jednotka)}</td>
            <td class="adm-cislo"><input type="text" inputmode="numeric" value="${p.cena}" aria-label="Nová cena: ${esc(p.polozka)}"> Kč</td>
            <td class="adm-akce"><button type="button" class="tlacitko adm-tl adm-tl--hlavni" data-akce="ulozit">Uložit</button><button type="button" class="tlacitko adm-tl adm-tl--vedlejsi" data-akce="zrusit">Zrušit</button></td>
          </tr>`
        : `<tr data-klic="${p.klic}">
            <td>${esc(p.polozka).replace(/ (\d+) cm/g, " $1\u00a0cm")}</td><td>${esc(p.jednotka)}</td>
            <td class="adm-cislo">${kc(p.cena)}</td>
            <td class="adm-akce"><button type="button" class="tlacitko adm-tl adm-tl--vedlejsi" data-akce="upravit">Upravit</button></td>
          </tr>`)
      .join("");
    const vstup = $("polozky").querySelector("input");
    if (vstup) { vstup.focus(); vstup.select(); }
  }

  /* ── úprava ceny ── */
  $("polozky").addEventListener("click", (e) => {
    const tl = e.target.closest("button[data-akce]");
    if (!tl) return;
    const klic = tl.closest("tr").dataset.klic;
    if (tl.dataset.akce === "upravit") { upravovany = klic; skryjOznameni(); vykresli(); }
    if (tl.dataset.akce === "zrusit") { upravovany = null; vykresli(); }
    if (tl.dataset.akce === "ulozit") uloz(klic, tl);
  });
  $("polozky").addEventListener("keydown", (e) => {
    if (!e.target.matches("input")) return;
    if (e.key === "Enter") { e.preventDefault(); uloz(upravovany, $("polozky").querySelector('[data-akce="ulozit"]')); }
    if (e.key === "Escape") { upravovany = null; vykresli(); }
  });

  async function uloz(klic, tl) {
    const radek = $("polozky").querySelector(`tr[data-klic="${klic}"]`);
    const vstup = radek.querySelector("input");
    const n = Number(vstup.value.replace(/\s/g, "").replace(/kč/i, "").replace(",", "."));
    if (!Number.isInteger(n) || n < 1 || n > 99999) {
      vstup.setAttribute("aria-invalid", "true");
      oznam("Cena musí být celé číslo v korunách, třeba 1500.", true);
      vstup.focus();
      return;
    }
    const p = pole.find((x) => x.klic === klic);
    if (n === p.cena) { upravovany = null; vykresli(); return; }

    const ceny = Object.fromEntries(pole.map((x) => [x.klic, x.klic === klic ? n : x.cena]));
    tl.disabled = true;
    tl.textContent = "Ukládám…";
    try {
      const { status, data } = await api({ ceny });
      if (status === 401) return odhlas("Přihlášení vypršelo. Přihlaste se prosím znovu.");
      if (!data.ok) { oznam(data.chyba ?? "Uložení se nepovedlo. Zkuste to znovu.", true); return; }
      const stara = p.cena;
      p.cena = n;
      upravovany = null;
      $("platnost").textContent = `Ceny platí od ${data.platnost}`;
      vykresli();
      $("polozky").querySelector(`tr[data-klic="${klic}"]`)?.classList.add("je-ulozeno");
      oznam(data.sestaveni === "chyba"
        ? `Cena je uložená, ale web se nepodařilo obnovit. Dejte vědět Lukášovi.`
        : `Uloženo: ${p.polozka} ${kc(stara)} → ${kc(n)}. Na webu bude do dvou minut.`, data.sestaveni === "chyba");
    } catch {
      oznam("Nepodařilo se spojit se serverem. Zkontrolujte internet a zkuste to znovu.", true);
    } finally {
      if (tl.isConnected) { tl.disabled = false; tl.textContent = "Uložit"; }
    }
  }

  function oznam(text, chyba = false) {
    const o = $("oznameni");
    o.textContent = text;
    o.classList.toggle("je-chyba", chyba);
    o.hidden = false;
  }
  function skryjOznameni() { $("oznameni").hidden = true; }

  if (prihlaseni) spust();
  else $("prihlaseni-form").jmeno.focus();
})();
