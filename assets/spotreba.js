// Kalkulačka spotřeby paliva (Ekopaliva Vít).
// Stejný výpočet používá stránka v prohlížeči i sestavení webu (výchozí výsledek a časté dotazy).
//
// Zdroje hodnot (průzkum 15. 12. 2026):
// - teplo v dřevě: LWF Bayern, Merkblatt 12 „Der Energieinhalt von Holz“ (2024) a Merkblatt 20 „Scheitholz“ (2025), vlhkost 20 %
// - potřeba tepla domů: EkoWATT/EFEKT (MPO) „Energetická náročnost budov“, Porsenna, nZEB studie EFEKT 2018
// - otopné období: TZB-info, denostupně Brno-Tuřany a Tišnov-Hájek 2015–2025, ČSN 38 3350
// - teplá voda: TZB-info (ČSN EN 15316-3-1), 40–50 l na osobu a den
// - přitápění: BBSR/co2online „Die Zusatzheizung“ (2019), průměrně třetina potřeby tepla
// - účinnost spotřebičů: nařízení EU 2015/1185 a 2015/1189, Forest Research, LWF

export const DOMY = [
  { id: "nizkoenergeticky", nazev: "Nízkoenergetický dům", q: 40 },
  { id: "novostavba", nazev: "Novostavba po roce 2010", q: 60 },
  { id: "zatepleny", nazev: "Starší dům, zateplený, nová okna", q: 100 },
  { id: "devadesatky", nazev: "Dům z let 1990–2010, nezateplený", q: 140 },
  { id: "nezatepleny", nazev: "Dům ze 60. až 80. let, nezateplený", q: 200 },
  { id: "stary", nazev: "Starý dům nebo chalupa z kamene či cihel", q: 250 },
];

export const POLOHY = [
  { id: "nizina", nazev: "Brno a nižší polohy", f: 1 },
  { id: "vrchovina", nazev: "Tišnovsko a Blanensko", f: 1.1 },
  { id: "vysocina", nazev: "Vysočina nad 500 m", f: 1.2 },
];

export const REZIMY = [
  { id: "cely", nazev: "Vytápím tím celý dům", podil: 1 },
  { id: "vetsina", nazev: "Kamna vytopí většinu domu", podil: 0.6 },
  { id: "vecer", nazev: "Přitápím každý večer", podil: 0.3 },
  { id: "obcas", nazev: "Přitápím jen občas", podil: 0.15 },
  { id: "chalupa", nazev: "Chalupa na víkendy", podil: 0.35 },
];

export const SPOTREBICE = [
  { id: "kotel", nazev: "Zplyňovací kotel na dřevo", u: 0.85 },
  { id: "kotel-stary", nazev: "Starší kotel na dřevo (prohořívací)", u: 0.7 },
  { id: "kamna", nazev: "Krbová kamna nebo krbová vložka", u: 0.75 },
  { id: "kachlova", nazev: "Kachlová nebo akumulační kamna", u: 0.8 },
  { id: "krb", nazev: "Otevřený krb bez dvířek", u: 0.15 },
  { id: "pelety-kotel", nazev: "Peletový kotel", u: 0.9, pelety: true },
  { id: "pelety-kamna", nazev: "Peletová kamna", u: 0.88, pelety: true },
];

export const VYCHOZI = { plocha: 120, dum: "zatepleny", poloha: "vrchovina", rezim: "cely", spotrebic: "kotel", voda: false, osob: 4 };

// teplá voda: 1 000 kWh na osobu a rok, palivem se ohřívá jen v topné sezóně (asi 233 dní z 365)
export const VODA_OSOBA = 640;

// teplo v 1 prm při 20 % vody (LWF Bayern: buk 1 885 kWh, smrk 1 333 kWh), váha v kg.
// Sypaný metr přepočítáváme stejně jako zbytek webu: 1 prm = 1,6 sprm.
export const SYPANY = 1.6;
const metr = (prm, kgPrm) => ({ prm, kgPrm, sprm: Math.round(prm / SYPANY / 5) * 5, kgSprm: Math.round(kgPrm / SYPANY / 5) * 5 });
export const DREVO = { tvrde: metr(1880, 490), mekke: metr(1330, 330) };
export const DELKA = "33";

const desetinne = (s) => (s == null ? null : parseFloat(String(s).replace(",", ".")));

