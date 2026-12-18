// Kalkulačka ceny a odeslání poptávky (Ekopaliva Vít)
(() => {
  const { c } = JSON.parse(document.getElementById("data-cenik").textContent);
  const form = document.getElementById("poptavka");
  const seznam = document.getElementById("polozky");
  const souhrn = document.getElementById("souhrn");
  const obecInput = form.elements.obec;
  const obecInfo = document.getElementById("obec-info");
  const rukaPole = document.getElementById("ruka-pole");
  const chyba = document.getElementById("chyba");
  const tlacitko = document.getElementById("odeslat");

  const kc = (n) => new Intl.NumberFormat("cs-CZ").format(Math.round(n)) + " Kč";
  const cislo = (n) => String(n).replace(".", ",");
  const normal = (s) => s.toLocaleLowerCase("cs").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

  /* ── katalog zboží ── */
  const katalog = [];
  const DELKY = ["25", "33", "45", "50"];
  for (const d of ["tvrde", "mekke"]) {
    const x = c.drevo[d];
    for (const l of DELKY) {
      katalog.push({ id: `${d}-sypane-${l}`, skupina: "Palivové dřevo sypané", nazev: `${x.nazev} ${l} cm, sypané`, druh: "drevo", sypane: true,
        jednotky: [{ id: "sprm", nazev: "sprm", cena: x.sypane[l], palet: 0, zaloha: 0 }] });
    }
  }
  for (const d of ["tvrde", "mekke"]) {
    const x = c.drevo[d];
    for (const l of DELKY) {
      katalog.push({ id: `${d}-skladane-${l}`, skupina: "Palivové dřevo v paletách", nazev: `${x.nazev} ${l} cm, v paletě`, druh: "drevo",
        jednotky: [{ id: "paleta", nazev: `paleta (${cislo(c.paletaDrevoPrsm)} prm)`, cena: x.skladane[l] * c.paletaDrevoPrsm, palet: 1, zaloha: 0, info: `${kc(x.skladane[l])} za prm` }] });
    }
  }
  katalog.push({ id: "metrovky", skupina: "Palivové dřevo v paletách", nazev: "Smrkové metrovky, neštípané", druh: "drevo",
    jednotky: [{ id: "prm", nazev: "prm", cena: c.drevo.metrovky.cena, palet: 0, zaloha: 0 }] });
  const bp = (p, typ) => ({ id: p.id, skupina: typ, nazev: `${typ} ${p.nazev}`, druh: "bp",
    jednotky: [
      { id: "paleta", nazev: `paleta (${p.naPalete} bal.)`, cena: p.cena * p.naPalete, palet: 1, zaloha: c.zalohaPaleta, info: `${kc(p.cena)} za balení ${p.baleni}` },
      { id: "baleni", nazev: `balení ${p.baleni}`, cena: p.cena, palet: 0, zaloha: 0 },
    ] });
  c.brikety.forEach((p) => katalog.push(bp(p, "Brikety")));
  c.pelety.forEach((p) => katalog.push(bp(p, "Pelety")));
  c.doplnky.forEach((p) => katalog.push({ id: p.id, skupina: "Doplňky", nazev: `${p.nazev} ${p.baleni}`, druh: "doplnek",
    jednotky: [{ id: "baleni", nazev: "balení", cena: p.cena, palet: 0, zaloha: 0 }] }));
  const podleId = new Map(katalog.map((k) => [k.id, k]));

  const moznosti = (() => {
    const skupiny = [...new Set(katalog.map((k) => k.skupina))];
    return skupiny.map((s) => `<optgroup label="${s}">${katalog.filter((k) => k.skupina === s).map((k) => `<option value="${k.id}">${k.nazev}</option>`).join("")}</optgroup>`).join("");
  })();

  /* ── řádky zboží ── */
  let pocitadlo = 0;
  function pridejRadek(id = "tvrde-sypane-33") {
    const n = ++pocitadlo;
    const r = document.createElement("div");
    r.className = "polozka";
    r.innerHTML = `
      <label class="pole"><span>Zboží</span><select name="zbozi-${n}">${moznosti}</select></label>
      <label class="pole"><span>Jednotka</span><select name="jednotka-${n}"></select></label>
      <label class="pole"><span>Množství</span><input type="number" name="mnozstvi-${n}" min="1" max="500" step="1" value="2" inputmode="numeric"></label>
      <button type="button" class="polozka__odebrat">Odebrat</button>
      <p class="polozka__info"></p>`;
    seznam.append(r);
    const sel = r.querySelector("select");
    sel.value = podleId.has(id) ? id : "tvrde-sypane-33";
    naplnJednotky(r);
    if (podleId.get(sel.value).jednotky[0].id !== "sprm") r.querySelector("input").value = 1;
    sel.addEventListener("change", () => { naplnJednotky(r); prepocitej(); });
    r.querySelectorAll("select, input").forEach((el) => el.addEventListener("input", prepocitej));
    r.querySelector(".polozka__odebrat").addEventListener("click", () => { r.remove(); aktualizujOdebrat(); prepocitej(); });
    aktualizujOdebrat();
    prepocitej();
  }
  function naplnJednotky(r) {
    const k = podleId.get(r.querySelector("select").value);
    const j = r.querySelectorAll("select")[1];
    j.innerHTML = k.jednotky.map((u) => `<option value="${u.id}">${u.nazev}</option>`).join("");
    j.disabled = k.jednotky.length < 2;
  }
  function aktualizujOdebrat() {
    const radky = seznam.querySelectorAll(".polozka");
    radky.forEach((r) => (r.querySelector(".polozka__odebrat").hidden = radky.length < 2));
  }
  function nactiRadky() {
    return [...seznam.querySelectorAll(".polozka")].map((r) => {
      const [sel, jsel] = r.querySelectorAll("select");
      const k = podleId.get(sel.value);
      const u = k.jednotky.find((x) => x.id === jsel.value) ?? k.jednotky[0];
      const m = Math.max(0, Math.min(500, Math.round(Number(r.querySelector("input").value.replace(",", ".")) || 0)));
      r.querySelector(".polozka__info").textContent = `${kc(u.cena)} za ${u.nazev}${u.info ? ", tj. " + u.info : ""}${u.zaloha ? `, vratná záloha ${kc(u.zaloha)} za paletu` : ""}`;
      return { k, u, m, cena: u.cena * m, palet: u.palet * m, zaloha: u.zaloha * m };
    }).filter((x) => x.m > 0);
  }

  /* ── obec a doprava ── */
  function najdiObec() {
    if (!obecInput.value.trim() || !window.ekoDosah) return null;
    return window.ekoDosah.hned(obecInput.value);
  }

  let posledni = null;
  function prepocitej() {
    const radky = nactiRadky();
    const dovoz = form.elements.doprava.value === "dovoz";
    document.getElementById("dovoz-pole").hidden = !dovoz;
    const palet = radky.reduce((a, x) => a + x.palet, 0);
    rukaPole.hidden = !(dovoz && palet > 0);
    const ruka = dovoz && palet > 0 && form.elements.ruka.checked;

    const zbozi = radky.reduce((a, x) => a + x.cena, 0);
    const zaloha = radky.reduce((a, x) => a + x.zaloha, 0);
    const sypane = radky.filter((x) => x.k.sypane).reduce((a, x) => a + x.m, 0);
    const dosah = dovoz ? najdiObec() : null;
    const obec = dosah?.misto ?? null;

    let doprava = null, dopravaText = "";
    if (!dovoz) dopravaText = "Vyzvednete si v Lomničce";
    else if (!obecInput.value.trim()) dopravaText = "Vyplňte obec";
    else if (dosah?.stav === "ne") dopravaText = "Tam bohužel nevozíme";
    else if (!obec) dopravaText = "Cenu řekneme po telefonu";
    else dopravaText = `${cislo(Math.round(obec.km))} km z Lomničky, cenu řekneme po telefonu`;
    const slozeni = ruka ? palet * c.doprava.slozeniRukouPaleta : 0;

    if (dovoz && obecInput.value.trim()) {
      obecInfo.textContent = dosah ? dosah.text : "";
      obecInfo.dataset.stav = dosah?.stav ?? "";
    } else obecInfo.textContent = "";

    const upozorneni = [];
    if (dovoz && sypane > 0 && sypane < c.doprava.minSypaneSprm) upozorneni.push(`Sypané dřevo vozíme od ${c.doprava.minSypaneSprm} sprm.`);
    if (sypane > 12) upozorneni.push("Víc než 12 sprm povezeme na dvakrát nebo větším autem, domluvíme se.");
    if (palet > 8) upozorneni.push("Na víc než 8 palet pošleme kamion.");

    const celkem = zbozi + zaloha + (doprava ?? 0) + slozeni;
    posledni = { radky, dovoz, obec, doprava, dopravaText, slozeni, zbozi, zaloha, celkem, palet };

    if (!radky.length) {
      souhrn.innerHTML = `<p class="souhrn__prazdno">Vyberte zboží a množství.</p>`;
      return;
    }
    souhrn.innerHTML = `<table class="souhrn"><tbody>
      ${radky.map((x) => `<tr><td>${x.k.nazev}<small>${cislo(x.m)} × ${x.u.nazev}</small></td><td>${kc(x.cena)}</td></tr>`).join("")}
      ${zaloha ? `<tr><td>Vratná záloha za palety<small>${x(zaloha)}</small></td><td>${kc(zaloha)}</td></tr>` : ""}
      <tr><td>Doprava<small>${dopravaText}</small></td><td>${doprava != null ? kc(doprava) : dovoz ? "domluvou" : "0 Kč"}</td></tr>
      ${slozeni ? `<tr><td>Složení rukou<small>${palet} × ${kc(c.doprava.slozeniRukouPaleta)}</small></td><td>${kc(slozeni)}</td></tr>` : ""}
      <tr class="souhrn__celkem"><td>${dovoz ? "Celkem bez dopravy" : "Celkem"}</td><td>${kc(celkem)}</td></tr>
    </tbody></table>${upozorneni.map((u) => `<p class="chyba">${u}</p>`).join("")}`;
    function x(z) { return `${z / c.zalohaPaleta} × ${kc(c.zalohaPaleta)}, vrátíme ji`; }
  }

  /* ── odeslání ── */
  function oznac(el, spatne) { el.setAttribute("aria-invalid", spatne ? "true" : "false"); }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    chyba.hidden = true;
    const f = form.elements;
    const jmeno = f.jmeno.value.trim();
    const telefon = f.telefon.value.trim();
    const email = f.email.value.trim();
    const problemy = [];
    oznac(f.jmeno, jmeno.length < 2); if (jmeno.length < 2) problemy.push("jméno");
    const tel = telefon.replace(/[^\d+]/g, "");
    oznac(f.telefon, tel.replace(/\D/g, "").length < 9); if (tel.replace(/\D/g, "").length < 9) problemy.push("telefon");
    const emailSpatne = email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
    oznac(f.email, !!emailSpatne); if (emailSpatne) problemy.push("e-mail ve správném tvaru");
    if (!posledni?.radky.length) problemy.push("aspoň jedno zboží");
    if (f.doprava.value === "dovoz" && !f.obec.value.trim()) { problemy.push("obec, kam přivézt"); oznac(f.obec, true); } else oznac(f.obec, false);
    if (problemy.length) {
      chyba.textContent = "Doplňte prosím " + problemy.join(", ") + ".";
      chyba.hidden = false;
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    const p = posledni;
    const data = {
      polozky: p.radky.map((x) => ({ nazev: x.k.nazev, mnozstvi: x.m, jednotka: x.u.nazev, cena: x.cena })),
      zaloha: p.zaloha,
      doprava: { typ: p.dovoz ? "dovoz" : "odber", obec: p.obec?.obec ?? f.obec.value.trim(), km: p.obec?.km ?? null, cena: p.doprava, popis: p.dopravaText, slozeniRukou: p.slozeni },
      celkem: p.celkem,
      jmeno, telefon, email,
      adresa: f.adresa.value.trim(),
      poznamka: f.poznamka.value.trim(),
      web: f.web.value,
      stranka: location.href,
    };
    tlacitko.disabled = true;
    tlacitko.textContent = "Odesílám…";
    try {
      const odp = await fetch("/api/poptavka", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const vysledek = await odp.json().catch(() => ({}));
      if (!odp.ok) throw new Error(vysledek.chyba || "Poptávku se nepodařilo odeslat.");
      form.hidden = true;
      const hotovo = document.getElementById("hotovo");
      hotovo.hidden = false;
      hotovo.focus();
      window.scrollTo({ top: hotovo.getBoundingClientRect().top + scrollY - 100 });
    } catch (err) {
      chyba.innerHTML = `${err.message} Zavolejte nám prosím na <a href="tel:+420608827301">608 827 301</a>.`;
      chyba.hidden = false;
      tlacitko.disabled = false;
      tlacitko.textContent = "Odeslat poptávku";
    }
  });

  form.addEventListener("input", (e) => { if (e.target.closest(".krok") && !e.target.closest(".polozka")) prepocitej(); });
  form.addEventListener("change", prepocitej);

  const q = new URLSearchParams(location.search);
  const z = q.get("zbozi");
  pridejRadek(z ?? undefined);
  const r0 = seznam.querySelector(".polozka");
  if (r0 && q.get("jednotka")) { const j = r0.querySelectorAll("select")[1]; if ([...j.options].some((o) => o.value === q.get("jednotka"))) j.value = q.get("jednotka"); }
  const m0 = parseInt(q.get("mnozstvi"), 10);
  if (r0 && m0 > 0 && m0 <= 500) r0.querySelector("input").value = m0;
  const o0 = (q.get("obec") || "").trim();
  if (o0 && o0.length <= 60) obecInput.value = o0;
  prepocitej();
  document.getElementById("pridat").addEventListener("click", () => pridejRadek("podpalovac"));
  if (window.ekoDosah) {
    window.ekoDosah.naseptavac(document.getElementById("obce"));
    window.ekoDosah.pripraveno.then(prepocitej);
  }
})();
