// Kam vozíme: vyhledání obce, části obce nebo PSČ a vzdálenost po silnici z Lomničky (Ekopaliva Vít).
// Data: /assets/dosah.json = [část obce, obec, PSČ oddělená mezerou, km po silnici].
(() => {
  const LIMIT = 40;
  const normal = (s) => String(s).toLocaleLowerCase("cs").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[–—-]/g, " ").replace(/\s+/g, " ").trim();
  const km = (n) => String(Math.round(n)).replace(".", ",") + " km";
  const nazev = (r) => (r.cast === r.obec ? r.obec : `${r.cast} (${r.obec})`);
  let data = null;

  function nacti() {
    if (!data) {
      const adresa = (document.querySelector("script[src*='/ekopaliva-vit/assets/dosah.js']")?.src || "").replace(/dosah\.js.*$/, "dosah.json");
      data = fetch(adresa || "/ekopaliva-vit/assets/dosah.json")
        .then((r) => r.json())
        .then((rows) => rows.map(([cast, obec, psc, k]) => ({ cast, obec, psc: psc.split(" "), km: k, n: normal(cast), no: normal(obec) })));
    }
    return data;
  }

  // vrací seznam řádků, které odpovídají zadání
  function hledej(rows, text) {
    const t = text.trim();
    const cisla = t.replace(/\s/g, "");
    if (/^\d{5}$/.test(cisla)) return { typ: "psc", psc: cisla, rows: rows.filter((r) => r.psc.includes(cisla)) };
    const z = t.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (z) {
      const c = normal(z[1]), o = normal(z[2]);
      const r = rows.filter((x) => x.n === c && x.no === o);
      if (r.length) return { typ: "nazev", rows: r };
    }
    const n = normal(t.replace(/,.*$/, ""));
    if (!n) return { typ: "prazdne", rows: [] };
    const cast = rows.filter((r) => r.n === n);
    const obec = rows.filter((r) => r.no === n);
    // obec, která má část se stejným jménem (Tišnov), bereme tu hlavní část
    const hlavni = obec.filter((r) => r.n === n);
    if (hlavni.length) return { typ: "nazev", rows: [...new Set([...hlavni, ...cast])] };
    if (obec.length) return { typ: "obec", obec: obec[0].obec, rows: obec };
    if (cast.length) return { typ: "nazev", rows: cast };
    // Brno-Bystrc, Brno Královo Pole
    const bezObce = rows.filter((r) => n.endsWith(" " + r.n) && n.startsWith(r.no + " "));
    return { typ: "nazev", rows: bezObce };
  }

  function odpoved(v) {
    const r = v.rows;
    if (v.typ === "prazdne") return { stav: "", text: "" };
    if (!r.length) {
      return v.typ === "psc"
        ? { stav: "ne", text: `PSČ ${v.psc.slice(0, 3)} ${v.psc.slice(3)} je od nás dál než ${LIMIT} km po silnici, tam bohužel nevozíme. Kdybyste si nebyli jistí, zavolejte nám.` }
        : { stav: "nevime", text: "V okolí, kam vozíme, jsme tohle místo nenašli. Zkuste napsat jen obec bez ulice nebo PSČ. Když to nepůjde, zavolejte nám." };
    }
    const ano = r.filter((x) => x.km <= LIMIT), ne = r.filter((x) => x.km > LIMIT);
    const psc = (p) => `${p.slice(0, 3)}\u00a0${p.slice(3)}`;
    const jmeno = (x) => (r.filter((y) => nazev(y) === nazev(x)).length > 1 ? `${nazev(x)}, PSČ ${psc(x.psc[0])}` : nazev(x));
    const seznam = (a) => [...a].sort((p, q) => p.km - q.km).slice(0, 6).map((x) => `${jmeno(x)} ${km(x.km)}`).join(", ") + (a.length > 6 ? " a další" : "");
    if (v.typ === "obec" && r.length > 1) {
      const min = Math.min(...r.map((x) => x.km)), max = Math.max(...r.map((x) => x.km));
      if (!ne.length) return { stav: "ano", text: `${v.obec}: vozíme. Je to od nás ${km(min)} až ${km(max)} po silnici podle části obce.` };
      if (!ano.length) return { stav: "ne", text: `${v.obec} je od nás ${km(min)} a víc po silnici. Vozíme do ${LIMIT} km, tam bohužel nejezdíme.` };
      return { stav: "castecne", text: `${v.obec}: do většiny částí vozíme. Dál než ${LIMIT} km po silnici je ${seznam(ne)}. Napište nám, kam přesně potřebujete.` };
    }
    if (r.length === 1) {
      const x = r[0];
      if (x.km < 1) return { stav: "ano", text: `${nazev(x)}: tady jsme doma. Přivezeme, nebo si palivo vyzvedněte u nás.` };
      return x.km <= LIMIT
        ? { stav: "ano", text: `${nazev(x)}: vozíme. Je to od nás ${km(x.km)} po silnici.` }
        : { stav: "ne", text: `${nazev(x)} je od nás ${km(x.km)} po silnici. Vozíme do ${LIMIT} km, tam bohužel nejezdíme.` };
    }
    if (!ne.length) return { stav: "ano", text: v.typ === "psc" ? `PSČ ${psc(v.psc)}: vozíme. ${seznam(ano)}.` : `${nazev(r[0])}: vozíme. Míst s tímhle jménem je víc: ${seznam(ano)}.` };
    if (!ano.length) return { stav: "ne", text: `Tam bohužel nevozíme, je to dál než ${LIMIT} km po silnici: ${seznam(ne)}.` };
    return { stav: "castecne", text: `Vozíme sem: ${seznam(ano)}. Dál než ${LIMIT} km je ${seznam(ne)}.` };
  }

  let nactene = null;
  // okamžitá odpověď pro kalkulačku poptávky (null, dokud se data nenačtou)
  function hned(text) {
    if (!nactene) return null;
    const v = hledej(nactene, text);
    const o = odpoved(v);
    const x = v.typ !== "psc" && v.rows.length ? [...v.rows].sort((a, b) => a.km - b.km)[0] : null;
    return { ...o, misto: x ? { obec: nazev(x), km: x.km } : null };
  }

  async function overit(text) {
    const rows = await nacti();
    return { ...odpoved(hledej(rows, text)), rows };
  }

  async function naseptavac(datalist) {
    const rows = await nacti();
    datalist.innerHTML = rows.filter((r) => r.km <= LIMIT).map((r) => `<option value="${nazev(r)}">`).join("");
  }

  const pripraveno = nacti().then((r) => { nactene = r; });
  window.ekoDosah = { overit, hned, naseptavac, pripraveno, LIMIT };

  /* stránka Doprava */
  const form = document.getElementById("dosah");
  if (form) {
    const vstup = form.elements.misto, vystup = document.getElementById("dosah-vysledek");
    naseptavac(document.getElementById("dosah-mista"));
    const ukaz = async () => {
      const o = await overit(vstup.value);
      vystup.className = "dosah__vysledek" + (o.stav ? ` dosah__vysledek--${o.stav}` : "");
      vystup.textContent = o.text;
    };
    form.addEventListener("submit", (e) => { e.preventDefault(); ukaz(); });
    vstup.addEventListener("change", ukaz);
  }
})();