export function paliva(c) {
  const p = [];
  for (const d of ["tvrde", "mekke"]) {
    const x = c.drevo[d], e = DREVO[d], jmeno = d === "tvrde" ? "Tvrdé dřevo" : "Měkké dřevo";
    p.push({ id: `${d}-sypane`, nazev: `${jmeno} sypané`, skupina: "drevo", druh: d, jednotka: "sprm", kwh: e.sprm, kg: e.kgSprm, cena: x.sypane[DELKA], zbozi: `${d}-sypane-${DELKA}` });
    p.push({ id: `${d}-skladane`, nazev: `${jmeno} v paletě`, skupina: "drevo", druh: d, jednotka: "prm", kwh: e.prm, kg: e.kgPrm, cena: x.skladane[DELKA], zbozi: `${d}-skladane-${DELKA}`, paletaJednotek: c.paletaDrevoPrsm });
  }
  for (const [skupina, seznam, jmeno] of [["brikety", c.brikety, "Brikety"], ["pelety", c.pelety, "Pelety"]]) {
    for (const b of seznam) {
      const bal = desetinne(b.baleni);
      const mj = desetinne(b.vyhrevnost) ?? 16.5; // bez údaje výrobce: nejnižší hodnota podle normy ENplus
      p.push({ id: b.id, nazev: `${jmeno} ${b.nazev}`, skupina, jednotka: "t", kwh: (mj / 3.6) * 1000, mj, kg: 1000, cena: (b.cena / bal) * 1000,
        baleni: bal, cenaBaleni: b.cena, naPalete: b.naPalete, paletaKg: b.naPalete * bal, odhad: !b.vyhrevnost, zbozi: b.id });
    }
  }
  return p;
}

const najdi = (seznam, id) => seznam.find((x) => x.id === id) ?? seznam[0];

export function spocitej(c, v) {
  const dum = najdi(DOMY, v.dum), poloha = najdi(POLOHY, v.poloha), rezim = najdi(REZIMY, v.rezim), sp = najdi(SPOTREBICE, v.spotrebic);
  const plocha = Math.min(Math.max(Number(v.plocha) || 0, 10), 1000);
  const vytapeni = plocha * dum.q * poloha.f * rezim.podil;
  const voda = v.voda ? Math.min(Math.max(Number(v.osob) || 0, 1), 12) * VODA_OSOBA : 0;
  const teplo = vytapeni + voda;
  const vPalivu = teplo / sp.u;
  const radky = paliva(c)
    .filter((p) => (sp.pelety ? p.skupina === "pelety" : p.skupina !== "pelety"))
    .map((p) => radek(p, vPalivu))
    .sort((a, b) => a.cena - b.cena);
  return { teplo, vPalivu, radky, sp };
}

export function radek(p, kwh) {
  const mnozstvi = kwh / p.kwh;
  if (p.skupina === "drevo") return { p, mnozstvi, cena: mnozstvi * p.cena, palet: p.paletaJednotek ? mnozstvi / p.paletaJednotek : null };
  const kg = mnozstvi * 1000;
  return { p, mnozstvi, kg, baleni: Math.ceil(kg / p.baleni - 1e-9), cena: Math.ceil(kg / p.baleni - 1e-9) * p.cenaBaleni, palet: kg / p.paletaKg };
}

/* ── texty ── */
export const cislo = (n, des = 1) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: des }).format(n);
export const kc = (n) => new Intl.NumberFormat("cs-CZ").format(Math.round(n)) + "\u00a0Kč";
const kcZhruba = (n) => kc(n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10);
const metry = (n) => (n < 10 ? Math.max(0.5, Math.round(n * 2) / 2) : Math.round(n));
const sklon = (n, [a, b, c]) => (n === 1 ? a : n >= 2 && n <= 4 ? b : c);
const palety = (n) => { const k = Math.max(1, Math.round(n)); return `${k} ${sklon(k, ["paleta", "palety", "palet"])}`; };

export function mnozstviText(r) {
  if (r.p.skupina === "drevo") {
    const m = metry(r.mnozstvi);
    return `${cislo(m)} ${r.p.jednotka}` + (r.palet && r.palet >= 0.75 ? `, asi ${palety(r.palet)}` : "");
  }
  if (r.kg < 1000) return r.palet >= 0.75 ? `${cislo(Math.round(r.kg / 10) * 10, 0)} kg, asi 1 paleta` : `${cislo(Math.round(r.kg / 10) * 10, 0)} kg, ${r.baleni} balení`;
  return `${cislo(Math.round(r.mnozstvi * 10) / 10)} t, asi ${palety(r.palet)}`;
}

export function odkazPoptavka(r) {
  const p = r.p;
  let jednotka, mnozstvi;
  if (p.skupina === "drevo" && p.jednotka === "sprm") { jednotka = "sprm"; mnozstvi = Math.max(2, Math.ceil(r.mnozstvi)); }
  else if (p.skupina === "drevo") { jednotka = "paleta"; mnozstvi = Math.max(1, Math.ceil(r.palet - 0.05)); }
  else if (r.palet >= 0.75) { jednotka = "paleta"; mnozstvi = Math.max(1, Math.round(r.palet)); }
  else { jednotka = "baleni"; mnozstvi = r.baleni; }
  return `/ekopaliva-vit/poptavka/?zbozi=${encodeURIComponent(p.zbozi)}&jednotka=${jednotka}&mnozstvi=${Math.min(mnozstvi, 500)}`;
}

const hlavniText = (v) => {
  const r = v.sp.pelety ? v.radky.find((x) => x.p.id === "classic") ?? v.radky[0] : v.radky.find((x) => x.p.id === "tvrde-skladane");
  if (!r) return { cislo: "", co: "" };
  if (r.p.skupina === "drevo") return { cislo: `${cislo(metry(r.mnozstvi))} prm`, co: "tvrdého dřeva za rok" };
  return { cislo: r.kg < 1000 ? `${cislo(Math.round(r.kg / 10) * 10, 0)} kg` : `${cislo(Math.round(r.mnozstvi * 10) / 10)} t`, co: "pelet za rok" };
};

export function vysledekHtml(v) {
  const h = hlavniText(v);
  const max = Math.max(...v.radky.map((r) => r.cena));
  const radky = v.radky.map((r, i) => `
      <li class="srovnani__radek${i === 0 ? " srovnani__radek--nej" : ""}">
        <span class="srovnani__nazev">${r.p.nazev}</span>
        <span class="srovnani__mnozstvi">${mnozstviText(r)}</span>
        <span class="srovnani__cena">${kcZhruba(r.cena)}</span>
        <span class="srovnani__pruh" aria-hidden="true"><span style="width:${Math.max(4, (r.cena / max) * 100).toFixed(1)}%"></span></span>
        <a class="srovnani__odkaz" href="${odkazPoptavka(r)}">Poptat<span class="skryte"> ${r.p.nazev.toLowerCase()}</span></a>
      </li>`).join("");
  return `
    <p class="spotreba__hlavni"><strong>${h.cislo}</strong> ${h.co}</p>
    <p class="spotreba__teplo">Dům potřebuje asi ${cislo(Math.round(v.teplo / 100) * 100, 0)} kWh tepla. ${v.sp.nazev} z paliva využije zhruba ${Math.round(v.sp.u * 100)} %.</p>
    ${v.sp.id === "krb" ? `<p class="spotreba__varovani">Otevřený krb pustí většinu tepla komínem. Krbová vložka nebo kamna se stejným dřevem vytopí asi pětkrát víc.</p>` : ""}
    <h3 class="spotreba__mezinadpis">Stejné teplo z jiných paliv</h3>
    <ol class="srovnani">${radky}
    </ol>`;
}

export function prepocet(c, zdroj, mnozstvi) {
  const vse = paliva(c);
  const [id, jednotka] = zdroj.split("|");
  const p = najdi(vse, id);
  const m = Math.max(Number(mnozstvi) || 0, 0);
  const kwh = jednotka === "paleta" ? (m * p.paletaKg / 1000) * p.kwh : m * p.kwh;
  return { kwh, radky: vse.map((x) => radek(x, kwh)), zdroj: p };
}

export function prepocetMoznosti(c) {
  return paliva(c).flatMap((p) => p.skupina === "drevo"
    ? [{ hodnota: p.id, text: `${p.jednotka} – ${p.nazev.toLowerCase()}` }]
    : [{ hodnota: `${p.id}|t`, text: `t – ${p.nazev.toLowerCase()}` }, { hodnota: `${p.id}|paleta`, text: `paleta (${cislo(p.paletaKg, 0)} kg) – ${p.nazev.toLowerCase()}` }]);
}

export function prepocetHtml(v) {
  return `
    <p class="prepocet__teplo">To je asi <strong>${cislo(Math.round(v.kwh / 10) * 10, 0)} kWh</strong> tepla v palivu. Stejné teplo dá:</p>
    <div class="tabulka-obal"><table class="tabulka tabulka--prepocet">
      <thead><tr><th scope="col">Palivo</th><th scope="col">Množství</th><th scope="col">Cena</th></tr></thead>
      <tbody>${v.radky.map((r) => `<tr${r.p.id === v.zdroj.id ? ' class="tabulka__zdroj"' : ""}><th scope="row">${r.p.nazev}</th><td>${mnozstviText(r)}</td><td>${kcZhruba(r.cena)}</td></tr>`).join("")}</tbody>
    </table></div>`;
}

/* ── zkrácená kalkulačka na úvodu ── */
export function miniHtml(v, vstup) {
  const h = hlavniText(v);
  const nej = v.radky[0];
  const q = new URLSearchParams({ plocha: vstup.plocha, dum: vstup.dum, spotrebic: vstup.spotrebic });
  return `
    <p class="spotreba__hlavni"><strong>${h.cislo}</strong> ${h.co}</p>
    <p class="spotreba__teplo">Nejlevněji vás vyjde ${nej.p.nazev.toLowerCase()}: ${mnozstviText(nej)}, asi ${kcZhruba(nej.cena)} za rok.</p>
    <p class="mini__akce"><a class="tlacitko tlacitko--uhel" href="${odkazPoptavka(nej)}">Poptat ${nej.p.nazev.toLowerCase()}</a>
    <a class="mini__vic" href="/kalkulacka-spotreby/?${q}">Porovnat všechna paliva</a></p>`;
}

/* ── stránka v prohlížeči ── */
function spustMini(c) {
  const form = document.getElementById("spotreba-mini");
  if (!form) return;
  const vystup = document.getElementById("mini-vysledek");
  const prepocitej = () => {
    const f = form.elements;
    const vstup = { ...VYCHOZI, plocha: f.plocha.value, dum: f.dum.value, spotrebic: f.spotrebic.value };
    vystup.innerHTML = miniHtml(spocitej(c, vstup), vstup);
  };
  form.addEventListener("input", prepocitej);
  form.addEventListener("change", prepocitej);
  form.addEventListener("submit", (e) => e.preventDefault());
  prepocitej();
}

function spust() {
  const data = document.getElementById("data-spotreba");
  if (!data) return;
  const c = JSON.parse(data.textContent);
  spustMini(c);
  const form = document.getElementById("spotreba");
  if (!form) return;
  const q = new URLSearchParams(location.search);
  for (const k of ["plocha", "dum", "spotrebic"]) if (q.get(k) && form.elements[k]) {
    const el = form.elements[k];
    if (el.tagName !== "SELECT" || [...el.options].some((o) => o.value === q.get(k))) el.value = q.get(k);
  }
  const vystup = document.getElementById("spotreba-vysledek");
  const vodaPole = document.getElementById("voda-osob");
  const prepocetForm = document.getElementById("prepocet");
  const prepocetVystup = document.getElementById("prepocet-vysledek");

  const prepocitej = () => {
    const f = form.elements;
    vodaPole.hidden = !f.voda.checked;
    vystup.innerHTML = vysledekHtml(spocitej(c, {
      plocha: f.plocha.value, dum: f.dum.value, poloha: f.poloha.value, rezim: f.rezim.value,
      spotrebic: f.spotrebic.value, voda: f.voda.checked, osob: f.osob.value,
    }));
  };
  form.addEventListener("input", prepocitej);
  form.addEventListener("change", prepocitej);
  form.addEventListener("submit", (e) => e.preventDefault());
  prepocitej();

  const prepocitejPalivo = () => {
    const f = prepocetForm.elements;
    prepocetVystup.innerHTML = prepocetHtml(prepocet(c, f.zdroj.value, String(f.mnozstvi.value).replace(",", ".")));
  };
  prepocetForm.addEventListener("input", prepocitejPalivo);
  prepocetForm.addEventListener("change", prepocitejPalivo);
  prepocetForm.addEventListener("submit", (e) => e.preventDefault());
  prepocitejPalivo();
}
if (typeof document !== "undefined") spust();
