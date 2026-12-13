// RM NIERUCHOMOŚCI, Zadania
// Wspólne zadania, kalendarz i proces kredytowy dla zespołu: menedżer, asystentka, doradca kredytowy, agenci.
// Dane: Supabase (logowanie + baza + zmiany na żywo). Bez konfiguracji działa tryb próbny w localStorage.
'use strict';

// numer wersji widoczny w zielonym pasku; podbijać razem z app.js?v= w index.html i CACHE w sw.js
const WERSJA = 50;

// adres z linku z maila (zmiana hasła) zapamiętany, zanim Supabase go wyczyści
const LINK_HASLA = location.hash + '&' + location.search;
const LINK_ODZYSKIWANIE = /type=recovery/.test(LINK_HASLA);
const LINK_BLAD = (LINK_HASLA.match(/error_code=([a-z_]+)/) || [])[1] || (/[#&?]error=/.test(LINK_HASLA) ? 'blad' : '');

const $ = (s) => document.querySelector(s);
document.querySelectorAll('[data-wersja]').forEach((el) => { el.textContent = (el.dataset.wersja || '') + 'v' + WERSJA; });
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// esc + klikalne linki (http, https, www): otwierają się od razu w nowej karcie, klik nie otwiera zadania
const escLink = (s) => esc(s).replace(/(https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)\]'"]/gi, (u) => {
  const href = /^www\./i.test(u) ? 'https://' + u : u;
  return `<a class="link" href="${href}" target="_blank" rel="noopener noreferrer">${u.length > 50 ? u.slice(0, 47) + '…' : u}</a>`;
});

const TYPY = [
  { k: 'zadanie', n: 'Zadanie', i: '✅', min: 30 },
  { k: 'telefon', n: 'Telefon', i: '📞', min: 15 },
  { k: 'mail', n: 'Mail', i: '✉️', min: 15 },
  { k: 'teren', n: 'Teren', i: '🚗', min: 120 },
  { k: 'prezentacja', n: 'Prezentacja', i: '🏠', min: 60 },
  { k: 'spotkanie', n: 'Spotkanie', i: '🤝', min: 60 },
  { k: 'dokumenty', n: 'Dokumenty', i: '📄', min: 30 },
  { k: 'umowa', n: 'Podpisanie umowy', i: '✍️', min: 60 },
  { k: 'akt', n: 'Akt notarialny', i: '⚖️', min: 120 },
  { k: 'urzad', n: 'Sprawy urzędowe', i: '🏛️', min: 60 },
  { k: 'zakupy', n: 'Zakupy', i: '🛒', min: 60 },
  { k: 'networking', n: 'Networking', i: '👥', min: 90 }
];
const PRIORYTETY = [
  { k: 1, n: 'Pilne', i: '🔴' },
  { k: 2, n: 'Wysoki', i: '🟠' },
  { k: 3, n: 'Normalny', i: '⚪' },
  { k: 4, n: 'Niski', i: '🔵' }
];
const POWTARZANIE = [['', 'Nie powtarzaj'], ['dzien', 'Codziennie'], ['dni_robocze', 'W dni robocze'], ['tydzien', 'Co tydzień'],
  ['2tyg', 'Co 2 tygodnie'], ['miesiac', 'Co miesiąc'], ['kwartal', 'Co kwartał'], ['rok', 'Co rok']];
const nazwaPowt = (k) => (POWTARZANIE.find(([x]) => x === k) || ['', ''])[1];
const STATUSY = { otwarte: 'Do zrobienia', w_toku: 'W toku', zrobione: 'Zrobione' };
const ROLE = { admin: 'Menedżer', asystentka: 'Asystentka', doradca: 'Doradca kredytowy', agent: 'Agent' };
const ROLE_GRUPY = [['admin', 'Menedżer'], ['asystentka', 'Asystentka'], ['doradca', 'Doradca kredytowy'], ['agent', 'Agenci']];
const ETAPY = [
  { k: 'rozmowa', n: 'Pierwsza rozmowa z klientem' },
  { k: 'zdolnosc', n: 'Zdolność kredytowa policzona' },
  { k: 'dokumenty', n: 'Dokumenty od klienta zebrane' },
  { k: 'wniosek', n: 'Wniosek złożony w banku' },
  { k: 'wycena', n: 'Wycena nieruchomości (operat)' },
  { k: 'decyzja', n: 'Pozytywna decyzja kredytowa' },
  { k: 'umowa', n: 'Umowa kredytowa podpisana' },
  { k: 'uruchomienie', n: 'Kredyt uruchomiony' }
];
const K_STATUSY = { w_toku: 'W toku', uruchomiony: 'Uruchomiony', odpadl: 'Odpadł' };
const WIDOKI = {
  panel: 'Panel', moje: 'Moje', wszystkie: 'Wszystkie', listy: 'Listy', cykliczne: 'Cykliczne', gantt: 'Gantt', kredyty: 'Kredyty', zrobione: 'Zrobione'
};
const ZAKLADKI = {
  // Gantt wyłączony dla wszystkich od v38 (08.11.2026, decyzja Rafała); kod htmlGantt zostaje, przywrócenie = dopisać 'gantt' do list
  // Kredyty od v44 (19.11.2026) w osobnej aplikacji Kredyty RM (biurorm.github.io/kredyty-rm); kod htmlKredyty zostaje, nieosiągalny
  admin: ['panel', 'moje', 'wszystkie', 'listy', 'cykliczne', 'zrobione'],
  asystentka: ['moje', 'cykliczne', 'zrobione'],
  doradca: ['moje', 'zrobione'],
  agent: ['moje', 'cykliczne', 'zrobione']
};
const IKONY_LIST = ['📋', '🎬', '💰', '📄', '🏠', '📞', '🛠️', '⭐', '🧾', '📸'];
const KOLORY = ['#094d47', '#2563eb', '#c2410c', '#7c3aed', '#be185d', '#0891b2', '#65a30d', '#b45309'];
const DNI = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd'];
const DNI_PELNE = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const MIESIACE = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const MIESIACE_D = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const CACHE_KEY = 'rm-zadania-cache';

// ---------- DATY ----------
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dzis = () => ymd(new Date());
const plusDni = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const hhmm = (t) => (t ? String(t).slice(0, 5) : '');
const tsDzien = (iso) => (iso ? ymd(new Date(iso)) : '');

function nazwaDnia(s) {
  if (!s) return 'bez terminu';
  const t = dzis();
  if (s === t) return 'dziś';
  if (s === plusDni(t, 1)) return 'jutro';
  if (s === plusDni(t, -1)) return 'wczoraj';
  const d = parseYmd(s);
  const rok = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return `${DNI_PELNE[d.getDay()].slice(0, 3)}. ${d.getDate()} ${MIESIACE_D[d.getMonth()]}${rok}`;
}
// pełny nagłówek dnia do list Zrobione i podsumowań: "Środa, 23 września 2026 (dziś)"
function naglowekDnia(s) {
  if (!s) return 'Bez daty';
  const d = parseYmd(s);
  const dopisek = { [dzis()]: ' (dziś)', [plusDni(dzis(), -1)]: ' (wczoraj)' }[s] || '';
  const dzien = DNI_PELNE[d.getDay()];
  return `${dzien[0].toUpperCase() + dzien.slice(1)}, ${d.getDate()} ${MIESIACE_D[d.getMonth()]} ${d.getFullYear()}${dopisek}`;
}
function kiedyTs(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${nazwaDnia(ymd(d))}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ---------- KALENDARZ GOOGLE ----------
// Link do gotowego wydarzenia: otwiera Kalendarz Google zalogowanej osoby, zostaje tylko kliknąć Zapisz.
function linkGoogle(z) {
  if (!z.termin) return null;
  const d = z.termin.replace(/-/g, '');
  let daty;
  if (z.godzina) {
    const [h, m] = hhmm(z.godzina).split(':').map(Number);
    const start = new Date(2000, 0, 1, h, m);
    const koniec = new Date(start.getTime() + typ(z.typ).min * 60000);
    const t = (x) => `${pad(x.getHours())}${pad(x.getMinutes())}00`;
    const dKoniec = koniec.getDate() !== 1 ? plusDni(z.termin, 1).replace(/-/g, '') : d;
    daty = `${d}T${t(start)}/${dKoniec}T${t(koniec)}`;
  } else {
    daty = `${d}/${plusDni(z.termin, 1).replace(/-/g, '')}`;
  }
  const opis = [z.opis, z.oferta ? 'Oferta/klient: ' + z.oferta : '', 'Zadania RM: ' + location.origin + location.pathname].filter(Boolean).join('\n\n');
  const p = new URLSearchParams({ action: 'TEMPLATE', text: `${typ(z.typ).i} ${z.tytul}`, dates: daty, details: opis, ctz: 'Europe/Warsaw' });
  if (z.oferta) p.set('location', z.oferta);
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

// ---------- MAGAZYN: SUPABASE ----------
function supabaseStore(cfg) {
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  let userId = null;
  const blad = (e) => { if (e) throw new Error(e.message || String(e)); };

  return {
    demo: false,
    async init(onRecovery) {
      sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') onRecovery(); });
      const { data } = await sb.auth.getSession();
      userId = data.session ? data.session.user.id : null;
      return userId ? { id: userId, email: data.session.user.email } : null;
    },
    async login(email, haslo) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: haslo });
      blad(error);
      userId = data.user.id;
      return { id: userId, email: data.user.email };
    },
    async logout() { await sb.auth.signOut(); userId = null; },
    async resetHasla(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace(/index\.html$/, '') });
      blad(error);
    },
    async noweHaslo(haslo) { const { error } = await sb.auth.updateUser({ password: haslo }); blad(error); },
    async osoby() {
      const { data, error } = await sb.from('profile').select('*').order('imie');
      blad(error); return data;
    },
    async zadania(pelne) {
      // Supabase oddaje najwyżej 1000 wierszy na zapytanie (limit(3000) tego nie omija), więc przy ponad 1000
      // zadań część, zwykle te najnowsze, nie przychodziła i świeżo dodane znikało po odświeżeniu (10.12.2026).
      // Teraz osobno otwarte i zrobione z 120 dni, każde stronami po 1000, w stałej kolejności po id.
      // v48 (10.12.2026, propozycja Eli przyjęta przez Rafała): na start zrobione tylko od 1. dnia poprzedniego
      // miesiąca minus tydzień (tyle potrzebuje karta miesiąca i dwa tygodnie w Zrobione); pełne 120 dni dociągane
      // dopiero przy „Pokaż starsze dni”, wyborze starszego miesiąca albo wyszukiwaniu
      const t0 = new Date();
      const od = pelne ? new Date(Date.now() - 120 * 86400000).toISOString()
        : new Date(t0.getFullYear(), t0.getMonth() - 1, 1 - 7).toISOString();
      const wszystko = async (filtr) => {
        const wynik = [];
        for (let s = 0; ; s += 1000) {
          const { data, error } = await filtr(sb.from('zadania').select('*')).order('id').range(s, s + 999);
          blad(error);
          wynik.push(...data);
          if (data.length < 1000) return wynik;
        }
      };
      const [otwarte, zrobione] = await Promise.all([
        wszystko((q) => q.neq('status', 'zrobione')),
        wszystko((q) => q.eq('status', 'zrobione').gte('zrobione_kiedy', od))
      ]);
      return otwarte.concat(zrobione);
    },
    async listy() {
      const { data, error } = await sb.from('listy').select('*').order('kolejnosc').order('utworzono');
      blad(error); return data;
    },
    async zapiszListe(l, nowe) {
      const q = nowe ? sb.from('listy').insert(l) : sb.from('listy').update(l).eq('id', l.id);
      const { data, error } = await q.select().single();
      blad(error); return data;
    },
    async usunListe(id) {
      const { data, error } = await sb.from('listy').delete().eq('id', id).select('id');
      blad(error);
      if (!data || !data.length) throw new Error('Usunąć może tylko właściciel listy albo menedżer.');
    },
    async kredyty() {
      const od = new Date(Date.now() - 365 * 86400000).toISOString();
      const { data, error } = await sb.from('kredyty').select('*')
        .or(`status.eq.w_toku,zmieniono.gte.${od}`).limit(1000);
      blad(error); return data;
    },
    async zapiszZadanie(z, nowe, wpisy) {
      const zapytanie = (w) => (nowe ? sb.from('zadania').insert(w) : sb.from('zadania').update(w).eq('id', w.id)).select().single();
      let { data, error } = await zapytanie(z);
      if (error && nowe && /row-level security|violates/i.test(error.message || '')) {
        const { error: e3 } = await sb.from('zadania').insert(z); // bez odczytu zwrotnego
        if (!e3) { data = Object.assign({ utworzono: new Date().toISOString() }, z); error = null; }
      }
      if (error && /kolejnosc/.test(error.message || '') && 'kolejnosc' in z) {
        const bez = Object.assign({}, z); delete bez.kolejnosc; // kolumna jeszcze nie dodana w bazie
        ({ data, error } = await zapytanie(bez));
      }
      blad(error);
      if (wpisy.length) {
        const { error: e2 } = await sb.from('wpisy').insert(wpisy.map((t) => ({ zadanie_id: data.id, rodzaj: 'zmiana', tresc: t })));
        blad(e2);
      }
      return data;
    },
    async usunZadanie(id) {
      const { data, error } = await sb.from('zadania').delete().eq('id', id).select('id');
      blad(error);
      if (!data || !data.length) throw new Error('Usunąć może tylko autor zadania albo menedżer.');
    },
    async zapiszKredyt(k, nowe) {
      const q = nowe ? sb.from('kredyty').insert(k) : sb.from('kredyty').update(k).eq('id', k.id);
      const { data, error } = await q.select().single();
      blad(error); return data;
    },
    async usunKredyt(id) {
      const { data, error } = await sb.from('kredyty').delete().eq('id', id).select('id');
      blad(error);
      if (!data || !data.length) throw new Error('Usunąć może tylko menedżer.');
    },
    async wpisy(zadanieId) {
      const { data, error } = await sb.from('wpisy').select('*').eq('zadanie_id', zadanieId).order('kiedy');
      blad(error); return data;
    },
    async dodajKomentarz(zadanieId, tresc) {
      const { error } = await sb.from('wpisy').insert({ zadanie_id: zadanieId, rodzaj: 'komentarz', tresc });
      blad(error);
    },
    async zapiszProfil(p) { const { error } = await sb.from('profile').update(p).eq('id', userId); blad(error); },
    async wyslijPlik(sciezka, blob, typ) {
      const { error } = await sb.storage.from('zalaczniki').upload(sciezka, blob, { contentType: typ, upsert: false });
      blad(error);
    },
    async linkPliku(sciezka, nazwa) {
      // pliki nie-obrazy (Word, PDF) pobierają się pod oryginalną nazwą
      const { data, error } = await sb.storage.from('zalaczniki').createSignedUrl(sciezka, 3600, nazwa ? { download: nazwa } : undefined);
      blad(error); return data.signedUrl;
    },
    async usunPlik(sciezka) { const { error } = await sb.storage.from('zalaczniki').remove([sciezka]); blad(error); },
    async zapiszSubskrypcje(x) { const { error } = await sb.from('subskrypcje').upsert(x, { onConflict: 'endpoint' }); blad(error); },
    async mojeSubskrypcje() { const { data } = await sb.from('subskrypcje').select('endpoint,urzadzenie').eq('uzytkownik', userId); return data || []; },
    async usunSubskrypcje(endpoint) { await sb.from('subskrypcje').delete().eq('endpoint', endpoint); },
    async testPush() {
      const { data } = await sb.auth.getSession();
      const r = await fetch(cfg.supabaseUrl + '/functions/v1/powiadomienia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token, apikey: cfg.supabaseKey },
        body: JSON.stringify({ typ: 'test' })
      });
      if (!r.ok) throw new Error('serwer powiadomień odpowiada ' + r.status + (r.status === 404 ? ' (funkcja jeszcze niewdrożona)' : ''));
      return r.json();
    },
    async podsumowania() {
      const { data, error } = await sb.from('podsumowania_tygodnia').select('*').order('tydzien', { ascending: false }).limit(400);
      blad(error); return data;
    },
    async adminOsoba(id, aktywny, rola) {
      const { error } = await sb.rpc('admin_osoba', { p_id: id, p_aktywny: aktywny, p_rola: rola });
      blad(error);
    },
    naZmiany(cb) {
      let t = null;
      const odpal = () => { clearTimeout(t); t = setTimeout(cb, 300); };
      const ch = sb.channel('rm-zadania');
      ['zadania', 'wpisy', 'profile', 'kredyty', 'listy'].forEach((tab) => ch.on('postgres_changes', { event: '*', schema: 'public', table: tab }, odpal));
      ch.subscribe();
    }
  };
}

// ---------- MAGAZYN: TRYB PRÓBNY ----------
function demoStore() {
  const KEY = 'rm-zadania-demo-v2';
  const ME = 'rm-zadania-demo-me';
  const wczytaj = () => {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.profile) return d; } catch (e) { /* pusto */ }
    return {
      profile: [
        { id: 'u-rafal', imie: 'Rafał', rola: 'admin', kolor: KOLORY[0], aktywny: true },
        { id: 'u-asystentka', imie: 'Asystentka', rola: 'asystentka', kolor: KOLORY[4], aktywny: true },
        { id: 'u-doradca', imie: 'Doradca', rola: 'doradca', kolor: KOLORY[3], aktywny: true },
        { id: 'u-agent1', imie: 'Agent 1', rola: 'agent', kolor: KOLORY[1], aktywny: true },
        { id: 'u-agent2', imie: 'Agent 2', rola: 'agent', kolor: KOLORY[2], aktywny: true }
      ],
      zadania: [], wpisy: [], kredyty: [], listy: []
    };
  };
  const zapisz = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* brak miejsca */ } };
  let db = wczytaj();
  let userId = null;
  try { userId = localStorage.getItem(ME); } catch (e) { /* brak */ }
  const teraz = () => new Date().toISOString();
  const rola = () => { const p = db.profile.find((x) => x.id === userId); return p && p.aktywny ? p.rola : null; };

  return {
    demo: true,
    demoOsoby: () => db.profile.filter((p) => p.aktywny),
    async init() { return userId && db.profile.some((p) => p.id === userId && p.aktywny) ? { id: userId, email: 'tryb próbny' } : null; },
    async loginDemo(id) { userId = id; try { localStorage.setItem(ME, id); } catch (e) { /* brak */ } return { id, email: 'tryb próbny' }; },
    async logout() { userId = null; try { localStorage.removeItem(ME); } catch (e) { /* brak */ } },
    async osoby() { db = wczytaj(); return db.profile.slice(); },
    async zadania() {
      db.listy = db.listy || [];
      const widoczne = new Set(db.listy.filter((l) => l.wspolna || l.wlasciciel === userId).map((l) => l.id));
      return db.zadania.filter((z) => !z.lista_id || widoczne.has(z.lista_id));
    },
    async listy() { db = wczytaj(); db.listy = db.listy || []; return db.listy.filter((l) => l.wspolna || l.wlasciciel === userId); },
    async zapiszListe(l, nowe) {
      db = wczytaj(); db.listy = db.listy || [];
      if (nowe) { const w = Object.assign({ wlasciciel: userId, utworzono: teraz(), kolejnosc: 0 }, l); db.listy.push(w); zapisz(db); return w; }
      const i = db.listy.findIndex((x) => x.id === l.id);
      if (db.listy[i].wlasciciel !== userId && rola() !== 'admin') throw new Error('Zmienić może tylko właściciel listy albo menedżer.');
      const w = db.listy[i] = Object.assign({}, db.listy[i], l); zapisz(db); return w;
    },
    async usunListe(id) {
      db = wczytaj();
      const l = (db.listy || []).find((x) => x.id === id);
      if (!l || (l.wlasciciel !== userId && rola() !== 'admin')) throw new Error('Usunąć może tylko właściciel listy albo menedżer.');
      db.listy = db.listy.filter((x) => x.id !== id);
      db.zadania = db.zadania.filter((z) => z.lista_id !== id);
      zapisz(db);
    },
    async kredyty() {
      const r = rola();
      return db.kredyty.filter((k) => r === 'admin' || r === 'doradca' || k.utworzyl === userId);
    },
    async zapiszZadanie(z, nowe, wpisy) {
      db = wczytaj();
      let wynik;
      if (nowe) {
        wynik = Object.assign({ utworzyl: userId, utworzono: teraz() }, z);
        db.zadania.push(wynik);
      } else {
        const i = db.zadania.findIndex((x) => x.id === z.id);
        if (i < 0) throw new Error('Zadanie zniknęło');
        wynik = db.zadania[i] = Object.assign({}, db.zadania[i], z);
      }
      wpisy.forEach((t) => db.wpisy.push({ id: uuid(), zadanie_id: wynik.id, autor: userId, rodzaj: 'zmiana', tresc: t, kiedy: teraz() }));
      zapisz(db); return wynik;
    },
    async usunZadanie(id) {
      db = wczytaj();
      const z = db.zadania.find((x) => x.id === id);
      if (!z || (z.utworzyl !== userId && rola() !== 'admin')) throw new Error('Usunąć może tylko autor zadania albo menedżer.');
      db.zadania = db.zadania.filter((x) => x.id !== id);
      db.wpisy = db.wpisy.filter((w) => w.zadanie_id !== id);
      zapisz(db);
    },
    async zapiszKredyt(k, nowe) {
      db = wczytaj();
      if (nowe) { const w = Object.assign({ utworzyl: userId, utworzono: teraz() }, k); db.kredyty.push(w); zapisz(db); return w; }
      if (!['admin', 'doradca'].includes(rola())) throw new Error('Etapy odhacza doradca albo menedżer.');
      const i = db.kredyty.findIndex((x) => x.id === k.id);
      const w = db.kredyty[i] = Object.assign({}, db.kredyty[i], k);
      zapisz(db); return w;
    },
    async usunKredyt(id) {
      if (rola() !== 'admin') throw new Error('Usunąć może tylko menedżer.');
      db = wczytaj(); db.kredyty = db.kredyty.filter((k) => k.id !== id); zapisz(db);
    },
    async wpisy(zadanieId) { return wczytaj().wpisy.filter((w) => w.zadanie_id === zadanieId); },
    async dodajKomentarz(zadanieId, tresc) {
      db = wczytaj();
      db.wpisy.push({ id: uuid(), zadanie_id: zadanieId, autor: userId, rodzaj: 'komentarz', tresc, kiedy: teraz() });
      zapisz(db);
    },
    async zapiszProfil(p) { db = wczytaj(); Object.assign(db.profile.find((x) => x.id === userId), p); zapisz(db); },
    async wyslijPlik(sciezka, blob) {
      const url = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(blob); });
      db = wczytaj(); db.pliki = db.pliki || {}; db.pliki[sciezka] = url; zapisz(db);
    },
    async linkPliku(sciezka) { return (wczytaj().pliki || {})[sciezka]; },
    async usunPlik(sciezka) { db = wczytaj(); if (db.pliki) delete db.pliki[sciezka]; zapisz(db); },
    async zapiszSubskrypcje() { throw new Error('W trybie próbnym powiadomienia nie działają'); },
    async mojeSubskrypcje() { return []; },
    async usunSubskrypcje() { /* brak */ },
    async testPush() { throw new Error('W trybie próbnym powiadomienia nie działają'); },
    async adminOsoba(id, aktywny, r) {
      if (rola() !== 'admin') throw new Error('Tylko menedżer');
      if (id === userId && (!aktywny || r !== 'admin')) throw new Error('Nie możesz odebrać dostępu samemu sobie');
      db = wczytaj(); Object.assign(db.profile.find((x) => x.id === id), { aktywny, rola: r }); zapisz(db);
    },
    naZmiany(cb) { window.addEventListener('storage', (e) => { if (e.key === KEY) { db = wczytaj(); cb(); } }); }
  };
}

// ---------- STAN ----------
const cfg = window.RM_CONFIG || {};
const store = cfg.supabaseUrl && cfg.supabaseKey && window.supabase ? supabaseStore(cfg) : demoStore();

const S = {
  me: null, osoby: [], zadania: [], kredyty: [], listy: [], otwartaLista: null,
  ganttOd: null, ganttOsoba: null,
  widok: null, filtrOsoba: '', szukaj: '', filtrKredyt: 'w_toku',
  kalMiesiac: null, kalDzien: dzis(),
  otwarte: null, edycja: null, form: {}, kredyt: null, kForm: {},
  ekrany: [], offline: false, podsumowania: [], tydzien: null, dzienTab: {}, miesiacOceny: null
};

const osoba = (id) => S.osoby.find((p) => p.id === id) || { id, imie: '?', kolor: '#a8a29e', rola: '' };
const ja = () => osoba(S.me && S.me.id);
const mojaRola = () => ja().rola || 'agent';
const jestemAdminem = () => mojaRola() === 'admin';
const mogeKredyty = () => ['admin', 'doradca'].includes(mojaRola());
const aktywni = () => S.osoby.filter((p) => p.aktywny !== false);
const inicjaly = (imie) => (imie || '?').split(/\s+/).map((c) => c[0] || '').join('').slice(0, 2).toUpperCase();
const avatar = (id, sm) => { const p = osoba(id); return `<span class="avatar${sm ? ' sm' : ''}" style="background:${esc(p.kolor)}" title="${esc(p.imie)}">${esc(inicjaly(p.imie))}</span>`; };
const typ = (k) => TYPY.find((t) => t.k === k) || TYPY[0];
const prio = (k) => PRIORYTETY.find((p) => p.k === Number(k)) || PRIORYTETY[2];
const zakladki = () => ZAKLADKI[mojaRola()] || ZAKLADKI.agent;
const lista = (id) => S.listy.find((l) => l.id === id);
// zadania "robocze" = bez pozycji z szablonów (szablon to wzór, widać go tylko w zakładce Listy)
// cykliczne czekające na swój dzień nie zaśmiecają widoków: wskakują do Moje w dniu terminu, do tego czasu są w zakładce Cykliczne
const czekaCykliczne = (z) => !!z.powtarzanie && z.status !== 'zrobione' && !!z.termin && z.termin > dzis();
const robocze = () => S.zadania.filter((z) => !(z.lista_id && lista(z.lista_id) && lista(z.lista_id).szablon) && !czekaCykliczne(z));
const etapyZrobione = (k) => ETAPY.filter((e) => k.etapy && k.etapy[e.k]).length;
const nastepnyEtap = (k) => ETAPY.find((e) => !(k.etapy && k.etapy[e.k]));

// ---------- NAWIGACJA ----------
function pokaz(ekran) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + ekran));
  const zalogowany = !!S.me;
  $('#back-btn').style.display = ['detail', 'form', 'settings', 'kredyt', 'lista', 'podsumowanie', 'dzien'].includes(ekran) ? '' : 'none';
  $('#settings-btn').style.display = zalogowany && ekran === 'main' ? '' : 'none';
  $('#fab').style.display = zalogowany && ekran === 'main' && S.widok !== 'panel' && !(S.widok === 'kredyty' && false) ? '' : 'none';
  $('#header-subtitle').textContent = { detail: 'Zadanie', form: 'Zadanie', settings: 'Ustawienia', kredyt: 'Kredyt', lista: 'Lista', podsumowanie: 'Podsumowanie dnia', dzien: 'Dzień' }[ekran]
    || (zalogowany ? `${ja().imie}, ${ROLE[mojaRola()] || ''}` : 'Zadania');
  window.scrollTo(0, 0);
}
function wejdz(ekran) { S.ekrany.push(ekran); history.pushState({ e: ekran }, ''); pokaz(ekran); }
function cofnij() { if (S.ekrany.length) history.back(); }
const biezacy = () => S.ekrany[S.ekrany.length - 1] || 'main';
window.addEventListener('popstate', () => {
  S.ekrany.pop();
  const e = biezacy();
  if (e === 'detail' && S.otwarte) renderSzczegoly();
  if (e === 'main') renderMain();
  if (e === 'lista') renderLista();
  if (e === 'dzien') renderDzien();
  pokaz(e);
});
$('#back-btn').addEventListener('click', cofnij);

let toastT = null;
function toast(msg, akcja, onAkcja) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (akcja ? `<button type="button">${esc(akcja)}</button>` : '');
  if (akcja) t.querySelector('button').onclick = () => { t.classList.remove('show'); onAkcja(); };
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), akcja ? 5000 : 2600);
}
function baner(msg) { const b = $('#banner'); b.textContent = msg || ''; b.style.display = msg ? '' : 'none'; }

// ---------- DANE ----------
async function wczytajDane() {
  try {
    const [osoby, zadania, kredyty, listy] = await Promise.all([store.osoby(), store.zadania(S.zadaniaPelne), store.kredyty(), store.listy()]);
    S.osoby = osoby; S.zadania = zadania; S.kredyty = kredyty; S.listy = listy; S.offline = false;
    await wczytajPodsumowania();
    if (!store.demo) try { localStorage.setItem(CACHE_KEY, JSON.stringify({ osoby, zadania, kredyty, listy, kiedy: Date.now() })); } catch (e) { /* brak miejsca */ }
    baner(store.demo ? 'Tryb próbny: dane są tylko w tej przeglądarce' : '');
  } catch (e) {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e2) { /* brak */ }
    if (c) { S.osoby = c.osoby; S.zadania = c.zadania; S.kredyty = c.kredyty || []; S.listy = c.listy || []; }
    S.offline = true;
    baner(navigator.onLine ? 'Nie udało się pobrać danych: ' + e.message : 'Brak zasięgu. Widzisz ostatnio pobrany stan, zmiany zapiszesz po powrocie sieci.');
  }
}
// v48: starsze zrobione (do 120 dni) dociągane raz, dopiero gdy są potrzebne
async function dociagnijStarsze() {
  if (S.zadaniaPelne || store.demo) return;
  S.zadaniaPelne = true;
  await odswiez();
}
async function odswiez() {
  await wczytajDane();
  const e = biezacy();
  if (e === 'main') renderMain();
  if (e === 'detail') renderSzczegoly();
  if (e === 'lista') renderLista();
  if (e === 'dzien') renderDzien();
}
window.addEventListener('online', odswiez);
window.addEventListener('offline', () => baner('Brak zasięgu. Zmiany zapiszesz po powrocie sieci.'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.me) odswiez(); });

// ---------- LISTY ZADAŃ ----------
function pasuje(z) {
  if (!S.szukaj) return true;
  const q = S.szukaj.toLowerCase();
  return [z.tytul, z.oferta, z.opis, osoba(z.przypisany).imie, z.klient, z.bank].some((v) => (v || '').toLowerCase().includes(q));
}
function sortuj(a, b) {
  return (a.termin || '9999').localeCompare(b.termin || '9999')
    || (a.priorytet || 3) - (b.priorytet || 3)
    || (hhmm(a.godzina) || '99').localeCompare(hhmm(b.godzina) || '99')
    || (a.utworzono || '').localeCompare(b.utworzono || '');
}
const poPriorytecie = (a, b) => (a.priorytet || 3) - (b.priorytet || 3) || sortuj(a, b);
function grupuj(lista) {
  // Zaległe, Dziś, Jutro, potem każdy kolejny dzień osobno z pełną datą; grupy liczą się od dzisiejszej daty,
  // więc zadanie na 1 października samo wskoczy do "Jutro", a potem do "Dziś"
  const t = dzis(), jutro = plusDni(t, 1);
  const g = { 'Zaległe': [], 'Dziś': [], 'Jutro': [] };
  const bez = [];
  lista.slice().sort(sortuj).forEach((z) => {
    if (!z.termin) bez.push(z);
    else if (z.termin < t) g['Zaległe'].push(z);
    else if (z.termin === t) g['Dziś'].push(z);
    else if (z.termin === jutro) g['Jutro'].push(z);
    else { const n = naglowekDnia(z.termin); (g[n] = g[n] || []).push(z); }
  });
  g['Bez terminu'] = bez;
  // w dniu najważniejsze na górze, a gdy ktoś ułożył ręcznie (przeciąganie), liczy się jego kolejność
  Object.keys(g).forEach((k) => {
    if (g[k].some((z) => z.kolejnosc != null)) g[k].sort((a, b) => klucz(a) - klucz(b));
    else g[k].sort(poPriorytecie);
  });
  return g;
}
function karta(z, opcje = {}) {
  const t = dzis();
  const zrobione = z.status === 'zrobione';
  const zalegle = !zrobione && z.termin && z.termin < t;
  const p = z.priorytet || 3;
  const kl = ['task', 'p' + p, zalegle ? 'zalegle' : '', z.status === 'w_toku' ? 'wtoku' : '', zrobione ? 'zrobione' : '', z.powtarzanie && !zrobione ? 'cykl' : ''].join(' ');
  const meta = [];
  if (opcje.zrobione) meta.push(`<span>✔ ${esc(osoba(z.zrobione_przez).imie)}, ${esc(kiedyTs(z.zrobione_kiedy))}</span>`);
  else if (!opcje.bezDaty && (z.termin || z.godzina)) meta.push(`<span class="task-when">${esc(nazwaDnia(z.termin))}${z.godzina ? ' ' + esc(hhmm(z.godzina)) : ''}</span>`);
  else if (opcje.bezDaty && z.godzina) meta.push(`<span class="task-when">${esc(hhmm(z.godzina))}</span>`);
  if (!zrobione && p <= 2) meta.push(`<span class="tag p${p}">${prio(p).n.toLowerCase()}</span>`);
  if (z.status === 'w_toku') meta.push('<span class="tag wtoku">w toku</span>');
  if (z.oferta) meta.push(`<span class="tag">${escLink(z.oferta)}</span>`);
  if (z.powtarzanie) meta.push(`<span class="tag" title="${esc(nazwaPowt(z.powtarzanie))}">🔁 ${esc(nazwaPowt(z.powtarzanie).toLowerCase())}</span>`);
  if ((z.zalaczniki || []).length) meta.push(`<span class="tag">📎 ${z.zalaczniki.length}</span>`);
  if (z.lista_id && !opcje.bezListy && lista(z.lista_id)) meta.push(`<span class="tag lista">${esc(lista(z.lista_id).ikona)} ${esc(lista(z.lista_id).nazwa)}</span>`);
  if (!zrobione && z.kalendarz && z.termin) {
    meta.push(z.w_kalendarzu ? '<span class="tag gcal-ok" title="Dodane do Kalendarza Google">📅 w kalendarzu</span>'
      : (z.przypisany === S.me.id ? `<button class="tag gcal" data-gcal="${esc(z.id)}">📅 dodaj do kalendarza</button>` : '<span class="tag gcal-czeka">📅 czeka na kalendarz</span>'));
  }
  return `<div class="${kl}" data-id="${esc(z.id)}">
    ${opcje.uchwyt ? '<span class="drag" data-drag="1" title="Przeciągnij, żeby zmienić kolejność">⠿</span>' : ''}
    <button class="check${zrobione ? ' on' : ''}" data-toggle="${esc(z.id)}" aria-label="${zrobione ? 'Przywróć' : 'Oznacz jako zrobione'}">${zrobione ? '✓' : ''}</button>
    <div class="task-body" data-open="${esc(z.id)}">
      <div class="task-title">${typ(z.typ).i} ${escLink(z.tytul)}</div>
      ${meta.length ? `<div class="task-meta">${meta.join('')}</div>` : ''}
    </div>
    ${opcje.uchwyt && !zrobione ? `<button class="plan-btn" data-planuj="${esc(z.id)}" title="Zaplanuj na konkretny dzień">📅</button>` : ''}
    ${!zrobione && mogePrzekazac(z) ? `<button class="av-btn" data-przekaz-menu="${esc(z.id)}" title="Przekaż innej osobie" aria-label="Przekaż innej osobie">${avatar(z.przypisany)}<span class="av-strzalka">⇄</span></button>` : avatar(z.przypisany)}
  </div>`;
}
// ---------- PRZEKAZYWANIE ZADAŃ ----------
// przekazuje menedżer (każde zadanie) albo autor zadania; od v44 doradca też dostaje zadania (kredyty są w Kredyty RM)
const osobyDoZadan = () => ROLE_GRUPY.map(([r]) => aktywni().filter((p) => p.rola === r)).flat();
const mogePrzekazac = (z) => (jestemAdminem() || z.utworzyl === S.me.id) && osobyDoZadan().length > 1;
const imieJa = (p) => (p.id === S.me.id ? p.imie + ' (ja)' : p.imie);
function przekaz(id, kto) {
  const z = S.zadania.find((x) => x.id === id);
  if (!z || !kto || z.przypisany === kto) return;
  const stary = z.przypisany;
  const znika = !jestemAdminem() && osoba(kto).rola === 'admin' && kto !== S.me.id; // zlecone menedżerowi znika zlecającemu
  zmienZadanie(id, { przypisany: kto, w_kalendarzu: false }, `Przekazano: ${osoba(stary).imie} → ${osoba(kto).imie}`, () => {
    if (znika) { S.zadania = S.zadania.filter((x) => x.id !== id); odrysuj(); toast(`Przekazane: ${osoba(kto).imie}`); return; }
    toast(kto === S.me.id ? 'Wróciło do Ciebie' : `Przekazane: ${osoba(kto).imie}`, 'Cofnij', () => przekaz(id, stary));
  });
}
function zamknijMenuPrzekaz() { const m = $('#przekaz-menu'); if (m) m.remove(); }
function menuPrzekaz(id, kotwica) {
  zamknijMenuPrzekaz();
  const z = S.zadania.find((x) => x.id === id);
  if (!z) return;
  const m = document.createElement('div');
  m.id = 'przekaz-menu';
  m.className = 'przekaz-menu';
  m.innerHTML = `<div class="pm-tytul">Przekaż: ${esc(z.tytul)}</div>` + osobyDoZadan().map((p) =>
    `<button type="button" class="pm-osoba${z.przypisany === p.id ? ' on' : ''}" data-przekaz="${esc(id)}" data-do="${esc(p.id)}">${avatar(p.id, true)} ${esc(imieJa(p))}${z.przypisany === p.id ? ' ✓' : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = kotwica.getBoundingClientRect();
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
  m.style.top = (r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
}
window.addEventListener('scroll', zamknijMenuPrzekaz, true);
// szybkie dodawanie nad listą (Moje, Wszystkie): tytuł, dla kogo, kiedy
function renderSzybko() {
  const el = $('#szybko');
  const widac = ['moje', 'wszystkie'].includes(S.widok) && !!S.me;
  el.style.display = widac ? '' : 'none';
  if (!widac) return;
  const ludzie = S.widok === 'wszystkie' && jestemAdminem() ? osobyDoZadan().filter((p) => p.id !== S.me.id) : osobyDoZadan();
  if (!ludzie.some((p) => p.id === S.qKto)) S.qKto = S.widok === 'wszystkie' && ludzie.length ? ludzie[0].id : S.me.id;
  if (S.qKiedy === undefined) S.qKiedy = 'dzis';
  const kiedy = [['dzis', 'Dziś'], ['jutro', 'Jutro'], ['', 'Bez terminu']];
  // w Moich bez wyboru osoby (zadanie zawsze dla mnie), przekazanie innym we Wszystkich (od v40)
  $('#q-opcje').innerHTML = (ludzie.length > (S.widok === 'wszystkie' ? 0 : 1) && S.widok !== 'moje' ? `<div class="chips chips-scroll q-kto">${ludzie.map((p) =>
    `<button type="button" class="chip${S.qKto === p.id ? ' on' : ''}" data-q-kto="${esc(p.id)}">${avatar(p.id, true)} ${esc(imieJa(p))}</button>`).join('')}</div>` : '')
    + `<div class="q-kiedy">${kiedy.map(([k, n]) => `<button type="button" class="pill${S.qKiedy === k ? ' on' : ''}" data-q-kiedy="${k}">${n}</button>`).join('')}</div>`;
}
async function dodajSzybko() {
  const pole = $('#q-tytul');
  const t = pole.value.trim();
  if (!t) return;
  pole.value = '';
  if (!('ontouchstart' in window)) pole.focus();
  const kto = S.widok === 'moje' ? S.me.id : (S.qKto || S.me.id);
  const termin = S.qKiedy === 'dzis' ? dzis() : S.qKiedy === 'jutro' ? plusDni(dzis(), 1) : null;
  const teraz = new Date().toISOString();
  const z = { id: uuid(), tytul: t, typ: 'zadanie', przypisany: kto, priorytet: 3, oferta: '', opis: '', status: 'otwarte', utworzyl: S.me.id, lista_id: null, termin, kalendarz: false, w_kalendarzu: false, kolejnosc: Date.now(), utworzono: teraz, zmieniono: teraz };
  const znika = !jestemAdminem() && osoba(kto).rola === 'admin' && kto !== S.me.id;
  if (!znika) { S.zadania.push(z); renderMain(); }
  try {
    const w = await store.zapiszZadanie(Object.assign({}, z), true, [kto === S.me.id ? 'Utworzono zadanie' : `Zlecono: ${osoba(kto).imie}`]);
    if (!znika) Object.assign(z, w);
    toast(kto === S.me.id ? `Dodane: ${nazwaDnia(termin)}` : `Zlecone: ${osoba(kto).imie}, ${nazwaDnia(termin).toLowerCase()}`);
    odswiez();
  } catch (err) {
    S.zadania = S.zadania.filter((x) => x.id !== z.id);
    renderMain();
    if (!pole.value) pole.value = t;
    toast('Nie zapisano: ' + err.message);
  }
}
$('#q-dodaj').addEventListener('submit', (e) => { e.preventDefault(); dodajSzybko(); });
// przeniesienie zadania (np. pozycji z listy) na konkretny dzień; zostaje na liście, a w Moje wchodzi do swojego dnia
function ustawDzien(id, termin) {
  const z = S.zadania.find((x) => x.id === id);
  if (!z || (z.termin || '') === (termin || '')) return;
  zmienZadanie(id, { termin: termin || null, w_kalendarzu: false }, `Termin: ${nazwaDnia(z.termin)} → ${nazwaDnia(termin)}`,
    () => toast(termin ? `Zaplanowane: ${nazwaDnia(termin)}` : 'Bez terminu'));
}
function wybierzDate(id) {
  const z = S.zadania.find((x) => x.id === id);
  const inp = document.createElement('input');
  inp.type = 'date';
  inp.value = (z && z.termin) || dzis();
  inp.style.cssText = 'position:fixed;left:50%;top:40%;opacity:0;width:1px;height:1px';
  document.body.appendChild(inp);
  const sprzataj = () => setTimeout(() => inp.remove(), 500);
  inp.addEventListener('change', () => { if (inp.value) ustawDzien(id, inp.value); sprzataj(); });
  inp.addEventListener('blur', sprzataj);
  try { if (inp.showPicker) { inp.showPicker(); return; } } catch (e) { /* stara przeglądarka */ }
  inp.remove();
  otworz(id); // bez okienka daty: szczegóły zadania mają przyciski dni
}
// zwinięte grupy pamiętamy w przeglądarce; grupy list są domyślnie zwinięte
let ZWINIETE = {};
try { ZWINIETE = JSON.parse(localStorage.getItem('rm-zadania-zwiniete')) || {}; } catch (e) { ZWINIETE = {}; }
const czyZwiniete = (klucz_, domyslnie) => (klucz_ in ZWINIETE ? ZWINIETE[klucz_] : domyslnie);
function przelaczGrupe(klucz_, domyslnie) {
  ZWINIETE[klucz_] = !czyZwiniete(klucz_, domyslnie);
  try { localStorage.setItem('rm-zadania-zwiniete', JSON.stringify(ZWINIETE)); } catch (e) { /* brak */ }
}
function grupaHtml(klucz_, tytul, lista_, opcje = {}) {
  const zw = czyZwiniete(klucz_, !!opcje.domyslnieZwinieta);
  return `<div class="grupa${zw ? ' zwinieta' : ''}"${opcje.listaId ? ` data-id="${esc(opcje.listaId)}"` : ''}${opcje.cel != null ? ` data-cel="${esc(opcje.cel)}" data-nazwa="${esc(opcje.celNazwa || '')}"` : ''}>
    <button class="group-title zwin${opcje.alert ? ' alert' : ''}" data-zwin="${esc(klucz_)}" data-domyslnie="${opcje.domyslnieZwinieta ? 1 : 0}" aria-expanded="${!zw}">
      ${opcje.listaId ? '<span class="drag" data-drag="1" title="Przeciągnij, żeby zmienić kolejność list">⠿</span>' : ''}<span class="strzalka">${zw ? '▸' : '▾'}</span> ${tytul} · ${lista_.length}${(opcje.odhaczone || []).length ? ` <span class="licznik-zr">✓ ${opcje.odhaczone.length}</span>` : ''}</button>
    ${zw ? '' : lista_.map((z) => karta(z, opcje.karta || {})).join('') + odhaczoneHtml(klucz_, opcje.odhaczone || [])}
  </div>`;
}
// odhaczone pozycje listy są domyślnie schowane pod przyciskiem, żeby nie zaśmiecały listy
function odhaczoneHtml(klucz_, odh) {
  if (!odh.length) return '';
  const k = klucz_ + ':zrobione';
  const zw = czyZwiniete(k, true);
  return `<button class="pokaz-zr" data-zwin="${esc(k)}" data-domyslnie="1" aria-expanded="${!zw}">${zw ? `Pokaż zrobione (${odh.length})` : 'Schowaj zrobione'}</button>`
    + (zw ? '' : odh.map((z) => karta(z, { bezListy: true })).join(''));
}
function renderGrupy(zadania, pusto) {
  // pozycje z list bez terminu idą pod swoją listę, reszta według dat;
  // odhaczone pozycje list są schowane na dole swojej listy pod przyciskiem (w Zrobionych też są)
  const naListach = {};
  const odhaczone = {};
  const reszta = [];
  zadania.forEach((z) => {
    const l = z.lista_id && lista(z.lista_id);
    // zrobione nie wracają pod listy ani w Moich, ani we Wszystkich (od v40, są w zakładce Zrobione)
    if (z.status === 'zrobione') return;
    else if (l && !z.termin) (naListach[l.id] = naListach[l.id] || []).push(z);
    else reszta.push(z);
  });
  const g = grupuj(reszta);
  let html = Object.entries(g).filter(([, l]) => l.length)
    .map(([n, l]) => grupaHtml(S.widok + ':' + n, n, l, { alert: n === 'Zaległe', karta: { uchwyt: true },
      cel: n === 'Zaległe' ? 'zalegle' : n === 'Bez terminu' ? 'bez' : 'd:' + l[0].termin, celNazwa: n })).join('');
  html += S.listy.filter((l) => naListach[l.id] || odhaczone[l.id]).sort((a, b) => kluczListy(a) - kluczListy(b)).map((l) =>
    grupaHtml(S.widok + ':lista:' + l.id, `${esc(l.ikona)} ${esc(l.nazwa)}`,
      (naListach[l.id] || []).sort((a, b) => klucz(a) - klucz(b)), { domyslnieZwinieta: true, listaId: l.id, karta: { bezListy: true, uchwyt: true },
        cel: 'l:' + l.id, celNazwa: l.nazwa,
        odhaczone: (odhaczone[l.id] || []).sort((a, b) => (b.zrobione_kiedy || '').localeCompare(a.zrobione_kiedy || '')) })).join('');
  return html || `<div class="empty">${pusto}</div>`;
}
function statsHtml(pola) {
  return pola.map(([n, l, alert]) => `<div class="stat${alert && n ? ' alert' : ''}"><b>${n}</b><span>${l}</span></div>`).join('');
}
// pozycja listy bez terminu (np. opłaty, filmy do nagrania) nie jest "otwartym zadaniem" w licznikach
const naLiscieBezTerminu = (z) => !!(z.lista_id && !z.termin);
function renderStats(lista) {
  const t = dzis();
  const otwarte = lista.filter((z) => z.status !== 'zrobione');
  $('#stats').innerHTML = statsHtml([
    [otwarte.filter((z) => z.termin && z.termin < t).length, 'zaległe', true],
    [otwarte.filter((z) => (z.priorytet || 3) === 1 && !naLiscieBezTerminu(z)).length, 'pilne', true],
    [otwarte.filter((z) => z.termin === t).length, 'na dziś'],
    [otwarte.filter((z) => z.termin === plusDni(t, 1)).length, 'jutro'],
    [lista.filter((z) => z.status === 'zrobione' && tsDzien(z.zrobione_kiedy) === t).length, '✓ dziś']
  ]);
}
function renderFiltrOsob() {
  const el = $('#osoby-filtr');
  if (!jestemAdminem() || ['moje', 'panel', 'kredyty', 'listy', 'gantt'].includes(S.widok)) { el.style.display = 'none'; return; }
  el.style.display = '';
  // we Wszystkich menedżera nie ma (swoje widzi w Moich), zostaje asystentka i agenci (od v41)
  const ludzieFiltr = S.widok === 'wszystkie' ? osobyDoZadan().filter((p) => p.id !== S.me.id) : aktywni();
  if (S.widok === 'wszystkie' && S.filtrOsoba === S.me.id) S.filtrOsoba = '';
  el.innerHTML = `<button class="chip${S.filtrOsoba ? '' : ' on'}" data-osoba="">Wszyscy</button>` +
    ludzieFiltr.map((p) => `<button class="chip${S.filtrOsoba === p.id ? ' on' : ''}" data-osoba="${esc(p.id)}">${avatar(p.id, true)} ${esc(p.imie)}</button>`).join('');
}
function renderZakladki() {
  const lista = zakladki();
  if (!lista.includes(S.widok)) S.widok = lista[0];
  $('#tabs').innerHTML = lista.map((w) => `<button class="tab${S.widok === w ? ' on' : ''}" data-view="${w}">${WIDOKI[w]}</button>`).join('');
}

let przeciaganieWidoku = false;
function renderMain() {
  if ($('#view').classList.contains('przeciagam')) return; // nie przerywamy przeciągania odświeżeniem
  if (!przeciaganieWidoku) {
    przeciaganieWidoku = true;
    wlaczPrzeciaganie($('#view'), (id, prevId, nextId) => (lista(id) ? zapiszKolejnoscListy(id, prevId, nextId) : zapiszKolejnoscZadania(id, prevId, nextId)));
  }
  renderZakladki();
  document.body.classList.toggle('widok-kalendarz', S.widok === 'kalendarz');
  renderFiltrOsob();
  renderSzybko();
  $('#szukaj').parentElement.style.display = ['panel', 'gantt'].includes(S.widok) ? 'none' : '';
  $('#szukaj').placeholder = S.widok === 'kredyty' ? 'Szukaj: klient, oferta, bank' : 'Szukaj: tytuł, oferta, opis';
  $('#fab').style.display = S.widok === 'panel' ? 'none' : '';
  $('#fab').setAttribute('aria-label', S.widok === 'kredyty' ? 'Nowy klient kredytowy' : 'Nowe zadanie');
  const v = $('#view');
  if (S.widok === 'panel') { v.innerHTML = htmlPanel(); return; }
  if (S.widok === 'kredyty') { v.innerHTML = htmlKredyty(); return; }
  if (S.widok === 'listy') { v.innerHTML = htmlListy(); return; }
  if (S.widok === 'gantt') { v.innerHTML = htmlGantt(); return; }
  if (S.widok === 'cykliczne') { v.innerHTML = htmlCykliczne(); return; }
  const moje = S.widok === 'moje';
  const tylkoJa = moje || !jestemAdminem();
  const bezMnie = S.widok === 'wszystkie' && jestemAdminem();
  const kogo = (z) => (tylkoJa ? z.przypisany === S.me.id : (!bezMnie || z.przypisany !== S.me.id) && (!S.filtrOsoba || z.przypisany === S.filtrOsoba));
  const zakres = robocze().filter(kogo).filter(pasuje);
  renderStats(zakres);
  if (S.widok === 'kalendarz') { v.innerHTML = htmlKalendarz(zakres); return; }
  if (S.widok === 'zrobione') {
    const zr = robocze().filter((z) => z.status === 'zrobione')
      .filter((z) => (jestemAdminem() ? !S.filtrOsoba || z.zrobione_przez === S.filtrOsoba || z.przypisany === S.filtrOsoba : z.przypisany === S.me.id || z.zrobione_przez === S.me.id))
      .filter(pasuje)
      .sort((a, b) => (b.zrobione_kiedy || '').localeCompare(a.zrobione_kiedy || ''));
    // każdy dzień osobno: pełna data z dniem tygodnia i wynik planu tego dnia
    const dniWszystkie = {};
    zr.forEach((z) => { const d = tsDzien(z.zrobione_kiedy); (dniWszystkie[d] = dniWszystkie[d] || []).push(z); });
    // v46 (01.12.2026, propozycja Eli przyjęta przez Rafała): tylko ten i poprzedni tydzień, starsze za przyciskiem;
    // przy wyszukiwaniu pokazuje wszystko, żeby nic nie umknęło
    const granica = plusDni(dzis(), -((parseYmd(dzis()).getDay() + 6) % 7) - 7);
    const pokazStarsze = S.zrStarsze || !!S.szukaj;
    const dni = Object.fromEntries(Object.entries(dniWszystkie).filter(([d]) => pokazStarsze || !d || d >= granica));
    const ileStarszych = Object.keys(dniWszystkie).length - Object.keys(dni).length;
    const starsze = ileStarszych ? `<button class="link-btn zr-starsze" data-zr-starsze="1">Pokaż starsze dni (${ileStarszych})</button>`
      : S.zrStarsze && !S.szukaj ? '<button class="link-btn zr-starsze" data-zr-starsze="0">Schowaj starsze dni</button>' : '';
    let tydzien = null;
    // dni da się zwijać: dziś domyślnie rozwinięty, starsze zwinięte (wybór pamiętany w przeglądarce)
    const dzisD = dzis();
    S.zrobioneDni = Object.keys(dni);
    const pasek = S.zrobioneDni.length > 1 ? `<div class="zr-pasek">
      <button class="btn-link" data-zwin-wszystkie="0">▾ Rozwiń wszystkie</button>
      <button class="btn-link" data-zwin-wszystkie="1">▸ Zwiń wszystkie</button></div>` : '';
    // podsumowanie tygodnia pod nagłówkiem tygodnia: moje, a u menedżera osoby wybranej w filtrze
    const ktoTydzien = jestemAdminem() ? S.filtrOsoba || S.me.id : S.me.id;
    // oceny dni, tygodni i miesiąca: osoba z filtra, u menedżera bez filtra każda osoba osobno
    const ktoOceny = jestemAdminem() ? (S.filtrOsoba ? [S.filtrOsoba] : osobyDoZadan().map((p) => p.id)) : [S.me.id];
    v.innerHTML = htmlMiesiacKarta(ktoOceny, 'zrobione') + pasek + Object.entries(dni).map(([d, l]) => {
      const pn = d ? plusDni(d, -((parseYmd(d).getDay() + 6) % 7)) : '';
      const nowyTydzien = pn !== tydzien; tydzien = pn;
      // v45: plan pokazany tylko, gdy coś zostało niezrobione (100% było zawsze i nic nie mówiło)
      const w = podsumowanieDnia(d, S.filtrOsoba || null);
      const wynik = w.plan && w.procent < 100 ? `<span class="day-score ${w.procent >= 80 ? 'ok' : w.procent >= 50 ? 'mid' : 'bad'}">plan ${w.procent}%</span>` : '';
      return (nowyTydzien && pn ? `<div class="week-sep">Tydzień od ${parseYmd(pn).getDate()} ${MIESIACE_D[parseYmd(pn).getMonth()]}${ocenaTygodniaZnaczek(pn, ktoOceny)}</div>${tydzienPodNaglowkiem(pn, ktoTydzien)}` : '')
        + (() => {
          const domZw = d !== dzisD;
          const zw = czyZwiniete('zrobione:' + d, domZw);
          return `<div class="day-block${zw ? ' zwinieta' : ''}"><div class="day-title">
            <button class="day-zwin" data-zwin="zrobione:${d}" data-domyslnie="${domZw ? 1 : 0}" aria-expanded="${!zw}"><span class="strzalka">${zw ? '▸' : '▾'}</span> ${esc(naglowekDnia(d))}</button>
            <button class="day-right" data-podsum="${d}" title="Podsumowanie dnia">${ocenaZnaczek(d, ktoOceny)}${wynik}<b>${l.length} ✓</b> <span class="day-podsum">📊</span></button></div>`
            + (zw ? '' : zakladkiDnia(d, l, ktoOceny)) + '</div>';
        })();
    }).join('') + starsze || '<div class="empty">Nic jeszcze nie zostało odhaczone w ostatnich 4 miesiącach.</div>';
    return;
  }
  v.innerHTML = renderGrupy(zakres, moje ? 'Masz czysto. Nowe zadanie dodasz przyciskiem +' : 'Brak otwartych zadań.');
}

// ---------- OCENA DNIA, TYGODNIA I MIESIĄCA (od v41) ----------
// Liczy aplikacja regułami, bez AI i bez przebiegów w chmurze (decyzja Rafała 08.11.2026).
// Sam procent planu nie wystarcza (prawie zawsze 100%), więc ocena patrzy też na ruch w transakcjach,
// pracę z klientem, pilne, robotę wpisaną tego samego dnia i ile godzin zadań było w aplikacji.
const WAZNE_RE = [['akt', /\bakt(u|em|y|ów|ach)?\b|notariu/i], ['przedwstępna', /przedwst/i], ['rezerwacja', /rezerwac/i],
  ['pozysk', /pozysk|wy[lł][aą]czno|umow\w* (o )?po[sś]redn/i], ['umowa', /podpis\w* umow|umow\w* najm/i]];
const KLIENT_TYPY = ['teren', 'prezentacja', 'spotkanie'];
const wazneTyp = (z) => { if (z.typ === 'akt') return 'akt'; for (const [k, re] of WAZNE_RE) if (re.test(z.tytul || '')) return k; return z.typ === 'umowa' ? 'umowa' : ''; };
const minutyZad = (z) => (TYPY.find((t) => t.k === z.typ) || { min: 30 }).min;
const skrot = (t, n = 38) => (t.length > n ? t.slice(0, n - 1).trim() + '…' : t);
const tytuly = (l, n = 2) => l.slice(0, n).map((z) => `„${skrot(z.tytul)}”`).join(', ') + (l.length > n ? ` i ${l.length - n} więcej` : '');
const liczbaPL = (x) => String(x).replace('.', ',');
const kolorOceny = (o) => (o >= 8 ? 'ok' : o >= 6 ? 'mid' : 'bad');
const ROTA_PORADY = {
  pilne: 'Pilne zostają na koniec dnia. Rób je rano, przed resztą.',
  niez: 'Plan jest za duży albo za dużo wpada z boku. Planuj mniej, ale do końca.',
  ruch: 'Za mało dni z ruchem w transakcjach i z klientem. Zablokuj w kalendarzu stały czas na pozyski i prezentacje.',
  doskoku: 'Dużo pracy wpada z doskoku, wpisanej tego samego dnia. Wieczorem wpisz plan na następny dzień.',
  malo: 'W część dni mało wpisanych zadań. Wpisuj wszystko, wtedy ocena jest prawdziwa.',
  cykl: 'Stałe zadania wypadają. Zrób je jako pierwsze rano.'
};
const NAZWY_PROBLEMOW = { pilne: 'pilne zostawały', niez: 'niezrobione z planu', ruch: 'brak ruchu w transakcjach', doskoku: 'praca z doskoku', malo: 'mało wpisanych zadań', cykl: 'stałe zadania wypadały' };

function ocenaDnia(d, osobaId) {
  const p = osoba(osobaId) || {};
  const asyst = p.rola === 'asystentka';
  const plan = robocze().filter((z) => z.termin === d && z.przypisany === osobaId);
  const zrob = robocze().filter((z) => z.status === 'zrobione' && tsDzien(z.zrobione_kiedy) === d && (z.zrobione_przez || z.przypisany) === osobaId);
  if (!plan.length && !zrob.length) return null;
  const zrPlan = plan.filter((z) => z.status === 'zrobione');
  const niez = plan.filter((z) => z.status !== 'zrobione').sort(poPriorytecie);
  const procent = plan.length ? Math.round((100 * zrPlan.length) / plan.length) : null;
  const wazne = zrob.filter((z) => wazneTyp(z));
  const klient = zrob.filter((z) => !wazneTyp(z) && KLIENT_TYPY.includes(z.typ));
  const pilneNie = niez.filter((z) => (z.priorytet || 3) <= 1);
  const niezReszta = niez.filter((z) => (z.priorytet || 3) > 1);
  const pilneZr = zrob.filter((z) => (z.priorytet || 3) <= 1).length;
  const nadrobione = zrob.filter((z) => z.termin && z.termin < d).length;
  const doskoku = zrob.filter((z) => !z.termin || tsDzien(z.utworzono) === d).length;
  const cykl = plan.filter((z) => z.powtarzanie), cyklNie = niez.filter((z) => z.powtarzanie);
  const godz = Math.round(zrob.reduce((a, z) => a + minutyZad(z), 0) / 30) / 2;

  let o = 5;
  if (procent != null) o += procent >= 90 ? 2 : procent >= 70 ? 1 : procent < 50 ? -2 : 0;
  if (asyst) o += cykl.length && !cyklNie.length ? 1 : 0;
  else o += wazne.length >= 2 ? 2 : wazne.length || klient.length ? 1 : 0;
  if (pilneNie.length) o -= Math.min(2, pilneNie.length); else if (pilneZr) o += 1;
  if (godz >= 6) o += 1; else if (godz < 2) o -= 1;
  if (zrob.length >= 5 && doskoku / zrob.length > 0.6) o -= 1;
  o = Math.max(1, Math.min(10, o));

  const dobre = [], lepiej = [], kody = [];
  if (plan.length && procent === 100) dobre.push(`Cały plan zrobiony: ${zrPlan.length} z ${plan.length}.`);
  else if (procent != null && procent >= 80) dobre.push(`Plan zrobiony w ${procent}% (${zrPlan.length} z ${plan.length}).`);
  if (wazne.length) dobre.push(`Ruch w transakcjach: ${tytuly(wazne)}.`);
  if (klient.length) dobre.push(`Praca z klientem i w terenie: ${klient.length}.`);
  if (pilneZr && !pilneNie.length) dobre.push(`Pilne zrobione: ${pilneZr}.`);
  if (nadrobione) dobre.push(`Nadrobione zaległe: ${nadrobione}.`);
  if (asyst && cykl.length && !cyklNie.length) dobre.push(`Stałe zadania dnia zrobione (${cykl.length}).`);
  if (godz >= 6) dobre.push(`Pełny dzień: ok. ${liczbaPL(godz)} h zadań w aplikacji.`);

  if (pilneNie.length) { lepiej.push(`Pilne zostało niezrobione: ${tytuly(pilneNie)}.`); kody.push('pilne'); }
  if (asyst && cyklNie.length) { lepiej.push(`Stałe zadania niezrobione: ${tytuly(cyklNie)}.`); kody.push('cykl'); }
  if (niezReszta.length && !(asyst && niezReszta.every((z) => z.powtarzanie))) { lepiej.push(`Nie zrobione z planu: ${niezReszta.length} (${tytuly(niezReszta)}).`); kody.push('niez'); }
  if (!asyst && !wazne.length && !klient.length) { lepiej.push('Brak ruchu w transakcjach i spotkań z klientem. Na następny dzień zaplanuj choć jeden telefon do pozysku albo prezentację.'); kody.push('ruch'); }
  if (zrob.length >= 5 && doskoku / zrob.length > 0.6) { lepiej.push(`${doskoku} z ${zrob.length} zadań wpadło tego samego dnia albo bez terminu. Plan warto wpisać dzień wcześniej.`); kody.push('doskoku'); }
  if (godz < 2) { lepiej.push(`Mało zadań w aplikacji (ok. ${liczbaPL(godz)} h). Jeśli pracy było więcej, warto ją wpisywać, inaczej ocena jest zaniżona.`); kody.push('malo'); }

  return { d, osobaId, ocena: o, procent, plan: plan.length, zrPlan: zrPlan.length, zrob: zrob.length, godz, wazne, klient: klient.length,
    dobre: dobre.slice(0, 3), lepiej: lepiej.slice(0, 3), kody };
}
// ocena dnia liczy się dopiero po jego końcu
const dzienZakonczony = (d) => d < dzis();
function ocenyDnia(d, ids) { return dzienZakonczony(d) ? ids.map((id) => ocenaDnia(d, id)).filter(Boolean) : []; }
function ocenaZnaczek(d, ids) {
  const l = ocenyDnia(d, ids);
  if (!l.length) return '';
  const sr = Math.round(l.reduce((a, x) => a + x.ocena, 0) / l.length);
  return `<span class="day-score ocena ${kolorOceny(sr)}" title="Ocena dnia">⭐ ${sr}/10</span>`;
}
function htmlOcenaOsobyDnia(x, z_imieniem) {
  return `<div class="ocena-dzien">
    <div class="ocena-gora">${z_imieniem ? `${avatar(x.osobaId, true)} <b>${esc(osoba(x.osobaId).imie)}</b>` : '<b>Ocena dnia</b>'}<span class="ocena-duza ${kolorOceny(x.ocena)}">${x.ocena}/10</span></div>
    <div class="ocena-liczby">${x.plan ? `plan ${x.zrPlan}/${x.plan}` : 'bez planu'} · zrobione ${x.zrob} · ok. ${liczbaPL(x.godz)} h${x.wazne.length ? ` · transakcje ${x.wazne.length}` : ''}${x.klient ? ` · z klientem ${x.klient}` : ''}</div>
    <p class="ocena-dobre"><b>✅ Co było dobre</b></p>${x.dobre.length ? `<ul>${x.dobre.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="hint">Nic szczególnego w liczbach.</p>'}
    <p class="ocena-lepiej"><b>🎯 Co można zrobić lepiej</b></p>${x.lepiej.length ? `<ul>${x.lepiej.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="hint">Nic do poprawy w liczbach.</p>'}
  </div>`;
}
function zakladkiDnia(d, lista_, ids) {
  const karty = lista_.map((z) => karta(z, { zrobione: true })).join('');
  if (!dzienZakonczony(d)) return karty;
  const oceny = ocenyDnia(d, ids);
  if (!oceny.length) return karty;
  const tab = S.dzienTab[d] || 'zad';
  return `<div class="dzien-taby"><button class="chip chip-mala${tab === 'zad' ? ' on' : ''}" data-dzien-tab="${d}|zad">✓ Zadania (${lista_.length})</button>
      <button class="chip chip-mala${tab === 'pods' ? ' on' : ''}" data-dzien-tab="${d}|pods">📝 Podsumowanie</button></div>`
    + (tab === 'pods' ? `<div class="card ocena-karta">${oceny.map((x) => htmlOcenaOsobyDnia(x, oceny.length > 1 || ids.length > 1)).join('')}
      <p class="hint">Ocena liczona przez aplikację z zadań tego dnia: plan, pilne, ruch w transakcjach, praca z klientem, ile pracy wpadło z doskoku i ile godzin zadań było wpisanych.</p></div>` : karty);
}
// okres = tydzień albo miesiąc, z ocen zakończonych dni
function ocenaOkresu(od, doD, osobaId) {
  const dni = [];
  for (let d = od; d <= doD && dzienZakonczony(d); d = plusDni(d, 1)) { const x = ocenaDnia(d, osobaId); if (x) dni.push(x); }
  if (!dni.length) return null;
  const suma = (f) => dni.reduce((a, x) => a + f(x), 0);
  const kody = {};
  dni.forEach((x) => x.kody.forEach((k) => { kody[k] = (kody[k] || 0) + 1; }));
  const problemy = Object.entries(kody).sort((a, b) => b[1] - a[1]);
  const wazneRodzaje = {};
  dni.forEach((x) => x.wazne.forEach((z) => { const k = wazneTyp(z); wazneRodzaje[k] = (wazneRodzaje[k] || 0) + 1; }));
  const posort = [...dni].sort((a, b) => b.ocena - a.ocena);
  return { dni, srednia: Math.round((10 * suma((x) => x.ocena)) / dni.length) / 10, plan: suma((x) => x.plan), zrPlan: suma((x) => x.zrPlan),
    zrob: suma((x) => x.zrob), godz: suma((x) => x.godz), wazne: suma((x) => x.wazne.length), klient: suma((x) => x.klient), wazneRodzaje,
    najlepszy: posort[0], najgorszy: posort[posort.length - 1], problemy,
    porada: problemy.length && problemy[0][1] >= 2 ? ROTA_PORADY[problemy[0][0]] : 'Równy okres, bez powtarzających się problemów. Utrzymaj rytm.' };
}
const DNI_KROTKO = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];
// v45 (01.12.2026, Rafał: „za dużo informacji, których nie sprawdzam”): na wierzchu ocena, jedna linijka liczb,
// trend tygodni i porada tylko przy powtarzającym się problemie; siatka dni i najlepszy/najsłabszy dzień schowane w „Szczegóły”
function htmlOkres(o, osobaId, z_imieniem, tytul, trend) {
  const plan = o.plan ? `${Math.round((100 * o.zrPlan) / o.plan)}%` : '–';
  const rodzaje = Object.entries(o.wazneRodzaje).map(([k, n]) => `${k} ${n}`).join(', ');
  const asyst = osoba(osobaId).rola === 'asystentka';
  return `<div class="ocena-dzien">
    <div class="ocena-gora">${z_imieniem ? `${avatar(osobaId, true)} <b>${esc(osoba(osobaId).imie)}</b>` : `<b>${esc(tytul)}</b>`}<span class="ocena-duza ${kolorOceny(o.srednia)}">${liczbaPL(o.srednia)}/10</span></div>
    <div class="ocena-liczby">plan ${plan} · zrobione ${o.zrob} · ${liczbaPL(o.godz)} h${asyst ? '' : ` · transakcje ${o.wazne}`}</div>
    ${trend || ''}
    ${o.problemy.length && o.problemy[0][1] >= 2 ? `<p class="tyg-kom">🎯 ${esc(o.porada)}</p>` : ''}
    <details class="ocena-wiecej"><summary>Szczegóły: dni, najlepszy i najsłabszy</summary>
      <div class="ocena-pasek">${o.dni.map((x) => `<span class="ocena-dzien-chip ${kolorOceny(x.ocena)}" title="${esc(naglowekDnia(x.d))}">${DNI_KROTKO[parseYmd(x.d).getDay()]} ${parseYmd(x.d).getDate()}<b>${x.ocena}</b></span>`).join('')}</div>
      <div class="ocena-liczby">dni pracy ${o.dni.length}${o.plan ? ` · plan ${o.zrPlan}/${o.plan}` : ''}${asyst ? '' : `${rodzaje ? ` · ${esc(rodzaje)}` : ''} · z klientem ${o.klient}`}</div>
      <p class="ocena-dobre"><b>✅ Najlepszy:</b> ${esc(naglowekDnia(o.najlepszy.d))}, ${o.najlepszy.ocena}/10</p>
      ${o.najgorszy.d !== o.najlepszy.d ? `<p class="ocena-lepiej"><b>⚠️ Najsłabszy:</b> ${esc(naglowekDnia(o.najgorszy.d))}, ${o.najgorszy.ocena}/10${o.najgorszy.lepiej[0] ? `. ${esc(o.najgorszy.lepiej[0])}` : ''}</p>` : ''}
      ${o.problemy.length ? `<p class="ocena-lepiej"><b>🔁 Powtarzało się:</b> ${o.problemy.slice(0, 3).map(([k, n]) => `${NAZWY_PROBLEMOW[k]} (${n} ${n === 1 ? 'dzień' : 'dni'})`).join(', ')}</p>` : ''}
    </details>
  </div>`;
}
// v45: sama ocena tygodnia w nagłówku tygodnia (szczegóły ma podsumowanie miesiąca i podsumowanie dnia)
function ocenaTygodniaZnaczek(pn, ids) {
  const nd = plusDni(pn, 6);
  const l = ids.map((id) => ocenaOkresu(pn, nd, id)).filter(Boolean);
  if (!l.length) return '';
  const sr = Math.round((10 * l.reduce((a, o) => a + o.srednia, 0)) / l.length) / 10;
  return ` <span class="day-score ocena ${kolorOceny(sr)}" title="Średnia ocen dni${nd >= dzis() ? ', do wczoraj' : ''}">⭐ ${liczbaPL(sr)}</span>`;
}
function htmlOcenaTygodnia(pn, ids) {
  const nd = plusDni(pn, 6);
  const wyniki = ids.map((id) => [id, ocenaOkresu(pn, nd, id)]).filter(([, o]) => o);
  if (!wyniki.length) return '';
  const sr = Math.round((10 * wyniki.reduce((a, [, o]) => a + o.srednia, 0)) / wyniki.length) / 10;
  const doDzis = nd >= dzis() ? ', do wczoraj' : '';
  return `<details class="tyg-pod ocena-tyg"><summary>⭐ Ocena tygodnia z ocen dni: ${liczbaPL(sr)}/10${doDzis}</summary>
    <div class="card ocena-karta">${wyniki.map(([id, o]) => htmlOkres(o, id, ids.length > 1, 'Tydzień')).join('')}</div></details>`;
}
// miesiące do wyboru: bieżący (do wczoraj) i dwa zakończone (aplikacja trzyma ok. 120 dni zadań)
function miesiaceOceny() {
  const t = parseYmd(dzis()), l = [];
  for (let i = 0; i < 3; i++) { const x = new Date(t.getFullYear(), t.getMonth() - i, 1); l.push(ymd(x).slice(0, 7)); }
  return l;
}
function htmlMiesiac(ids) {
  const lista_ = miesiaceOceny();
  const domyslny = lista_[1]; // ostatni zakończony miesiąc
  const m = lista_.includes(S.miesiacOceny) ? S.miesiacOceny : domyslny;
  const [y, mm] = m.split('-').map(Number);
  const od = `${m}-01`, doD = ymd(new Date(y, mm, 0));
  const nazwa = (k) => { const [a, b] = k.split('-').map(Number); return `${MIESIACE[b - 1]} ${a}${k === lista_[0] ? ' (trwa)' : ''}`; };
  const wybor = `<div class="chips tyg-wybor">${lista_.map((k) => `<button class="chip chip-mala${k === m ? ' on' : ''}" data-miesiac-wybor="${k}">${esc(nazwa(k))}</button>`).join('')}</div>`;
  const wyniki = ids.map((id) => [id, ocenaOkresu(od, doD, id)]).filter(([, o]) => o);
  // tygodnie miesiąca: średnia ocen dni w każdym tygodniu, żeby było widać trend
  const tygodnie = (id) => {
    const out = [];
    for (let pn = plusDni(od, -((parseYmd(od).getDay() + 6) % 7)); pn <= doD; pn = plusDni(pn, 7)) {
      const o = ocenaOkresu(pn < od ? od : pn, plusDni(pn, 6) > doD ? doD : plusDni(pn, 6), id);
      if (o) out.push([pn, o.srednia]);
    }
    return out;
  };
  const tresc = wyniki.map(([id, o]) => {
    const tyg = tygodnie(id);
    const trend = tyg.length > 1 ? `<div class="ocena-tygodnie">Tygodnie: ${tyg.map(([pn, sr]) => `<span class="day-score ${kolorOceny(sr)}" title="od ${parseYmd(pn).getDate()}.${String(parseYmd(pn).getMonth() + 1).padStart(2, '0')}">${liczbaPL(sr)}</span>`).join(' → ')}</div>` : '';
    return htmlOkres(o, id, ids.length > 1, nazwa(m), trend);
  }).join('');
  return `${wybor}<div class="card ocena-karta">${tresc || '<div class="empty">Brak zadań w tym miesiącu.</div>'}</div>`;
}
function htmlMiesiacKarta(ids, gdzie) {
  const zw = czyZwiniete(gdzie + ':miesiac', true);
  return `<div class="grupa${zw ? ' zwinieta' : ''}"><button class="group-title zwin" data-zwin="${gdzie}:miesiac" data-domyslnie="1" aria-expanded="${!zw}"><span class="strzalka">${zw ? '▸' : '▾'}</span> 📅 Podsumowanie miesiąca</button>${zw ? '' : htmlMiesiac(ids)}</div>`;
}

// ---------- PANEL MENEDŻERA ----------
function htmlPanel() {
  const t = dzis();
  const tydzienTemu = plusDni(t, -6);
  const otwarte = robocze().filter((z) => z.status !== 'zrobione');
  const zalegle = otwarte.filter((z) => z.termin && z.termin < t);
  const pilne = otwarte.filter((z) => (z.priorytet || 3) === 1 && !(z.termin && z.termin < t) && !naLiscieBezTerminu(z));
  const jutro = plusDni(t, 1);
  const zrob7 = robocze().filter((z) => z.status === 'zrobione' && tsDzien(z.zrobione_kiedy) >= tydzienTemu);
  const kWToku = S.kredyty.filter((k) => k.status === 'w_toku');
  $('#stats').innerHTML = statsHtml([
    [zalegle.length, 'zaległe w zespole', true],
    [pilne.length, 'pilne otwarte', true],
    [otwarte.filter((z) => z.termin === t).length, 'na dziś'],
    [otwarte.filter((z) => z.termin === jutro).length, 'jutro'],
    [zrob7.length, 'zrobione w 7 dni']
  ]);

  const kartyOsob = ROLE_GRUPY.map(([r]) => aktywni().filter((p) => p.rola === r)).flat().map((p) => {
    const moje = otwarte.filter((z) => z.przypisany === p.id);
    const zal = moje.filter((z) => z.termin && z.termin < t).length;
    const dz = moje.filter((z) => z.termin === t).length;
    const ju = moje.filter((z) => z.termin === jutro).length;
    const zr = zrob7.filter((z) => z.zrobione_przez === p.id).length;
    return `<button class="person${zal ? ' alarm' : ''}" data-panel-osoba="${esc(p.id)}">
      <div class="person-top">${avatar(p.id)}<div><b>${esc(p.imie)}</b><small>${esc(ROLE[p.rola] || '')}</small></div></div>
      <div class="person-nums">
        <span><b class="${zal ? 'red' : ''}">${zal}</b>zaległe</span>
        <span><b>${dz}</b>na dziś</span>
        <span><b>${ju}</b>jutro</span>
        <span><b class="green">${zr}</b>zrobione 7 dni</span>
      </div>
    </button>`;
  }).join('');

  const dzisW = podsumowanieDnia(t, null);
  // każda sekcja panelu zwijana kliknięciem w nagłówek, stan pamiętany w przeglądarce
  // v45: zwinięte domyślnie to, czego Rafał na co dzień nie sprawdza (klucze z v45, żeby stary stan „rozwinięte” nie wracał)
  const sekcja = (k, tytul, tresc, alert, domZw) => {
    const zw = czyZwiniete('panel:' + k, !!domZw);
    return `<div class="grupa${zw ? ' zwinieta' : ''}"><button class="group-title zwin${alert ? ' alert' : ''}" data-zwin="panel:${k}" data-domyslnie="${domZw ? 1 : 0}" aria-expanded="${!zw}"><span class="strzalka">${zw ? '▸' : '▾'}</span> ${tytul}</button>${zw ? '' : tresc}</div>`;
  };
  const tydzOsoby = [S.me.id].concat(ROLE_GRUPY.map(([r]) => aktywni().filter((p) => p.rola === r && p.id !== S.me.id).map((p) => p.id)).flat());
  return `
    ${zalegle.length ? sekcja('zalegle', `Zaległe w zespole · ${zalegle.length}`, zalegle.sort(poPriorytecie).map((z) => karta(z)).join(''), true) : ''}
    ${pilne.length ? sekcja('pilne', `Pilne otwarte · ${pilne.length}`, pilne.sort(sortuj).map((z) => karta(z)).join('')) : ''}
    ${sekcja('zespol', 'Zespół', `<div class="people">${kartyOsob || '<div class="empty">Brak osób w zespole.</div>'}</div>`)}
    ${sekcja('miesiac', '📅 Miesiąc · ocena każdej osoby', htmlMiesiac(osobyDoZadan().map((p) => p.id)))}
    ${sekcja('tydzien45', '📊 Tydzień · podsumowanie', htmlTydzien(tydzOsoby), false, true)}
    ${sekcja('wyniki45', '📈 Wykonanie planu i efektywność', htmlWyniki(), false, true)}
`;
}

// ---------- PODSUMOWANIE TYGODNIA ----------
// Liczy i ocenia automat w chmurze (Olek, niedziela 23:00), aplikacja tylko pokazuje tabelę podsumowania_tygodnia.
async function wczytajPodsumowania() {
  if (!store.podsumowania) return;
  try { S.podsumowania = await store.podsumowania(); } catch (e) { S.podsumowania = []; } // tabela jeszcze nie założona
}
function htmlTydzien(osobyIds) {
  const wiersze = (S.podsumowania || []).filter((x) => osobyIds.includes(x.osoba));
  if (!wiersze.length) return '<p class="hint">Pierwsze podsumowanie pojawi się w niedzielę po 23:00.</p>';
  const tygodnie = [...new Set(wiersze.map((x) => x.tydzien))].sort().reverse();
  const tyg = tygodnie.includes(S.tydzien) ? S.tydzien : tygodnie[0];
  const zakres = (pn) => { const a = parseYmd(pn), b = parseYmd(plusDni(pn, 6)); return `${a.getDate()} ${MIESIACE_D[a.getMonth()]} – ${b.getDate()} ${MIESIACE_D[b.getMonth()]}`; };
  const wybor = `<div class="chips tyg-wybor">${tygodnie.slice(0, 10).map((pn) => `<button class="chip${pn === tyg ? ' on' : ''}" data-tydzien="${pn}">${esc(zakres(pn))}</button>`).join('')}</div>`;
  const karty = osobyIds.map((id) => wiersze.find((x) => x.osoba === id && x.tydzien === tyg)).filter(Boolean).map(kartaTygodnia).join('');
  return wybor + `<div class="people">${karty || '<div class="empty">Brak podsumowania w tym tygodniu.</div>'}</div>
    <p class="hint">Ważne: akty, umowy, pozyski, rezerwacje, przedwstępne. „Mogły poczekać” to ocena asystenta AI: zadania, które zjadły czas, a nie przybliżyły transakcji.</p>`;
}
// w zakładce Zrobione: zwinięte podsumowanie pod nagłówkiem każdego tygodnia
function tydzienPodNaglowkiem(pn, osobaId) {
  const x = (S.podsumowania || []).find((p) => p.osoba === osobaId && p.tydzien === pn);
  if (!x) return '';
  const d = x.dane || {};
  const zj = (d.zjadacze || {}).razem || 0, pl = d.plan || {};
  const linia = osoba(osobaId).rola === 'asystentka'
    ? `${d.zrobione || 0} zrobionych${pl.zaplanowane ? ` · plan ${pl.procent}%` : ''}`
    : `${d.zrobione || 0} zrobionych · ${(d.wazne || {}).razem || 0} ważnych · ${zj} mogło poczekać`;
  return `<details class="tyg-pod"><summary>📊 Podsumowanie tygodnia: ${linia}</summary>${kartaTygodnia(x)}</details>`;
}
function kartaTygodnia(x) {
    const d = x.dane || {}, w = d.wazne || {}, zj = d.zjadacze || { razem: 0, lista: [] }, pl = d.plan || {};
    const rozbicie = ['akty', 'umowy', 'pozyski', 'rezerwacje', 'przedwstępne'].filter((k) => w[k]).map((k) => `${k} ${w[k]}`).join(', ');
    const naglowek = `<div class="person-top">${avatar(x.osoba)}<div><b>${esc(osoba(x.osoba).imie)}</b><small>${pl.zaplanowane ? `plan tygodnia ${pl.zrobione}/${pl.zaplanowane} · ${pl.procent}%` : 'bez zadań z terminem w tym tygodniu'}</small></div></div>`;
    // asystentka: same liczby biura i komentarz do niej; ważne i zjadacze czasu to miara menedżera
    if (osoba(x.osoba).rola === 'asystentka') return `<div class="person tyg">${naglowek}
      <div class="person-nums tyg-nums">
        <span><b class="green">${d.zrobione || 0}</b>zrobione</span>
        <span><b>${pl.zaplanowane ? pl.procent + '%' : '–'}</b>plan</span>
      </div>
      ${d.wskazowki ? [['dobrze', '✅ Dobrze ci poszło'], ['skup_sie', '🎯 Na tym się skup'], ['za_malo', '⚠️ Tego było za mało']]
        .filter(([k]) => d.wskazowki[k]).map(([k, t]) => `<p class="tyg-kom"><b>${t}:</b> ${esc(d.wskazowki[k])}</p>`).join('') : ''}
      ${d.odciaz && d.odciaz.length ? `<div class="tyg-del"><b>🤝 Odciąż Rafała w tym tygodniu</b><ul>${d.odciaz.map((z) => `<li><b>${esc(z.tytul)}</b>${z.jak ? ` · ${esc(z.jak)}` : ''}</li>`).join('')}</ul></div>` : ''}
      ${d.komentarz ? `<p class="tyg-kom">💬 ${esc(d.komentarz)}</p>` : ''}
    </div>`;
    return `<div class="person tyg">
      ${naglowek}
      <div class="person-nums tyg-nums">
        <span><b class="green">${d.zrobione || 0}</b>zrobione</span>
        <span><b>${w.razem || 0}</b>ważne</span>
        <span><b>${d.admin || 0}</b>admin.</span>
        <span><b>${d.teren || 0}</b>w terenie</span>
        <span><b class="${zj.razem ? 'red' : ''}">${zj.razem || 0}</b>mogły poczekać</span>
      </div>
      ${rozbicie ? `<p class="tyg-linia">⭐ ${esc(rozbicie)}</p>` : ''}
      ${zj.lista && zj.lista.length ? `<details class="tyg-zj"><summary>⏳ Zjadacze czasu: ${zj.razem}</summary><ul>${zj.lista.map((z) => `<li><b>${esc(z.tytul)}</b>${z.powod ? ` · ${esc(z.powod)}` : ''}</li>`).join('')}</ul></details>` : ''}
      ${d.delegacja && d.delegacja.length ? `<details class="tyg-del"><summary><b>👩‍💼 Oddeleguj do Anety (${d.delegacja.length})</b></summary><ul>${d.delegacja.map((z) => `<li><b>${esc(z.tytul)}</b>${z.jak ? ` · ${esc(z.jak)}` : ''}</li>`).join('')}</ul></details>` : ''}
      ${d.bilans_asystentki ? htmlBilansAsystentki(d.bilans_asystentki) : ''}
      ${d.komentarz ? `<p class="tyg-kom">💬 ${esc(d.komentarz)}</p>` : ''}
    </div>`;
}
// bilans etatu asystentki (u menedżera): ile przejęła i czy pozyski + teren rosną względem tygodni sprzed jej startu
function htmlBilansAsystentki(b) {
  const t = b.teraz || {}, p = b.przed || {};
  const ikona = { ok: '✅', uwaga: '⚠️', brak: '❔' }[b.ocena] || '';
  return `<div class="tyg-bilans ${esc(b.ocena || '')}"><b>💰 Czy etat Anety się spina</b>
    <div class="person-nums tyg-nums">
      <span><b>${t.asystentka || 0}</b>przejęła</span>
      <span><b>${t.pozyski || 0}</b>pozyski <small>(przed ${p.pozyski ?? '–'})</small></span>
      <span><b>${t.teren || 0}</b>teren <small>(przed ${p.teren ?? '–'})</small></span>
      <span><b>${t.admin || 0}</b>Twój admin. <small>(przed ${p.admin ?? '–'})</small></span>
    </div>
    <p>${ikona} ${esc(b.werdykt || '')}</p>${b.prog ? `<small>${esc(b.prog)}</small>` : ''}</div>`;
}

// ---------- KREDYTY ----------
function htmlKredyty() {
  const lista = S.kredyty.filter((k) => k.status === S.filtrKredyt).filter(pasuje)
    .sort((a, b) => etapyZrobione(a) - etapyZrobione(b) || (b.zmieniono || '').localeCompare(a.zmieniono || ''));
  const ile = (s) => S.kredyty.filter((k) => k.status === s).length;
  $('#stats').innerHTML = statsHtml([[ile('w_toku'), 'w toku'], [ile('uruchomiony'), 'uruchomione'], [ile('odpadl'), 'odpadły']]);
  const filtr = Object.entries(K_STATUSY).map(([k, n]) => `<button class="chip${S.filtrKredyt === k ? ' on' : ''}" data-kfiltr="${k}">${n} · ${ile(k)}</button>`).join('');
  const karty = lista.map((k) => {
    const n = etapyZrobione(k), nast = nastepnyEtap(k);
    const braki = (k.braki || []).filter((b) => !b.zrobione).length;
    return `<div class="task kredyt" data-kredyt="${esc(k.id)}">
      <div class="task-body">
        <div class="task-title">🏦 ${esc(k.klient)}</div>
        <div class="task-meta">${k.bank ? `<span>${esc(k.bank)}</span>` : ''}${k.oferta ? `<span class="tag">${esc(k.oferta)}</span>` : ''}</div>
        <div class="bar"><i style="width:${Math.round((n / ETAPY.length) * 100)}%"></i></div>
        <div class="task-meta"><span>${n}/${ETAPY.length}</span><span>${k.status === 'w_toku' && nast ? 'następny: ' + esc(nast.n) : esc(K_STATUSY[k.status])}</span>${braki ? `<span class="tag p1">do uzupełnienia: ${braki}</span>` : ''}</div>
        ${k.zmienil ? `<div class="task-meta"><span>zmiana: ${esc(osoba(k.zmienil).imie)}, ${esc(kiedyTs(k.zmieniono))}</span></div>` : ''}
      </div>
      ${k.doradca ? avatar(k.doradca) : ''}
    </div>`;
  }).join('');
  const info = mogeKredyty() ? '' : '<p class="hint">Widzisz klientów, których przekazałeś do doradcy. Etapy odhacza doradca.</p>';
  return `<div class="chips">${filtr}</div>${info}${karty || '<div class="empty">Brak klientów w tej grupie. Nowego dodasz przyciskiem +</div>'}`;
}
function otworzKredyt(k) {
  S.kredyt = k || null;
  const doradcy = aktywni().filter((p) => p.rola === 'doradca');
  S.kForm = k ? JSON.parse(JSON.stringify(k)) : {
    klient: '', oferta: '', bank: '', notatka: '', etapy: {}, braki: [], status: 'w_toku',
    doradca: mojaRola() === 'doradca' ? S.me.id : (doradcy[0] ? doradcy[0].id : null)
  };
  $('#k-tytul').textContent = k ? 'Klient kredytowy' : 'Nowy klient kredytowy';
  $('#k-klient').value = S.kForm.klient;
  $('#k-oferta').value = S.kForm.oferta;
  $('#k-bank').value = S.kForm.bank;
  $('#k-notatka').value = S.kForm.notatka;
  const banki = [...new Set(S.kredyty.map((x) => x.bank).filter(Boolean).concat(['PKO BP', 'Pekao', 'mBank', 'Santander', 'ING', 'Millennium', 'BNP Paribas', 'Alior', 'Credit Agricole', 'VeloBank']))];
  $('#banki-lista').innerHTML = banki.map((b) => `<option value="${esc(b)}">`).join('');
  $('#k-usun').style.display = k && jestemAdminem() ? '' : 'none';
  const tylkoOdczyt = k && !mogeKredyty();
  ['#k-klient', '#k-oferta', '#k-bank', '#k-notatka'].forEach((s) => { $(s).disabled = !!tylkoOdczyt; });
  $('#k-zapisz').style.display = tylkoOdczyt ? 'none' : '';
  rysujKredyt();
  wejdz('kredyt');
}
function rysujKredyt() {
  const f = S.kForm;
  const edytowalne = mogeKredyty() || !S.kredyt;
  const doradcy = S.osoby.filter((p) => (p.aktywny !== false && ['doradca', 'admin'].includes(p.rola)) || p.id === f.doradca);
  $('#k-doradca').innerHTML = doradcy.map((p) => `<button type="button" class="chip${f.doradca === p.id ? ' on' : ''}" data-kdoradca="${esc(p.id)}" ${edytowalne ? '' : 'disabled'}>${avatar(p.id, true)} ${esc(p.imie)}</button>`).join('');
  const mozeOdhaczac = mogeKredyty();
  $('#k-etapy-card').style.display = S.kredyt || mozeOdhaczac ? '' : 'none';
  $('#k-postep').textContent = `${etapyZrobione(f)}/${ETAPY.length}`;
  $('#k-etapy').innerHTML = ETAPY.map((e, i) => {
    const w = f.etapy && f.etapy[e.k];
    return `<button type="button" class="etap${w ? ' on' : ''}" data-etap="${e.k}" ${mozeOdhaczac ? '' : 'disabled'}>
      <span class="etap-box">${w ? '✓' : i + 1}</span>
      <span class="etap-txt">${esc(e.n)}${w ? `<small>${esc(osoba(w.kto).imie)}, ${esc(kiedyTs(w.kiedy))}</small>` : ''}</span>
    </button>`;
  }).join('');
  // do uzupełnienia: dopisuje menedżer albo doradca, odhacza doradca (lub menedżer)
  const braki = f.braki || [];
  const otwBraki = braki.filter((b) => !b.zrobione).length;
  $('#k-braki-licznik').textContent = braki.length ? `${otwBraki} z ${braki.length} brakuje` : '';
  $('#k-braki').innerHTML = braki.map((b) => `<div class="brak${b.zrobione ? ' on' : ''}">
      <button type="button" class="etap-box" data-brak="${esc(b.id)}" ${mozeOdhaczac ? '' : 'disabled'}>${b.zrobione ? '✓' : ''}</button>
      <span class="etap-txt">${esc(b.tekst)}<small>${b.zrobione ? `dostarczone: ${esc(osoba(b.kto_zrobil).imie)}, ${esc(kiedyTs(b.kiedy_zrobione))}` : `dopisał(a): ${esc(osoba(b.kto).imie)}, ${esc(kiedyTs(b.kiedy))}`}</small></span>
      ${mozeOdhaczac ? `<button type="button" class="mini-x" data-brak-usun="${esc(b.id)}" aria-label="Usuń">✕</button>` : ''}
    </div>`).join('') || '<p class="hint">Brak braków. Dopisz, czego doradca potrzebuje od klienta, np. zaświadczenie o zarobkach, wyciąg z konta, operat.</p>';
  $('#k-braki-dodaj').style.display = mozeOdhaczac ? '' : 'none';
  $('#k-status').innerHTML = Object.entries(K_STATUSY).map(([k, n]) => `<button type="button" data-kstatus="${k}" class="${f.status === k ? 'on' : ''}" ${mozeOdhaczac ? '' : 'disabled'}>${n}</button>`).join('');
}
async function zapiszKredyt(cicho) {
  const f = S.kForm;
  f.klient = $('#k-klient').value.trim();
  f.oferta = $('#k-oferta').value.trim();
  f.bank = $('#k-bank').value.trim();
  f.notatka = $('#k-notatka').value.trim();
  if (!f.klient) { toast('Wpisz klienta'); return false; }
  const nowe = !S.kredyt;
  const rekord = { klient: f.klient, oferta: f.oferta, bank: f.bank, notatka: f.notatka, etapy: f.etapy || {}, braki: f.braki || [], status: f.status, doradca: f.doradca || null, zmienil: S.me.id, zmieniono: new Date().toISOString() };
  if (nowe) { rekord.id = uuid(); rekord.utworzyl = S.me.id; } else rekord.id = S.kredyt.id;
  try {
    const w = await store.zapiszKredyt(rekord, nowe);
    const i = S.kredyty.findIndex((x) => x.id === w.id);
    if (i >= 0) S.kredyty[i] = w; else S.kredyty.push(w);
    S.kredyt = w;
    $('#k-usun').style.display = jestemAdminem() ? '' : 'none';
    if (!cicho) toast(nowe ? 'Klient dodany' : 'Zapisane');
    return true;
  } catch (e) { toast('Nie zapisano: ' + e.message); return false; }
}
$('#kredyt-form').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const f = S.kForm;
  if (b.dataset.kdoradca) { f.doradca = b.dataset.kdoradca; rysujKredyt(); return; }
  if (b.dataset.brak) {
    const x = (f.braki || []).find((y) => y.id === b.dataset.brak);
    if (x) {
      x.zrobione = !x.zrobione;
      x.kto_zrobil = x.zrobione ? S.me.id : null;
      x.kiedy_zrobione = x.zrobione ? new Date().toISOString() : null;
      rysujKredyt();
      if (S.kredyt) await zapiszKredyt(true);
    }
    return;
  }
  if (b.dataset.brakUsun) {
    f.braki = (f.braki || []).filter((y) => y.id !== b.dataset.brakUsun);
    rysujKredyt();
    if (S.kredyt) await zapiszKredyt(true);
    return;
  }
  if (b.id === 'k-brak-btn') { await dodajBrak(); return; }
  if (b.dataset.etap) {
    f.etapy = f.etapy || {};
    if (f.etapy[b.dataset.etap]) delete f.etapy[b.dataset.etap];
    else f.etapy[b.dataset.etap] = { kiedy: new Date().toISOString(), kto: S.me.id };
    if (f.etapy.uruchomienie) f.status = 'uruchomiony';
    else if (f.status === 'uruchomiony') f.status = 'w_toku';
    rysujKredyt();
    if (S.kredyt) await zapiszKredyt(true); // odhaczenie zapisuje się od razu
    return;
  }
  if (b.dataset.kstatus) {
    f.status = b.dataset.kstatus; rysujKredyt();
    if (S.kredyt) { await zapiszKredyt(true); toast('Status: ' + K_STATUSY[f.status]); }
    return;
  }
  if (b.id === 'k-usun') {
    if (!confirm('Usunąć tego klienta kredytowego?')) return;
    try { await store.usunKredyt(S.kredyt.id); S.kredyty = S.kredyty.filter((x) => x.id !== S.kredyt.id); toast('Usunięte'); cofnij(); }
    catch (err) { toast(err.message); }
  }
});
async function dodajBrak() {
  const pole = $('#k-brak-tekst');
  const t = pole.value.trim();
  if (!t) return;
  pole.value = '';
  pole.focus();
  S.kForm.braki = (S.kForm.braki || []).concat([{ id: uuid(), tekst: t.slice(0, 200), kto: S.me.id, kiedy: new Date().toISOString(), zrobione: false }]);
  rysujKredyt();
  if (S.kredyt) await zapiszKredyt(true);
}
$('#k-brak-tekst').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); dodajBrak(); } });
$('#kredyt-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#k-zapisz').disabled = true;
  if (await zapiszKredyt(false)) cofnij();
  $('#k-zapisz').disabled = false;
});

// ---------- LISTY (zakładki jak w To Do) ----------
function htmlListy() {
  const otwarte = (id) => S.zadania.filter((z) => z.lista_id === id && z.status !== 'zrobione').length;
  const wszystkie = (id) => S.zadania.filter((z) => z.lista_id === id).length;
  const karta_ = (l) => `<div class="list-card" role="button" tabindex="0" data-id="${esc(l.id)}" data-otworz-liste="${esc(l.id)}">
      <span class="drag" data-drag="1" title="Przeciągnij, żeby zmienić kolejność">⠿</span>
      <span class="list-ico">${esc(l.ikona)}</span>
      <span class="list-name">${esc(l.nazwa)}<small>${l.szablon ? `szablon · ${wszystkie(l.id)} pozycji` : `${otwarte(l.id)} otwartych`}${l.wspolna ? '' : ' · prywatna'}${l.wlasciciel !== S.me.id ? ' · dla ' + esc(osoba(l.wlasciciel).imie) : ''}</small></span>
      <span class="list-count">${l.szablon ? '📑' : otwarte(l.id)}</span>
    </div>`;
  const q = S.szukaj.toLowerCase();
  const poKolei = (a, b) => kluczListy(a) - kluczListy(b);
  const zwykle = S.listy.filter((l) => !l.szablon).filter((l) => !q || l.nazwa.toLowerCase().includes(q)).sort(poKolei);
  const szablony = S.listy.filter((l) => l.szablon).sort(poKolei);
  const wynik = q ? robocze().filter((z) => z.lista_id).filter(pasuje) : [];
  $('#stats').innerHTML = statsHtml([[zwykle.length, 'list'], [szablony.length, 'szablonów'], [robocze().filter((z) => z.lista_id && z.status !== 'zrobione').length, 'otwartych na listach']]);
  return `
    ${wynik.length ? `<div class="group-title">Znalezione na listach · ${wynik.length}</div>${wynik.map((z) => karta(z)).join('')}` : ''}
    <div class="group-title">Listy</div>
    <div class="sortuj-listy">${zwykle.map(karta_).join('')}</div>${zwykle.length ? '' : '<div class="empty">Nie masz jeszcze list. Na przykład „Filmy do nagrania” albo „Opłaty, wrzesień”.</div>'}
    <button class="btn-ghost wide dashed" data-nowa-lista="zwykla">+ Nowa lista</button>
    <div class="group-title">Szablony · wzory do powielania co miesiąc</div>
    <div class="sortuj-listy">${szablony.map(karta_).join('')}</div>${szablony.length ? '' : '<p class="hint">Szablon to lista wzór, np. „Szablon, opłaty”. Jednym kliknięciem robisz z niej „Opłaty, październik” ze wszystkimi pozycjami.</p>'}
    <button class="btn-ghost wide dashed" data-nowa-lista="szablon">+ Nowy szablon</button>`;
}
async function nowaLista(szablon) {
  const nazwa = (prompt(szablon ? 'Nazwa szablonu (np. Szablon, opłaty):' : 'Nazwa listy (np. Filmy do nagrania):', '') || '').trim();
  if (!nazwa) return null;
  const ikona = /opłat|oplat|rachun|faktur|płat/i.test(nazwa) ? '💰' : /film|rolk|nagra|wideo/i.test(nazwa) ? '🎬' : /dokument|umow/i.test(nazwa) ? '📄' : '📋';
  try {
    const l = await store.zapiszListe({ id: uuid(), nazwa: nazwa.slice(0, 80), ikona, wspolna: true, szablon: !!szablon, wlasciciel: S.me.id }, true);
    S.listy.push(l);
    otworzListe(l.id);
    return l;
  } catch (e) { toast('Nie utworzono: ' + e.message); return null; }
}
function otworzListe(id) {
  S.otwartaLista = id;
  renderLista();
  if (biezacy() !== 'lista') wejdz('lista');
  setTimeout(() => { const i = $('#l-szybko'); if (i && !('ontouchstart' in window)) i.focus(); }, 50);
}
// kolejność na liście: ręczna (przeciąganie); bez ustawionej kolejności liczy się moment dodania
const klucz = (z) => (z.kolejnosc != null ? Number(z.kolejnosc) : (Date.parse(z.utworzono) || 0));
function renderLista() {
  const l = lista(S.otwartaLista);
  const el = $('#lista');
  if (!l) { el.innerHTML = '<div class="empty">Ta lista została usunięta.</div>'; el.dataset.lista = ''; return; }
  // szkielet z polem dodawania budujemy raz na listę, żeby odświeżanie nie zabierało kursora
  if (el.dataset.lista !== l.id) {
    el.dataset.lista = l.id;
    el.innerHTML = `
      <div id="l-head"></div>
      <div id="l-dla"></div>
      <form id="l-dodaj" class="quick-add"><input id="l-szybko" maxlength="300" placeholder="+ Dodaj pozycję i naciśnij Enter" autocomplete="off" enterkeyhint="done"><button class="btn-primary" type="submit">Dodaj</button></form>
      <p class="hint">Enter dodaje pozycję, a pole zostaje gotowe na następną. Kolejność zmienisz, przeciągając uchwyt ⠿. Termin i priorytet ustawisz po kliknięciu pozycji.</p>
      <div id="l-otwarte"></div>
      <div id="l-zrobione"></div>
      <div id="l-ustawienia"></div>`;
    $('#l-dodaj').onsubmit = (e) => { e.preventDefault(); dodajNaListe(); };
    wlaczPrzeciaganie($('#l-otwarte'));
  }
  const moja = l.wlasciciel === S.me.id || jestemAdminem();
  const zad = S.zadania.filter((z) => z.lista_id === l.id);
  const otwarte = zad.filter((z) => z.status !== 'zrobione').sort((a, b) => klucz(a) - klucz(b));
  const zrobione = zad.filter((z) => z.status === 'zrobione').sort((a, b) => (b.zrobione_kiedy || '').localeCompare(a.zrobione_kiedy || ''));
  const proc = zad.length ? Math.round((zrobione.length / zad.length) * 100) : 0;
  $('#l-head').innerHTML = `
    <div class="card">
      <div class="list-head"><span class="list-ico big">${esc(l.ikona)}</span><div><h1 class="detail-title">${esc(l.nazwa)}</h1>
      <small class="hint">${l.szablon ? 'Szablon' : 'Lista'} · ${l.wspolna ? 'wspólna dla zespołu' : 'prywatna'} · dla ${esc(imieJa(osoba(l.wlasciciel)))}</small></div></div>
      ${!l.szablon && zad.length ? `<div class="bar"><i style="width:${proc}%"></i></div><small class="hint">${zrobione.length}/${zad.length} zrobione (${proc}%)</small>` : ''}
    </div>
    ${l.szablon ? '<button class="btn-primary wide" id="l-uzyj">📑 Utwórz listę z tego szablonu</button><div class="spacer"></div>' : ''}`;
  if (!$('#l-otwarte').classList.contains('przeciagam')) {
    $('#l-otwarte').innerHTML = otwarte.map((z) => karta(z, { bezListy: true, uchwyt: true })).join('') || '<div class="empty">Pusto. Dodaj pierwszą pozycję powyżej.</div>';
  }
  // dla kogo jest lista: właściciel w bazie (menedżer albo właściciel zmienia), nowe pozycje idą do tej osoby; + przekazanie całej listy
  const osoby = osobyDoZadan();
  if (!l.szablon && osoby.length > 1) {
    const dla = dlaListy(l);
    const doPrzekazania = otwarte.filter((z) => z.przypisany !== dla && mogePrzekazac(z));
    $('#l-dla').innerHTML = `<div class="sub">Lista dla</div>
      <div class="chips">${osoby.map((p) => `<button type="button" class="chip${dla === p.id ? ' on' : ''}" data-dla-listy="${esc(p.id)}">${esc(imieJa(p))}</button>`).join('')}</div>
      ${doPrzekazania.length ? `<button type="button" class="btn-ghost wide" id="l-przekaz-wszystkie">⇄ Przekaż ${doPrzekazania.length} otwarte: ${esc(osoba(dla).imie)}</button>` : ''}`;
    $('#l-dla').onclick = async (e) => {
      const b = e.target.closest('[data-dla-listy]');
      if (b) {
        const kto = b.dataset.dlaListy;
        if (!jestemAdminem()) { ustawDlaListy(l, kto); renderLista(); return; } // zmiana właściciela w bazie tylko menedżer (RLS)
        ustawDlaListy(l, '');
        try { const w = await store.zapiszListe({ id: l.id, wlasciciel: kto }, false); Object.assign(l, w, { wlasciciel: kto }); toast(`Lista dla: ${osoba(kto).imie}`); }
        catch (err) { toast('Nie zmieniono: ' + err.message); }
        renderLista();
        return;
      }
      if (e.target.closest('#l-przekaz-wszystkie')) {
        if (!confirm(`Przekazać otwarte pozycje z listy „${l.nazwa}” (${doPrzekazania.length}) osobie: ${osoba(dla).imie}?`)) return;
        doPrzekazania.forEach((z) => zmienZadanie(z.id, { przypisany: dla, w_kalendarzu: false }, `Przekazano: ${osoba(z.przypisany).imie} → ${osoba(dla).imie}`, () => {}));
        toast(`Przekazane: ${osoba(dla).imie} (${doPrzekazania.length})`);
      }
    };
  } else $('#l-dla').innerHTML = '';
  $('#l-zrobione').innerHTML = zrobione.length ?`<div class="group-title">Zrobione · ${zrobione.length}</div>${zrobione.map((z) => karta(z, { zrobione: true, bezListy: true })).join('')}` : '';
  $('#l-ustawienia').innerHTML = moja ? `<div class="card"><div class="card-title">Ustawienia listy</div>
      <div class="sub">Ikona</div><div class="chips" id="l-ikony">${IKONY_LIST.map((i) => `<button type="button" class="chip${l.ikona === i ? ' on' : ''}" data-ikona="${i}">${i}</button>`).join('')}</div>
      <div class="btn-row wrap">
        <button class="btn-ghost" id="l-nazwa">Zmień nazwę</button>
        <button class="btn-ghost" id="l-wspolna">${l.wspolna ? 'Zrób prywatną' : 'Udostępnij zespołowi'}</button>
        <button class="btn-ghost" id="l-szablon">${l.szablon ? 'Zamień w zwykłą listę' : 'Zapisz jako szablon'}</button>
        <button class="btn-danger" id="l-usun">Usuń listę</button>
      </div></div>` : '';
  const zmien = async (zm) => {
    try { const w = await store.zapiszListe(Object.assign({ id: l.id }, zm), false); Object.assign(l, w); renderLista(); }
    catch (err) { toast(err.message); }
  };
  if (l.szablon) $('#l-uzyj').onclick = () => uzyjSzablonu(l);
  if (!moja) return;
  $('#l-ikony').onclick = (e) => { const b = e.target.closest('[data-ikona]'); if (b) zmien({ ikona: b.dataset.ikona }); };
  $('#l-nazwa').onclick = () => { const n = (prompt('Nowa nazwa:', l.nazwa) || '').trim(); if (n) zmien({ nazwa: n.slice(0, 80) }); };
  $('#l-wspolna').onclick = () => zmien({ wspolna: !l.wspolna });
  $('#l-szablon').onclick = () => zmien({ szablon: !l.szablon });
  $('#l-usun').onclick = async () => {
    if (!confirm(`Usunąć listę „${l.nazwa}” razem z ${zad.length} pozycjami?`)) return;
    try { await store.usunListe(l.id); S.listy = S.listy.filter((x) => x.id !== l.id); S.zadania = S.zadania.filter((z) => z.lista_id !== l.id); toast('Lista usunięta'); cofnij(); }
    catch (err) { toast(err.message); }
  };
}
const dlaListy = (l) => {
  let id = null;
  try { id = localStorage.getItem('rm-lista-dla:' + l.id); } catch (e) { /* tryb prywatny */ }
  const ok = (x) => osobyDoZadan().some((p) => p.id === x);
  return ok(id) ? id : ok(l.wlasciciel) ? l.wlasciciel : S.me.id;
};
const ustawDlaListy = (l, id) => { try { localStorage.setItem('rm-lista-dla:' + l.id, id); } catch (e) { /* tryb prywatny */ } };
// seryjne dodawanie: pole czyści się od razu i zostaje aktywne, pozycja pojawia się bez czekania na bazę
async function dodajNaListe() {
  const l = lista(S.otwartaLista);
  const pole = $('#l-szybko');
  const t = pole.value.trim();
  if (!l || !t) return;
  pole.value = '';
  pole.focus();
  const z = { id: uuid(), tytul: t, typ: 'zadanie', przypisany: dlaListy(l), priorytet: 3, oferta: '', opis: '', status: 'otwarte', utworzyl: S.me.id, lista_id: l.id, kalendarz: false, w_kalendarzu: false, kolejnosc: Date.now(), utworzono: new Date().toISOString(), zmieniono: new Date().toISOString() };
  S.zadania.push(z);
  renderLista();
  try {
    const w = await store.zapiszZadanie(Object.assign({}, z), true, [`Dodano na listę: ${l.nazwa}`]);
    Object.assign(z, w);
  } catch (err) {
    S.zadania = S.zadania.filter((x) => x.id !== z.id);
    renderLista();
    if (!pole.value) pole.value = t;
    toast('Nie zapisano: ' + err.message);
  }
}
// przeciąganie za uchwyt ⠿ (palec albo mysz); zapisuje tylko przesuniętą pozycję
let ostatniePrzeciagniecie = 0;
const kluczListy = (l) => (l && l.kolejnosc ? Number(l.kolejnosc) : (Date.parse(l && l.utworzono) || 0));
// wspólny zapis nowej pozycji: środek między sąsiadami (zapisuje się tylko przesunięty element)
function nowaPozycja(kp, kn) {
  if (kp != null && kn != null) return (kp + kn) / 2;
  if (kp != null) return kp + 1000;
  if (kn != null) return kn - 1000;
  return null;
}
async function zapiszKolejnoscZadania(id, prevId, nextId) {
  const z = S.zadania.find((x) => x.id === id);
  const kp = prevId ? klucz(S.zadania.find((x) => x.id === prevId) || {}) : null;
  const kn = nextId ? klucz(S.zadania.find((x) => x.id === nextId) || {}) : null;
  const nowy = nowaPozycja(kp, kn);
  if (!z || nowy == null || nowy === klucz(z)) return;
  z.kolejnosc = nowy;
  try { await store.zapiszZadanie({ id, kolejnosc: nowy, zmieniono: new Date().toISOString() }, false, []); }
  catch (err) { toast('Nie zapisano kolejności: ' + err.message); }
}
async function zapiszKolejnoscListy(id, prevId, nextId) {
  const l = lista(id);
  const nowy = nowaPozycja(prevId ? kluczListy(lista(prevId)) : null, nextId ? kluczListy(lista(nextId)) : null);
  if (!l || nowy == null) return;
  l.kolejnosc = nowy;
  try { await store.zapiszListe({ id, kolejnosc: nowy }, false); }
  catch (err) { toast('Nie zapisano kolejności: ' + err.message); }
}
// zadanie upuszczone w innej grupie: dzień (Dziś, Jutro, data), lista albo Bez terminu; zapisuje nowe miejsce razem z kolejnością
function przeniesDoGrupy(id, cel, nazwa, skad, prevId, nextId) {
  const z = S.zadania.find((x) => x.id === id);
  if (!z) return;
  if (cel === 'zalegle') { toast('Do Zaległych nie da się przenieść, wybierz dzień'); odrysuj(); return; }
  const zmiana = cel === 'bez' ? { termin: null, lista_id: null }
    : cel.startsWith('l:') ? { termin: null, lista_id: cel.slice(2) }
    : { termin: cel.slice(2) };
  if ('termin' in zmiana && (zmiana.termin || '') !== (z.termin || '')) zmiana.w_kalendarzu = false;
  const kp = prevId ? klucz(S.zadania.find((x) => x.id === prevId) || {}) : null;
  const kn = nextId ? klucz(S.zadania.find((x) => x.id === nextId) || {}) : null;
  const poz = nowaPozycja(kp, kn);
  if (poz != null) zmiana.kolejnosc = poz;
  zmienZadanie(id, zmiana, `Przeniesione: ${skad} → ${nazwa}`, () => toast('Przeniesione: ' + nazwa));
}
function wlaczPrzeciaganie(kontener, zapisz = zapiszKolejnoscZadania) {
  kontener.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('[data-drag]');
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    const el = h.closest('[data-id]');
    // karta zadania w grupach (Moje, Wszystkie) może przejść do innej grupy; listy i ekran listy tylko zmieniają kolejność
    const grupaStart = el.classList.contains('task') && el.parentNode.dataset.cel != null ? el.parentNode : null;
    let startY = e.clientY;
    const startScroll = window.scrollY;
    kontener.classList.add('przeciagam');
    el.classList.add('dragging');
    try { h.setPointerCapture(e.pointerId); } catch (err) { /* stare przeglądarki */ }
    // pozycja palca/myszy; przewijanie przy krawędzi ekranu chodzi samo w pętli klatek, także gdy palec stoi
    let y = e.clientY, klatka = 0;
    const przewijaj = () => {
      const brzeg = 70, gora = (($('header') && $('header').getBoundingClientRect().bottom) || 0) + brzeg;
      const v = y < gora ? -Math.ceil((gora - y) / 5) : y > window.innerHeight - brzeg ? Math.ceil((y - window.innerHeight + brzeg) / 5) : 0;
      if (v) { const przed_ = window.scrollY; window.scrollBy(0, v); if (window.scrollY !== przed_) uloz(); }
      klatka = requestAnimationFrame(przewijaj);
    };
    klatka = requestAnimationFrame(przewijaj);
    const przesun = (ev) => { if (ev.pointerId !== e.pointerId) return; y = ev.clientY; uloz(); };
    const uloz = () => {
      const ev = { clientY: y };
      const top = el.offsetTop;
      const prev = el.previousElementSibling, next = el.nextElementSibling;
      if (grupaStart) {
        const cel = [...kontener.querySelectorAll('.grupa[data-cel]')].find((g) => {
          const r = g.getBoundingClientRect(); return ev.clientY >= r.top && ev.clientY <= r.bottom;
        });
        if (cel) {
          const przed = [...cel.children].filter((k) => k !== el && k.classList.contains('task'))
            .find((k) => { const r = k.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
          if (przed) { if (el.nextElementSibling !== przed) cel.insertBefore(el, przed); }
          else if (el.parentNode !== cel || el.nextElementSibling) cel.appendChild(el);
        }
      } else if (prev && prev.dataset.id) {
        const r = prev.getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) el.parentNode.insertBefore(el, prev);
      }
      if (!grupaStart && next && next.dataset.id) {
        const r = next.getBoundingClientRect();
        if (ev.clientY > r.top + r.height / 2) el.parentNode.insertBefore(el, next.nextElementSibling);
      }
      startY += el.offsetTop - top; // element zmienił miejsce w układzie, palec zostaje na nim
      el.style.transform = `translateY(${ev.clientY - startY + (window.scrollY - startScroll)}px)`;
    };
    const koniec = async (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(klatka);
      document.removeEventListener('pointermove', przesun);
      document.removeEventListener('pointerup', koniec);
      document.removeEventListener('pointercancel', koniec);
      el.style.transform = '';
      el.classList.remove('dragging');
      kontener.classList.remove('przeciagam');
      ostatniePrzeciagniecie = Date.now();
      const prevEl = el.previousElementSibling, nextEl = el.nextElementSibling;
      const sasiad = (x) => (x && (!grupaStart || x.classList.contains('task')) ? x.dataset.id : null);
      const prevId = sasiad(prevEl), nextId = sasiad(nextEl);
      if (grupaStart && el.parentNode !== grupaStart && el.parentNode.dataset.cel !== grupaStart.dataset.cel) {
        przeniesDoGrupy(el.dataset.id, el.parentNode.dataset.cel, el.parentNode.dataset.nazwa, grupaStart.dataset.nazwa, prevId, nextId);
        return;
      }
      await zapisz(el.dataset.id, prevId, nextId);
    };
    // nasłuch na całym dokumencie: przestawienie karty w innej grupie zrywa przechwycenie wskaźnika na uchwycie
    document.addEventListener('pointermove', przesun);
    document.addEventListener('pointerup', koniec);
    document.addEventListener('pointercancel', koniec);
  });
}
async function uzyjSzablonu(szablon) {
  const d = new Date();
  const baza = szablon.nazwa.replace(/^szablon\s*[,:\-–]?\s*/i, '').trim() || szablon.nazwa;
  const nazwa = (prompt('Nazwa nowej listy:', `${baza[0].toUpperCase() + baza.slice(1)}, ${MIESIACE[d.getMonth()]} ${d.getFullYear()}`) || '').trim();
  if (!nazwa) return;
  try {
    const nowa = await store.zapiszListe({ id: uuid(), nazwa: nazwa.slice(0, 80), ikona: szablon.ikona, wspolna: szablon.wspolna, szablon: false, wlasciciel: S.me.id }, true);
    S.listy.push(nowa);
    const pozycje = S.zadania.filter((z) => z.lista_id === szablon.id && z.status !== 'zrobione').sort((x, y) => klucz(x) - klucz(y));
    const baza0 = Date.now();
    for (const [i, p] of pozycje.entries()) {
      const z = { id: uuid(), kolejnosc: baza0 + i * 1000, tytul: p.tytul, typ: p.typ, przypisany: aktywni().some((o) => o.id === p.przypisany) ? p.przypisany : S.me.id, priorytet: p.priorytet || 3, oferta: p.oferta || '', opis: p.opis || '', status: 'otwarte', utworzyl: S.me.id, lista_id: nowa.id, kalendarz: false, w_kalendarzu: false, zmieniono: new Date().toISOString() };
      S.zadania.push(await store.zapiszZadanie(z, true, [`Z szablonu: ${szablon.nazwa}`]));
    }
    toast(`Gotowe: ${pozycje.length} pozycji`);
    otworzListe(nowa.id);
  } catch (e) { toast('Nie udało się: ' + e.message); }
}

// ---------- WYKRES GANTTA ----------
const GANTT_DNI = 21;
// zadania jednego dnia (termin albo zakres Początek-termin obejmuje ten dzień)
function zadaniaDnia(d, osobaId) {
  return robocze().filter((z) => z.termin && (z.od || z.termin) <= d && z.termin >= d && (!osobaId || z.przypisany === osobaId))
    .sort((a, b) => (a.status === 'zrobione') - (b.status === 'zrobione') || poPriorytecie(a, b));
}
function htmlDniaGantta(osobaId) {
  const d = S.ganttDzien || dzis();
  const l = zadaniaDnia(d, osobaId);
  const zw = czyZwiniete('gantt:dzien', false); // jedno ustawienie dla każdego wybranego dnia, pamiętane w przeglądarce
  return `<div class="card dzien-gantt${zw ? ' zwinieta' : ''}">
    <div class="day-head"><button class="dzien-zwin" data-zwin="gantt:dzien" data-domyslnie="0" aria-expanded="${!zw}"><span class="strzalka">${zw ? '▸' : '▾'}</span> <b>${esc(naglowekDnia(d))} · ${l.length}</b></button>
      <span class="btn-inline"><button class="pill" data-dodaj-dzien="${d}">+ Dodaj</button><button class="pill" data-okno-dzien="${d}">⤢ Otwórz w nowym oknie</button></span></div>
    ${zw ? '' : l.map((z) => karta(z, { bezDaty: true })).join('') || '<div class="empty">Nic na ten dzień.</div>'}
  </div>`;
}

// ---------- WIDOK JEDNEGO DNIA (pełny ekran / nowe okno) ----------
function otworzDzien(d, wNowymOknie) {
  if (wNowymOknie) {
    const u = new URL(location.href);
    u.search = ''; u.hash = '';
    u.searchParams.set('dzien', d);
    if (S.ganttOsoba) u.searchParams.set('osoba', S.ganttOsoba);
    window.open(u.toString(), '_blank', 'width=720,height=900');
    return;
  }
  S.dzien = d;
  renderDzien();
  if (biezacy() !== 'dzien') wejdz('dzien');
}
function renderDzien() {
  const d = S.dzien || dzis();
  const osobaId = jestemAdminem() ? (S.dzienOsoba || '') : S.me.id;
  const l = zadaniaDnia(d, osobaId || null);
  const otw = l.filter((z) => z.status !== 'zrobione'), zr = l.filter((z) => z.status === 'zrobione');
  const w = l.length ? Math.round((zr.length / l.length) * 100) : null;
  const ludzie = osobaId ? [osobaId] : [...new Set(otw.map((z) => z.przypisany))];
  $('#dzien').innerHTML = `
    <div class="card">
      <div class="cal-head"><b>${esc(naglowekDnia(d))}</b>
        <div class="cal-nav"><button data-dzien-nav="-1" aria-label="Poprzedni dzień">‹</button><button data-dzien-nav="0">Dziś</button><button data-dzien-nav="1" aria-label="Następny dzień">›</button></div></div>
      ${jestemAdminem() ? `<div class="chips chips-scroll">${[['', 'Cały zespół']].concat(aktywni().map((p) => [p.id, p.imie])).map(([id, n]) => `<button class="chip${(S.dzienOsoba || '') === id ? ' on' : ''}" data-dzien-osoba="${esc(id)}">${esc(n)}</button>`).join('')}</div>` : ''}
      <p class="hint">${l.length ? `Zrobione ${zr.length} z ${l.length} (${w}%)` : 'Nic zaplanowanego.'}</p>
      <button class="pill" data-dodaj-dzien="${d}">+ Dodaj na ten dzień</button>
    </div>
    ${ludzie.map((id) => {
      const moje = otw.filter((z) => z.przypisany === id);
      if (!moje.length) return '';
      return (osobaId ? '' : `<div class="group-title">${avatar(id, true)} ${esc(osoba(id).imie)} · ${moje.length}</div>`) + moje.map((z) => karta(z, { bezDaty: true })).join('');
    }).join('')}
    ${zr.length ? `<div class="group-title">Zrobione · ${zr.length}</div>${zr.map((z) => karta(z, { bezDaty: true })).join('')}` : ''}`;
}
// zakres wykresu: dzień, 7 dni (tydzień pn-nd), miesiąc, kwartał, rok; strzałki przesuwają o cały zakres
const GANTT_ZAKRESY = [['dzien', 'Dziś'], ['tydzien', '7 dni'], ['miesiac', 'Miesiąc'], ['kwartal', 'Kwartał'], ['rok', 'Rok']];
const RZYMSKIE = ['I', 'II', 'III', 'IV'];
function okresGantta() {
  const zakres = S.ganttZakres || 'tydzien';
  const k = parseYmd(S.ganttKotwica || dzis());
  let od, doD, jednostka = 'dzien', etykieta;
  if (zakres === 'dzien') { od = doD = ymd(k); etykieta = naglowekDnia(od); }
  else if (zakres === 'tydzien') {
    od = plusDni(ymd(k), -((k.getDay() + 6) % 7)); doD = plusDni(od, 6);
    const a = parseYmd(od), b = parseYmd(doD);
    etykieta = `${a.getDate()} ${MIESIACE_D[a.getMonth()]} – ${b.getDate()} ${MIESIACE_D[b.getMonth()]} ${b.getFullYear()}`;
  } else if (zakres === 'miesiac') {
    od = ymd(new Date(k.getFullYear(), k.getMonth(), 1)); doD = ymd(new Date(k.getFullYear(), k.getMonth() + 1, 0));
    etykieta = `${MIESIACE[k.getMonth()][0].toUpperCase() + MIESIACE[k.getMonth()].slice(1)} ${k.getFullYear()}`;
  } else if (zakres === 'kwartal') {
    const q = Math.floor(k.getMonth() / 3);
    od = ymd(new Date(k.getFullYear(), q * 3, 1)); doD = ymd(new Date(k.getFullYear(), q * 3 + 3, 0));
    etykieta = `${RZYMSKIE[q]} kwartał ${k.getFullYear()} (${MIESIACE[q * 3].slice(0, 3)}–${MIESIACE[q * 3 + 2].slice(0, 3)})`;
  } else {
    od = `${k.getFullYear()}-01-01`; doD = `${k.getFullYear()}-12-31`; jednostka = 'tydzien'; etykieta = `Rok ${k.getFullYear()}`;
  }
  // kolumny: dni albo tygodnie (rok)
  const start = jednostka === 'dzien' ? od : plusDni(od, -((parseYmd(od).getDay() + 6) % 7));
  const dzienIdx = (d) => Math.round((parseYmd(d) - parseYmd(start)) / 86400000);
  const idx = (d) => (jednostka === 'dzien' ? dzienIdx(d) : Math.floor(dzienIdx(d) / 7));
  const kolumn = idx(doD) + 1;
  return { zakres, od, doD, jednostka, etykieta, start, idx, kolumn };
}
function przesunGantt(n) {
  const z = S.ganttZakres || 'tydzien';
  if (n === 0) { S.ganttKotwica = dzis(); return; }
  const k = parseYmd(S.ganttKotwica || dzis());
  if (z === 'dzien') S.ganttKotwica = plusDni(ymd(k), n);
  else if (z === 'tydzien') S.ganttKotwica = plusDni(ymd(k), 7 * n);
  else if (z === 'miesiac') S.ganttKotwica = ymd(new Date(k.getFullYear(), k.getMonth() + n, 1));
  else if (z === 'kwartal') S.ganttKotwica = ymd(new Date(k.getFullYear(), k.getMonth() + 3 * n, 1));
  else S.ganttKotwica = ymd(new Date(k.getFullYear() + n, 0, 1));
}
function htmlGantt() {
  const t = dzis();
  if (S.ganttOsoba == null || !jestemAdminem()) S.ganttOsoba = S.me.id;
  const osobaFiltr = S.ganttOsoba;
  const O = okresGantta();
  const zadaniaOsoby = robocze().filter((z) => z.termin && (!osobaFiltr || z.przypisany === osobaFiltr));
  const wOkresie = zadaniaOsoby.filter((z) => z.termin >= O.od && (z.od || z.termin) <= O.doD);
  const bezTerminu = robocze().filter((z) => !z.termin && z.status !== 'zrobione' && (!osobaFiltr || z.przypisany === osobaFiltr)).length;
  const pasek = (z) => {
    let start = z.od || z.termin; // jeden dzień, chyba że wpisano "Początek"
    if (start > z.termin) start = z.termin;
    if (z.termin < O.od || start > O.doD) return null;
    const s0 = start < O.od ? O.od : start, s1 = z.termin > O.doD ? O.doD : z.termin;
    return { z, a: O.idx(s0), b: O.idx(s1), uciete: start < O.od };
  };
  const ludzie = osobaFiltr ? [osoba(osobaFiltr)] : ROLE_GRUPY.map(([r]) => aktywni().filter((p) => p.rola === r)).flat();
  let r = 2;
  let wiersze = '';
  ludzie.forEach((p) => {
    const paski = wOkresie.filter((z) => z.przypisany === p.id).map(pasek).filter(Boolean)
      .sort((x, y) => x.a - y.a || (x.z.priorytet || 3) - (y.z.priorytet || 3));
    if (!osobaFiltr) { wiersze += `<div class="g-person" style="grid-row:${r}">${avatar(p.id, true)} ${esc(p.imie)} <small>${paski.length}</small></div>`; r++; }
    if (!paski.length) { wiersze += `<div class="g-name g-empty" style="grid-row:${r}">brak zadań w tym okresie</div>`; r++; }
    paski.forEach(({ z, a, b, uciete }) => {
      const stan = z.status === 'zrobione' ? 'done' : z.termin < t ? 'late' : z.status === 'w_toku' ? 'prog' : 'open';
      wiersze += `<button class="g-name" style="grid-row:${r}" data-open="${esc(z.id)}" title="${esc(z.tytul)}">${typ(z.typ).i} ${esc(z.tytul)}</button>`
        + `<button class="g-bar ${stan} p${z.priorytet || 3}${uciete ? ' cut' : ''}" style="grid-row:${r};grid-column:${a + 2} / ${b + 3}" data-open="${esc(z.id)}" title="${esc(z.tytul)}, termin ${esc(nazwaDnia(z.termin))}">${O.kolumn <= 31 && b - a >= 2 ? esc(z.tytul) : ''}</button>`;
      r++;
    });
  });
  // nagłówek kolumn
  let naglowek = '';
  for (let i = 0; i < O.kolumn; i++) {
    const d = O.jednostka === 'dzien' ? plusDni(O.start, i) : plusDni(O.start, i * 7);
    const x = parseYmd(d);
    let tekst;
    if (O.jednostka === 'tydzien') {
      // rok: kolumna = tydzień; nazwa miesiąca tam, gdzie zaczyna się miesiąc
      const koniec = plusDni(d, 6);
      const nowyMies = x.getDate() <= 7 || parseYmd(koniec).getMonth() !== x.getMonth();
      const m = parseYmd(koniec).getMonth() !== x.getMonth() ? parseYmd(koniec).getMonth() : x.getMonth();
      tekst = nowyMies && (i === 0 || parseYmd(plusDni(d, -1)).getMonth() !== m || x.getDate() === 1) ? `<small>${MIESIACE[m].slice(0, 3)}</small>` : '<small>&nbsp;</small>';
      tekst += '';
    } else if (O.kolumn > 31) {
      // kwartał: wąskie kolumny, podpis tylko w poniedziałki i 1. dnia miesiąca
      tekst = x.getDate() === 1 ? `<small>${MIESIACE[x.getMonth()].slice(0, 3)}</small>1` : x.getDay() === 1 ? `<small>&nbsp;</small>${x.getDate()}` : '<small>&nbsp;</small>';
    } else {
      tekst = `<small>${DNI[(x.getDay() + 6) % 7]}</small>${x.getDate()}`;
    }
    const wTyg = O.jednostka === 'tydzien' && t >= d && t <= plusDni(d, 6);
    const wybrany_ = S.ganttDzien && (O.jednostka === 'tydzien' ? S.ganttDzien >= d && S.ganttDzien <= plusDni(d, 6) : S.ganttDzien === d);
    naglowek += `<div class="g-day${d === t || wTyg ? ' today' : ''}${wybrany_ ? ' wybrany' : ''}${O.jednostka === 'dzien' && [0, 6].includes(x.getDay()) ? ' we' : ''}" style="grid-column:${i + 2}" data-gantt-dzien="${d}" role="button" title="${esc(naglowekDnia(d))}">${tekst}</div>`;
  }
  const kolDzis = t >= O.od && t <= O.doD ? O.idx(t) : -1;
  const kolWyb = S.ganttDzien && S.ganttDzien >= O.od && S.ganttDzien <= O.doD ? O.idx(S.ganttDzien) : -1;
  const linia = kolDzis >= 0 ? `<div class="g-today" style="grid-column:${kolDzis + 2};grid-row:1 / ${Math.max(r, 3)}"></div>` : '';
  const wybrany = kolWyb >= 0 && kolWyb !== kolDzis ? `<div class="g-wybrany" style="grid-column:${kolWyb + 2};grid-row:1 / ${Math.max(r, 3)}"></div>` : '';
  const chipy = !jestemAdminem() ? '' : `<button class="chip${S.ganttOsoba === '' ? ' on' : ''}" data-gantt-osoba="">Cały zespół</button>` +
    aktywni().map((p) => `<button class="chip${S.ganttOsoba === p.id ? ' on' : ''}" data-gantt-osoba="${esc(p.id)}">${avatar(p.id, true)} ${esc(p.id === S.me.id ? p.imie + ' (ja)' : p.imie)}</button>`).join('');
  const zr = wOkresie.filter((z) => z.status === 'zrobione').length;
  $('#stats').innerHTML = statsHtml([
    [wOkresie.length ? Math.round((zr / wOkresie.length) * 100) + '%' : '–', `zrobione (${zr}/${wOkresie.length})`],
    [wOkresie.filter((z) => z.status !== 'zrobione' && z.termin < t).length, 'po terminie', true],
    [wOkresie.filter((z) => z.status === 'w_toku').length, 'w toku'],
    [bezTerminu, 'bez terminu']
  ]);
  const szer = O.kolumn <= 1 ? 'var(--g-day-1)' : O.kolumn <= 7 ? 'var(--g-day-7)' : O.kolumn <= 31 ? 'var(--g-day)' : O.jednostka === 'tydzien' ? 'var(--g-week)' : 'var(--g-day-q)';
  const wybor = S.ganttZakres === 'miesiac' ? `<input type="month" class="g-pick" data-gantt-miesiac value="${O.od.slice(0, 7)}">`
    : S.ganttZakres === 'kwartal' ? `<select class="g-pick" data-gantt-kwartal>${[0, 1, 2, 3].map((q) => `<option value="${q}"${Math.floor(parseYmd(O.od).getMonth() / 3) === q ? ' selected' : ''}>${RZYMSKIE[q]} kwartał</option>`).join('')}</select>` : '';
  const rokWybor = ['kwartal', 'rok'].includes(S.ganttZakres) ? `<select class="g-pick" data-gantt-rok>${[-2, -1, 0, 1].map((n) => new Date().getFullYear() + n).map((y) => `<option${parseYmd(O.od).getFullYear() === y ? ' selected' : ''}>${y}</option>`).join('')}</select>` : '';
  return `
    <div class="chips chips-scroll">${chipy}</div>
    <div class="chips g-zakresy">${GANTT_ZAKRESY.map(([k, n]) => `<button class="chip${(S.ganttZakres || 'tydzien') === k ? ' on' : ''}" data-gantt-zakres="${k}">${n}</button>`).join('')}</div>
    <div class="cal-head">
      <b>${esc(O.etykieta)}</b>
      <div class="cal-nav">${wybor}${rokWybor}<button data-gantt-nav="-1" aria-label="Wstecz">‹</button><button data-gantt-nav="0">Dziś</button><button data-gantt-nav="1" aria-label="Dalej">›</button></div>
    </div>
    <div class="g-legend"><span class="lg open"></span>do zrobienia <span class="lg prog"></span>w toku <span class="lg late"></span>po terminie <span class="lg done"></span>zrobione</div>
    <div class="g-wrap"><div class="gantt${O.kolumn > 31 ? ' gesty' : ''}" style="grid-template-columns: var(--g-name) repeat(${O.kolumn}, ${szer})">
      <div class="g-corner">Zadanie</div>${naglowek}${linia}${wybrany}${wiersze || '<div class="g-name g-empty" style="grid-row:2">Brak zadań z terminem w tym okresie</div>'}
    </div></div>
    ${htmlDniaGantta(osobaFiltr)}
    <p class="hint">Kliknij dzień w nagłówku wykresu (w widoku roku: tydzień), żeby zobaczyć jego zadania. Każde zadanie to jeden dzień, jego termin; dłuższy pasek tylko przy wpisanym „Początku”.</p>`;
}

// ---------- PODSUMOWANIE DNIA (23:50) ----------
// plan dnia = zadania z terminem na ten dzień; wynik = ile z nich jest zrobionych
function podsumowanieDnia(d, osobaId) {
  const moje = (z) => !osobaId || z.przypisany === osobaId;
  const plan = robocze().filter((z) => z.termin === d && moje(z));
  const zrobionePlan = plan.filter((z) => z.status === 'zrobione');
  const niezrobione = plan.filter((z) => z.status !== 'zrobione').sort(poPriorytecie);
  const dodatkowe = robocze().filter((z) => z.status === 'zrobione' && tsDzien(z.zrobione_kiedy) === d && z.termin !== d && (!osobaId || z.zrobione_przez === osobaId || z.przypisany === osobaId));
  return { plan: plan.length, zrobionePlan: zrobionePlan.length, niezrobione, dodatkowe, procent: plan.length ? Math.round((zrobionePlan.length / plan.length) * 100) : 0 };
}
// dni bez zadań nie wchodzą do wyniku (liczymy sumę zadań, nie średnią dni);
// w okresach dłuższych niż dziś dzisiejsze nieodhaczone zadanie liczy się dopiero po końcu dnia
function wynikOkresu(od, doD, osobaId) {
  const t = dzis();
  const tylkoDzis = od === t && doD === t;
  const plan = robocze().filter((z) => z.termin && z.termin >= od && z.termin <= doD && (!osobaId || z.przypisany === osobaId)
    && (tylkoDzis || z.termin < t || z.status === 'zrobione'));
  const zr = plan.filter((z) => z.status === 'zrobione').length;
  return { plan: plan.length, zrobione: zr, procent: plan.length ? Math.round((zr / plan.length) * 100) : null };
}
// okresy w panelu: dziś, 7 dni, wybrany miesiąc, wybrany kwartał, wybrany rok (liczone do dziś, przyszłość nie zaniża wyniku)
function okresyWynikow() {
  const t = dzis(), teraz = new Date();
  const [my, mm] = (S.wynMiesiac || t.slice(0, 7)).split('-').map(Number);
  const rokQ = S.wynKwartalRok || teraz.getFullYear();
  const q = S.wynKwartal != null ? S.wynKwartal : Math.floor(teraz.getMonth() / 3);
  const rok = S.wynRok || teraz.getFullYear();
  const doDzis = (d) => (d > t ? t : d);
  return [
    ['Dziś', t, t],
    ['7 dni', plusDni(t, -6), t],
    [`${MIESIACE[mm - 1].slice(0, 3)} ${my}`, ymd(new Date(my, mm - 1, 1)), doDzis(ymd(new Date(my, mm, 0)))],
    [`${RZYMSKIE[q]} kw. ${rokQ}`, ymd(new Date(rokQ, q * 3, 1)), doDzis(ymd(new Date(rokQ, q * 3 + 3, 0)))],
    [`Rok ${rok}`, `${rok}-01-01`, doDzis(`${rok}-12-31`)]
  ];
}
function htmlWyniki() {
  const t = dzis();
  const okresy = okresyWynikow();
  const osoby = [null, S.me.id].concat(ROLE_GRUPY.map(([r]) => aktywni().filter((p) => p.rola === r && p.id !== S.me.id).map((p) => p.id)).flat());
  const kom = (w) => (w.plan ? `<b class="${w.procent >= 80 ? 'green' : w.procent < 50 ? 'red' : ''}">${w.procent}%</b><small>${w.zrobione}/${w.plan}</small>` : '<b class="muted">–</b><small>brak</small>');
  const pasek = (w) => `<span class="mini-bar"><i style="width:${w.procent || 0}%"></i></span>`;
  const rokTeraz = new Date().getFullYear();
  const lata = [rokTeraz - 2, rokTeraz - 1, rokTeraz];
  const qTeraz = S.wynKwartal != null ? S.wynKwartal : Math.floor(new Date().getMonth() / 3);
  const wybory = `<div class="wyniki-wybor">
      <label>Miesiąc <input type="month" data-wyn-miesiac value="${S.wynMiesiac || t.slice(0, 7)}" max="${t.slice(0, 7)}"></label>
      <label>Kwartał <select data-wyn-kwartal>${[0, 1, 2, 3].map((q) => `<option value="${q}"${qTeraz === q ? ' selected' : ''}>${RZYMSKIE[q]}</option>`).join('')}</select>
        <select data-wyn-kwartal-rok>${lata.map((y) => `<option${(S.wynKwartalRok || rokTeraz) === y ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
      <label>Rok <select data-wyn-rok>${lata.map((y) => `<option${(S.wynRok || rokTeraz) === y ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
    </div>`;
  return `<div class="card wyniki">
    ${wybory}
    <div class="wyniki-scroll">
    <div class="wynik-row head"><span></span>${okresy.map(([n]) => `<span>${esc(n)}</span>`).join('')}</div>
    ${osoby.map((id) => {
      const nazwa = id ? `${avatar(id, true)} ${esc(osoba(id).imie)}${id === S.me.id ? ' (ja)' : ''} <small>${esc(ROLE[osoba(id).rola] || '')}</small>` : '👥 <b>Cały zespół</b>';
      return `<button class="wynik-row${id ? '' : ' razem'}" data-podsum="${t}" data-podsum-osoba="${id || ''}">
        <span class="wynik-kto">${nazwa}</span>${okresy.map(([, od, doD]) => { const w = wynikOkresu(od, doD, id); return `<span class="wynik-pct">${kom(w)}${pasek(w)}</span>`; }).join('')}</button>`;
    }).join('')}
    </div>
    ${htmlEfektywnosc(osoby, okresy)}</div>`;
}
// efektywność: czy zrobione mieściło się w terminie i ile roboty szło poza planem (zrobione bez terminu)
function efektywnosc(od, doD, osobaId) {
  const zr = robocze().filter((z) => z.status === 'zrobione' && tsDzien(z.zrobione_kiedy) >= od && tsDzien(z.zrobione_kiedy) <= doD
    && (!osobaId || (z.zrobione_przez || z.przypisany) === osobaId));
  const zTerminem = zr.filter((z) => z.termin);
  const wTerminie = zTerminem.filter((z) => tsDzien(z.zrobione_kiedy) <= z.termin).length;
  return {
    zrobione: zr.length, poTerminie: zTerminem.length - wTerminie, bezPlanu: zr.length - zTerminem.length,
    wTerminie: zTerminem.length ? Math.round((100 * wTerminie) / zTerminem.length) : null,
    planowane: zr.length ? Math.round((100 * zTerminem.length) / zr.length) : null
  };
}
function htmlEfektywnosc(osoby, okresy) {
  const [, od7, do7] = okresy[1], [nM, odM, doM] = okresy[2];
  const pct = (v, dobry) => (v == null ? '<b class="muted">–</b>' : `<b class="${v >= dobry ? 'green' : v < dobry - 30 ? 'red' : ''}">${v}%</b>`);
  const wiersze = osoby.map((id) => {
    const t = efektywnosc(od7, do7, id), m = efektywnosc(odM, doM, id);
    const nazwa = id ? `${avatar(id, true)} ${esc(osoba(id).imie)}${id === S.me.id ? ' (ja)' : ''}` : '👥 <b>Cały zespół</b>';
    const pusto = (x) => !x.zrobione;
    if (pusto(t) && pusto(m)) return `<div class="wynik-row"><span class="wynik-kto">${nazwa}</span>${'<span class="wynik-pct"><b class="muted">–</b><small>brak</small></span>'.repeat(4)}</div>`;
    return `<div class="wynik-row${id ? '' : ' razem'}"><span class="wynik-kto">${nazwa}</span>
      <span class="wynik-pct">${pct(t.wTerminie, 90)}<small>${t.poTerminie ? `po terminie ${t.poTerminie}` : 'w terminie'}</small></span>
      <span class="wynik-pct">${pct(m.wTerminie, 90)}<small>${m.poTerminie ? `po terminie ${m.poTerminie}` : 'w terminie'}</small></span>
      <span class="wynik-pct">${pct(t.planowane, 70)}<small>bez planu ${t.bezPlanu} z ${t.zrobione}</small></span>
      <span class="wynik-pct">${pct(m.planowane, 70)}<small>bez planu ${m.bezPlanu} z ${m.zrobione}</small></span></div>`;
  }).join('');
  const ja = efektywnosc(od7, do7, S.me.id);
  const wniosek = !ja.zrobione ? ''
    : ja.wTerminie != null && ja.wTerminie < 80 ? `W 7 dni ${ja.poTerminie} z ${ja.zrobione - ja.bezPlanu} zaplanowanych zadań zrobiłeś po terminie. Plan jest za ciasny albo terminy są na wyrost.`
    : ja.planowane != null && ja.planowane < 60 ? `Tylko ${ja.planowane}% tego, co zrobiłeś w 7 dni, było w planie. Reszta wpada z boku i zjada czas na zaplanowane rzeczy.`
    : 'Terminy trzymasz i większość pracy jest zaplanowana. Teraz liczy się, czy w planie są pozyski i transakcje (podsumowanie tygodnia).';
  return `<div class="card-title" style="margin-top:14px">Efektywność</div>
    <div class="wyniki-scroll">
    <div class="wynik-row head"><span></span><span>W terminie · 7 dni</span><span>W terminie · ${esc(nM)}</span><span>Z planu · 7 dni</span><span>Z planu · ${esc(nM)}</span></div>
    ${wiersze}</div>
    ${wniosek ? `<p class="tyg-kom">💬 ${esc(wniosek)}</p>` : ''}`;
}
function pokazPodsumowanie(d, osobaId) {
  // konkretna osoba z panelu; bez wskazania: menedżer widzi zespół, reszta siebie
  const kto = osobaId || (jestemAdminem() ? null : S.me.id);
  const naglowekOsoby = kto ? `${esc(osoba(kto).imie)} · ` : (jestemAdminem() ? 'Cały zespół · ' : '');
  const w = podsumowanieDnia(d, kto);
  const kolor = w.procent >= 80 ? 'var(--success)' : w.procent >= 50 ? 'var(--accent)' : 'var(--danger)';
  const zespol = jestemAdminem() && !kto ? aktywni().map((p) => ({ p, w: podsumowanieDnia(d, p.id) })).filter((x) => x.w.plan || x.w.dodatkowe.length) : [];
  const mojeNiezrobione = w.niezrobione.filter((z) => z.przypisany === S.me.id);
  $('#podsum').innerHTML = `
    <div class="card center">
      <div class="card-title">${naglowekOsoby}${esc(naglowekDnia(d))}</div>
      <div class="ring" style="--p:${w.procent};--c:${kolor}"><span>${w.plan ? w.procent + '%' : '–'}</span></div>
      <p class="big-line">${w.plan ? `Zrobione <b>${w.zrobionePlan}</b> z <b>${w.plan}</b> zaplanowanych${kto ? '' : ' w zespole'}` : 'Na ten dzień nic nie było zaplanowane'}</p>
      <p class="hint">${w.niezrobione.length ? `Nie zrobiono: <b>${w.niezrobione.length}</b>` : w.plan ? 'Wszystko z planu zrobione 👏' : ''}${w.dodatkowe.length ? ` · spoza planu zrobione: <b>${w.dodatkowe.length}</b>` : ''}</p>
    </div>
    ${zespol.length ? `<div class="card"><div class="card-title">Zespół</div>${zespol.map(({ p, w: x }) => `<div class="team-row">${avatar(p.id)}<div class="team-name">${esc(p.imie)}<small>${x.zrobionePlan}/${x.plan} z planu${x.dodatkowe.length ? `, +${x.dodatkowe.length} spoza planu` : ''}</small></div><b class="${x.plan && x.procent < 50 ? 'red' : ''}">${x.plan ? x.procent + '%' : '–'}</b></div>`).join('')}</div>` : ''}
    ${w.niezrobione.length ? `<div class="group-title alert">Nie zrobiono · ${w.niezrobione.length}</div>${w.niezrobione.map((z) => karta(z)).join('')}` : ''}
    ${mojeNiezrobione.length && d <= dzis() ? `<button class="btn-primary wide" id="p-przenies">Przenieś moje niezrobione (${mojeNiezrobione.length}) na ${d < dzis() ? 'dziś' : 'jutro'}</button><div class="spacer"></div>` : ''}
    ${w.dodatkowe.length ? `<div class="group-title">Zrobione spoza planu · ${w.dodatkowe.length}</div>${w.dodatkowe.map((z) => karta(z, { zrobione: true })).join('')}` : ''}`;
  const pb = $('#p-przenies');
  if (pb) pb.onclick = async () => {
    const cel = d < dzis() ? dzis() : plusDni(d, 1);
    pb.disabled = true;
    for (const z of mojeNiezrobione) {
      try {
        await store.zapiszZadanie({ id: z.id, termin: cel, w_kalendarzu: false, zmieniono: new Date().toISOString() }, false, [`Termin: ${nazwaDnia(z.termin)} → ${nazwaDnia(cel)} (przeniesione z podsumowania)`]);
        z.termin = cel; z.w_kalendarzu = false;
      } catch (e) { toast('Nie przeniesiono: ' + e.message); break; }
    }
    toast(`Przeniesione na ${nazwaDnia(cel)}`);
    pokazPodsumowanie(d, kto || '');
    odswiez();
  };
  try { localStorage.setItem('rm-podsum-' + d, '1'); } catch (e) { /* brak */ }
  if (biezacy() !== 'podsumowanie') wejdz('podsumowanie'); else window.scrollTo(0, 0);
}
// o 23:50 (gdy aplikacja jest otwarta) oraz przy pierwszym otwarciu następnego dnia
function sprawdzPodsumowanie(przyStarcie) {
  if (!S.me || !zakladki().includes('moje')) return;
  const teraz = new Date();
  const widziane = (d) => { try { return !!localStorage.getItem('rm-podsum-' + d); } catch (e) { return true; } };
  const kto = jestemAdminem() ? null : S.me.id;
  if (teraz.getHours() === 23 && teraz.getMinutes() >= 50 && !widziane(dzis()) && biezacy() === 'main') { pokazPodsumowanie(dzis()); return; }
  const wczoraj = plusDni(dzis(), -1);
  if (przyStarcie && !widziane(wczoraj) && podsumowanieDnia(wczoraj, kto).plan > 0) pokazPodsumowanie(wczoraj);
}
setInterval(() => sprawdzPodsumowanie(false), 30000);

// ---------- KALENDARZ ----------
function htmlKalendarz(zakres) {
  if (!S.kalMiesiac) { const d = parseYmd(S.kalDzien); S.kalMiesiac = new Date(d.getFullYear(), d.getMonth(), 1); }
  const m = S.kalMiesiac;
  const start = new Date(m);
  start.setDate(1 - ((m.getDay() + 6) % 7)); // poniedziałek
  const poDniu = {};
  zakres.filter((z) => z.termin).forEach((z) => { (poDniu[z.termin] = poDniu[z.termin] || []).push(z); });
  const t = dzis();
  let komorki = DNI.map((d) => `<div class="cal-dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i === 35 && d.getMonth() !== m.getMonth()) break;
    const k = ymd(d);
    const l = (poDniu[k] || []).sort(poPriorytecie);
    const kl = ['cal-day', d.getMonth() !== m.getMonth() ? 'inny' : '', k === t ? 'dzis' : '', k === S.kalDzien ? 'wybrany' : '', i % 7 >= 5 ? 'weekend' : ''].join(' ');
    const kropki = l.slice(0, 6).map((z) => `<span class="dot${z.status === 'zrobione' ? ' done' : ''}" style="background:${esc(osoba(z.przypisany).kolor)}"></span>`).join('');
    // na komputerze zamiast kropek widać tytuły (jak w kalendarzu Google)
    const tytuly = l.slice(0, 3).map((z) => `<span class="cal-item${z.status === 'zrobione' ? ' done' : ''} p${z.priorytet || 3}" style="border-left-color:${esc(osoba(z.przypisany).kolor)}">${z.godzina ? esc(hhmm(z.godzina)) + ' ' : ''}${esc(z.tytul)}</span>`).join('');
    komorki += `<button class="${kl}" data-dzien="${k}"><span class="num">${d.getDate()}</span><span class="dots">${kropki}</span>${l.length > 6 ? `<span class="more mobile">+${l.length - 6}</span>` : ''}<span class="cal-items">${tytuly}${l.length > 3 ? `<span class="more">+${l.length - 3} więcej</span>` : ''}</span></button>`;
  }
  const naDzien = (poDniu[S.kalDzien] || []).sort(sortuj);
  const d = parseYmd(S.kalDzien);
  return `
    <div class="cal-layout"><div class="cal-left">
    <div class="cal-head">
      <b>${MIESIACE[m.getMonth()][0].toUpperCase() + MIESIACE[m.getMonth()].slice(1)} ${m.getFullYear()}</b>
      <div class="cal-nav">
        <button data-kal="-1" aria-label="Poprzedni miesiąc">‹</button>
        <button data-kal="0">Dziś</button>
        <button data-kal="1" aria-label="Następny miesiąc">›</button>
      </div>
    </div>
    <div class="cal-grid">${komorki}</div>
    </div><div class="cal-right">
    <div class="day-head">
      <b>${DNI_PELNE[d.getDay()]}, ${d.getDate()} ${MIESIACE_D[d.getMonth()]}</b>
      <button class="pill" data-dodaj-dzien="${S.kalDzien}">+ Dodaj na ten dzień</button>
    </div>
    ${naDzien.map((z) => karta(z, { bezDaty: true })).join('') || '<div class="empty">Nic zaplanowanego.</div>'}
    </div></div>`;
}

// ---------- ODHACZANIE ----------
async function zmienZadanie(id, zmiana, wpis, poZapisie) {
  const z = S.zadania.find((x) => x.id === id);
  if (!z) return;
  const kopia = Object.assign({}, z);
  Object.assign(z, zmiana, { zmieniono: new Date().toISOString() }); // od razu na ekranie
  odrysuj();
  try {
    await store.zapiszZadanie(Object.assign({ id }, zmiana, { zmieniono: z.zmieniono }), false, wpis ? [wpis] : []);
    if (poZapisie) poZapisie(kopia);
  } catch (e) {
    Object.assign(z, kopia); odrysuj();
    toast('Nie zapisano: ' + e.message);
  }
  odswiez();
}
// ---------- CYKLICZNE ----------
// jeden wiersz na serię: najbliższe otwarte wystąpienie (po odhaczeniu aplikacja sama tworzy następne)
function htmlCykliczne() {
  const t = dzis();
  const kogo = (z) => (jestemAdminem() ? !S.filtrOsoba || z.przypisany === S.filtrOsoba : z.przypisany === S.me.id);
  const serie = {};
  S.zadania.filter((z) => z.powtarzanie && z.status !== 'zrobione' && z.termin && kogo(z) && pasuje(z)).forEach((z) => {
    const k = z.seria || z.id;
    if (!serie[k] || z.termin < serie[k].termin) serie[k] = z;
  });
  const lista_ = Object.values(serie).sort((a, b) => a.termin.localeCompare(b.termin));
  const dzienTyg = (d) => ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'][parseYmd(d).getDay()];
  const rytm = (z) => (['tydzien', '2tyg'].includes(z.powtarzanie) ? `${nazwaPowt(z.powtarzanie)}, ${dzienTyg(z.termin)}`
    : ['miesiac', 'kwartal', 'rok'].includes(z.powtarzanie) ? `${nazwaPowt(z.powtarzanie)}, ${parseYmd(z.termin).getDate()}. dnia` : nazwaPowt(z.powtarzanie));
  const wiersz = (z) => `<div class="task" data-id="${esc(z.id)}"><div class="task-body" data-open="${esc(z.id)}"><div class="task-title">🔁 ${esc(z.tytul)}</div>
    <div class="task-meta"><span>${esc(rytm(z))}</span>${z.termin < t ? '<span class="tag p1">zaległe</span>' : z.termin === t ? '<span class="tag gcal-ok">dziś w Moje</span>' : `<span>następne: ${esc(nazwaDnia(z.termin))}</span>`}</div></div>${avatar(z.przypisany)}</div>`;
  // podział na dni: codzienne na górze, potem poniedziałek–niedziela, na końcu miesięczne i rzadsze
  const DNI = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
  const grupa = (z) => (['dzien', 'dni_robocze'].includes(z.powtarzanie) ? 'Każdego dnia'
    : ['tydzien', '2tyg'].includes(z.powtarzanie) ? dzienTyg(z.termin) : 'Co miesiąc i rzadziej');
  const kolejnosc = ['Każdego dnia'].concat(DNI, ['Co miesiąc i rzadziej']);
  const grupy = kolejnosc.map((g) => [g, lista_.filter((z) => grupa(z) === g)]).filter(([, l]) => l.length);
  const tytul = (g) => (DNI.includes(g) ? g[0].toUpperCase() + g.slice(1) : g);
  // każdy dzień w osobnym panelu z kolorem, dzisiejszy dzień tygodnia wyróżniony
  const KOLOR = { 'Każdego dnia': '#094d47', 'poniedziałek': '#2563eb', 'wtorek': '#7c3aed', 'środa': '#c2410c', 'czwartek': '#0891b2', 'piątek': '#be185d', 'sobota': '#65a30d', 'niedziela': '#b45309', 'Co miesiąc i rzadziej': '#57534e' };
  const dzisTyg = dzienTyg(t);
  return `${grupy.map(([g, l]) => `<section class="cyk-dzien${g === dzisTyg ? ' cyk-dzis' : ''}" style="--akc:${KOLOR[g] || '#094d47'}">
      <div class="cyk-naglowek"><span class="cyk-nazwa">${esc(tytul(g))}</span>${g === dzisTyg ? '<span class="cyk-dzis-tag">dziś</span>' : ''}<span class="cyk-ile">${l.length}</span></div>
      ${l.map(wiersz).join('')}</section>`).join('')
    || '<div class="empty">Brak zadań cyklicznych. Dodaj pierwsze przyciskiem +.</div>'}
    <p class="hint">Zadanie cykliczne pokazuje się w Moje dopiero w swoim dniu, wcześniej czeka tutaj. Po odhaczeniu samo ustawia następny termin. Dzień tygodnia bierze się z pierwszej daty, np. poniedziałek = co poniedziałek. Żeby zakończyć cykl, otwórz zadanie i ustaw „Nie powtarzaj” albo je usuń.</p>`;
}
function nastepnyTermin(d, t) {
  if (t === 'dzien') return plusDni(d, 1);
  if (t === 'dni_robocze') { let n = plusDni(d, 1); while ([0, 6].includes(parseYmd(n).getDay())) n = plusDni(n, 1); return n; }
  if (t === 'tydzien') return plusDni(d, 7);
  if (t === '2tyg') return plusDni(d, 14);
  const mies = { miesiac: 1, kwartal: 3, rok: 12 }[t];
  if (!mies) return null;
  const x = parseYmd(d);
  const cel = new Date(x.getFullYear(), x.getMonth() + mies, 1);
  const ostatni = new Date(cel.getFullYear(), cel.getMonth() + 1, 0).getDate();
  return ymd(new Date(cel.getFullYear(), cel.getMonth(), Math.min(x.getDate(), ostatni)));
}
let ostatniaPowtorka = null; // { zrodlo, nowa } do cofnięcia razem z odhaczeniem
async function utworzPowtorke(z) {
  if (!z.powtarzanie || !z.termin) return;
  const nt = nastepnyTermin(z.termin, z.powtarzanie);
  if (!nt) return;
  const seria = z.seria || z.id;
  if (S.zadania.some((x) => x.id !== z.id && (x.seria === seria || x.id === seria) && x.termin === nt)) return;
  const nowe = {
    id: uuid(), tytul: z.tytul, opis: z.opis || '', typ: z.typ, przypisany: z.przypisany, termin: nt, godzina: z.godzina || null,
    priorytet: z.priorytet || 3, oferta: z.oferta || '', status: 'otwarte', utworzyl: S.me.id, lista_id: z.lista_id || null,
    kalendarz: !!z.kalendarz, w_kalendarzu: false, powtarzanie: z.powtarzanie, seria, zmieniono: new Date().toISOString()
  };
  if (z.kolejnosc != null) nowe.kolejnosc = z.kolejnosc;
  try {
    const w = await store.zapiszZadanie(nowe, true, [`Powtórka (${nazwaPowt(z.powtarzanie).toLowerCase()}) po zrobieniu z ${nazwaDnia(z.termin)}`]);
    if (!S.zadania.some((x) => x.id === w.id)) S.zadania.push(w);
    ostatniaPowtorka = { zrodlo: z.id, nowa: w.id };
    toast(`🔁 Następne: ${nazwaDnia(nt)}`, 'Cofnij', () => ustawStatus(z.id, 'otwarte'));
  } catch (e) { toast('Nie utworzono powtórki: ' + e.message); }
}
function ustawStatus(id, status) {
  const z = S.zadania.find((x) => x.id === id);
  if (!z || z.status === status) return;
  const stary = z.status;
  // cofnięcie odhaczenia usuwa świeżo utworzoną powtórkę
  if (stary === 'zrobione' && ostatniaPowtorka && ostatniaPowtorka.zrodlo === id) {
    const n = ostatniaPowtorka.nowa; ostatniaPowtorka = null;
    store.usunZadanie(n).then(() => { S.zadania = S.zadania.filter((x) => x.id !== n); odrysuj(); }).catch(() => {});
  }
  const zmiana = { status };
  if (status === 'zrobione') { zmiana.zrobione_przez = S.me.id; zmiana.zrobione_kiedy = new Date().toISOString(); }
  else { zmiana.zrobione_przez = null; zmiana.zrobione_kiedy = null; }
  zmienZadanie(id, zmiana, `Status: ${STATUSY[stary]} → ${STATUSY[status]}`,
    () => {
      if (status !== 'zrobione') return;
      if (z.powtarzanie && z.termin) utworzPowtorke(z);
      else toast('Zrobione ✓', 'Cofnij', () => ustawStatus(id, stary));
    });
}
function dodajDoGoogle(id) {
  const z = S.zadania.find((x) => x.id === id);
  const url = z && linkGoogle(z);
  if (!url) { toast('Zadanie nie ma terminu'); return; }
  window.open(url, '_blank', 'noopener');
  if (z.przypisany === S.me.id && !z.w_kalendarzu) zmienZadanie(id, { w_kalendarzu: true }, 'Dodano do Kalendarza Google');
}
function odrysuj() {
  const e = biezacy();
  if (e === 'main') renderMain(); else if (e === 'detail') renderSzczegoly(); else if (e === 'lista') renderLista(); else if (e === 'dzien') renderDzien();
}

// ---------- SZCZEGÓŁY ZADANIA ----------
function otworz(id) {
  S.otwarte = id;
  renderSzczegoly();
  if (biezacy() !== 'detail') wejdz('detail');
}
let wpisyZadania = { id: null, lista: [] };
function renderSzczegoly() {
  const z = S.zadania.find((x) => x.id === S.otwarte);
  const el = $('#detail');
  if (!z) { el.innerHTML = '<div class="empty">To zadanie zostało usunięte.</div>'; return; }
  const moznaUsunac = z.utworzyl === S.me.id || jestemAdminem();
  const p = prio(z.priorytet);
  const info = [
    ['Rodzaj', `${typ(z.typ).i} ${typ(z.typ).n}`],
    ['Priorytet', `${p.i} ${p.n}`],
    ['Dla kogo', `${avatar(z.przypisany, true)} ${esc(osoba(z.przypisany).imie)}`],
    ['Termin', esc(z.termin ? nazwaDnia(z.termin) + (z.godzina ? ', ' + hhmm(z.godzina) : '') : 'bez terminu')],
    z.oferta ? ['Oferta', escLink(z.oferta)] : null,
    z.powtarzanie ? ['Powtarzanie', `🔁 ${esc(nazwaPowt(z.powtarzanie))}`] : null,
    z.kalendarz ? ['Kalendarz', z.w_kalendarzu ? '📅 dodane do Kalendarza Google' : '📅 do dodania przez: ' + esc(osoba(z.przypisany).imie)] : null,
    ['Zlecił(a)', `${esc(osoba(z.utworzyl).imie)}, ${esc(kiedyTs(z.utworzono))}`],
    z.status === 'zrobione' ? ['Zrobione', `${esc(osoba(z.zrobione_przez).imie)}, ${esc(kiedyTs(z.zrobione_kiedy))}`] : null
  ].filter(Boolean);
  el.innerHTML = `
    <div class="card">
      <div class="tytul-row"><h1 class="detail-title" id="d-tytul" title="Kliknij, żeby zmienić nazwę">${escLink(z.tytul)}</h1>
        <button class="tytul-edit" id="d-tytul-edit" aria-label="Zmień nazwę" title="Zmień nazwę">✏️</button></div>
      <div class="status-row">
        ${Object.entries(STATUSY).map(([k, n]) => `<button data-s="${k}" class="${z.status === k ? 'on' : ''}">${n}</button>`).join('')}
      </div>
    </div>
    <div class="card"><div class="card-title">Na który dzień</div>
      <div class="quick-dates">${[['Dziś', dzis()], ['Jutro', plusDni(dzis(), 1)], ['Pojutrze', plusDni(dzis(), 2)], ['Poniedziałek', plusDni(dzis(), ((8 - new Date().getDay()) % 7) || 7)]]
        .map(([n, d]) => `<button class="pill${z.termin === d ? ' on' : ''}" data-na-dzien="${d}" data-zadanie="${esc(z.id)}">${n}</button>`).join('')}
        <button class="pill" data-planuj="${esc(z.id)}">📅 Wybierz datę</button>
        ${z.termin ? `<button class="pill" data-na-dzien="" data-zadanie="${esc(z.id)}">Bez terminu</button>` : ''}</div>
    </div>
    ${z.status !== 'zrobione' && mogePrzekazac(z) ? `<div class="card"><div class="card-title">Dla kogo · kliknij, żeby przekazać</div>
      <div class="quick-dates">${osobyDoZadan().map((o) => `<button class="pill${z.przypisany === o.id ? ' on' : ''}" data-przekaz="${esc(z.id)}" data-do="${esc(o.id)}">${avatar(o.id, true)} ${esc(imieJa(o))}</button>`).join('')}</div></div>` : ''}
    ${z.termin ? `<button class="btn-gcal wide" data-gcal="${esc(z.id)}">📅 ${z.w_kalendarzu && z.przypisany === S.me.id ? 'Otwórz ponownie w Kalendarzu Google' : 'Dodaj do mojego Kalendarza Google'}</button>` : ''}
    <div class="card"><dl class="info">${info.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div>
    ${htmlZalaczniki(z)}
    ${z.opis ? `<div class="card"><div class="card-title">Opis</div><div class="opis">${escLink(z.opis)}</div></div>` : ''}
    <div class="card">
      <div class="card-title">Historia i komentarze</div>
      <ul class="hist" id="hist"><li class="hint">Wczytuję…</li></ul>
      <textarea class="komentarz" id="kom-tresc" rows="2" maxlength="2000" placeholder="Napisz, co zrobione albo gdzie utknęło"></textarea>
      <button class="btn-primary wide" id="kom-dodaj">Dodaj komentarz</button>
    </div>
    <div class="btn-row">
      <button class="btn-ghost" id="d-edytuj">Edytuj</button>
      ${moznaUsunac ? '<button class="btn-danger" id="d-usun">Usuń</button>' : ''}
    </div>`;
  el.querySelectorAll('.status-row button').forEach((b) => { b.onclick = () => ustawStatus(z.id, b.dataset.s); });
  el.querySelectorAll('[data-zal-dodaj]').forEach((inp) => {
    inp.onchange = () => { const pliki = [...inp.files]; inp.value = ''; if (pliki.length) dodajZalaczniki(z.id, pliki, inp.dataset.zalDodaj === 'skan'); };
  });
  zaladujMiniatury(el);
  $('#d-edytuj').onclick = () => otworzFormularz(z);
  // zmiana nazwy w miejscu: klik w tytuł albo ołówek, Enter zapisuje, Esc anuluje
  const edytujTytul = () => {
    const wiersz = el.querySelector('.tytul-row');
    if (!wiersz || wiersz.querySelector('input')) return;
    wiersz.innerHTML = `<input class="tytul-input" id="d-tytul-inp" maxlength="200" value="${esc(z.tytul)}"><button class="btn-primary" id="d-tytul-ok">Zapisz</button>`;
    const inp = $('#d-tytul-inp');
    inp.focus(); inp.select();
    let gotowe = false;
    const zapiszTytul = (zapisac) => {
      if (gotowe) return; gotowe = true;
      const nowy = inp.value.trim();
      if (zapisac && nowy && nowy !== z.tytul) zmienZadanie(z.id, { tytul: nowy }, `Nazwa: ${z.tytul} → ${nowy}`, () => toast('Nazwa zmieniona'));
      else renderSzczegoly();
    };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); zapiszTytul(true); } else if (ev.key === 'Escape') zapiszTytul(false); };
    $('#d-tytul-ok').onpointerdown = (ev) => ev.preventDefault(); // żeby blur nie uprzedził kliknięcia
    $('#d-tytul-ok').onclick = () => zapiszTytul(true);
    inp.onblur = () => zapiszTytul(true);
  };
  $('#d-tytul').onclick = (e) => { if (!e.target.closest('a[href]')) edytujTytul(); };
  $('#d-tytul-edit').onclick = edytujTytul;
  if (moznaUsunac) $('#d-usun').onclick = async () => {
    if (!confirm('Usunąć to zadanie razem z historią?')) return;
    try { await store.usunZadanie(z.id); S.zadania = S.zadania.filter((x) => x.id !== z.id); toast('Usunięte'); cofnij(); }
    catch (e) { toast(e.message); }
  };
  $('#kom-dodaj').onclick = async () => {
    const t = $('#kom-tresc').value.trim();
    if (!t) return;
    $('#kom-dodaj').disabled = true;
    try { await store.dodajKomentarz(z.id, t); $('#kom-tresc').value = ''; await rysujWpisy(z.id); }
    catch (e) { toast('Nie zapisano: ' + e.message); }
    $('#kom-dodaj').disabled = false;
  };
  rysujWpisy(z.id);
}
async function rysujWpisy(id) {
  // najpierw to, co już mamy (bez migania), potem świeże z bazy
  if (wpisyZadania.id === id && $('#hist')) $('#hist').innerHTML = htmlWpisy(wpisyZadania.lista);
  try {
    wpisyZadania = { id, lista: await store.wpisy(id) };
    if (S.otwarte === id && $('#hist')) $('#hist').innerHTML = htmlWpisy(wpisyZadania.lista);
  } catch (e) {
    if ($('#hist')) $('#hist').innerHTML = '<li class="hint">Historia niedostępna bez sieci.</li>';
  }
}
function htmlWpisy(l) {
  if (!l.length) return '<li class="hint">Brak wpisów.</li>';
  return l.map((w) => `<li class="${esc(w.rodzaj)}">${avatar(w.autor, true)}<div><div class="kto">${esc(osoba(w.autor).imie)} · ${esc(kiedyTs(w.kiedy))}</div><div class="tresc">${escLink(w.tresc)}</div></div></li>`).join('');
}

// ---------- ZAŁĄCZNIKI (zdjęcia, skany, PDF) ----------
const linkiPlikow = new Map(); // ścieżka -> { url, do }
async function linkPliku(sciezka, nazwa) {
  const c = linkiPlikow.get(sciezka);
  if (c && c.do > Date.now()) return c.url;
  const url = await store.linkPliku(sciezka, nazwa);
  linkiPlikow.set(sciezka, { url, do: Date.now() + 50 * 60000 });
  return url;
}
// Word od v49 (13.12.2026); bucket zalaczniki musi mieć te typy w allowed_mime_types (setup-dodatki.sql)
const AKCEPT_PLIKI = 'image/*,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
function typPliku(plik) {
  const n = (plik.name || '').toLowerCase();
  if (n.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (n.endsWith('.doc')) return 'application/msword';
  if (n.endsWith('.pdf')) return 'application/pdf';
  return plik.type || 'application/pdf';
}
const ikonaPliku = (typ) => (/word/.test(typ || '') ? '📝' : '📄');
function htmlZalaczniki(z) {
  const l = z.zalaczniki || [];
  return `<div class="card"><div class="card-title">Załączniki · ${l.length}</div>
    ${l.length ? `<div class="zal-grid">${l.map((a, i) => `<div class="zal" data-zal-otworz="${esc(a.sciezka)}"${/word/.test(a.typ || '') ? ` data-zal-nazwa="${esc(a.nazwa)}"` : ''} title="${esc(a.nazwa)}">
        ${(a.typ || '').startsWith('image/') ? `<img data-zal-img="${esc(a.sciezka)}" alt="${esc(a.nazwa)}">` : `<span class="zal-pdf">${ikonaPliku(a.typ)}</span>`}
        <small>${a.skan ? 'skan · ' : ''}${esc(a.nazwa)}</small>
        ${a.kto === S.me.id || jestemAdminem() ? `<button class="zal-x" data-zal-usun="${i}" aria-label="Usuń załącznik">✕</button>` : ''}
      </div>`).join('')}</div>` : '<p class="hint">Zrób zdjęcie, wybierz kilka z galerii, zeskanuj dokument albo dołącz PDF lub plik Word.</p>'}
    <div class="zal-przyciski">
      <label class="btn-ghost">📷 Aparat<input type="file" accept="image/*" capture="environment" data-zal-dodaj="foto" hidden></label>
      <label class="btn-ghost">🖼️ Z galerii<input type="file" accept="image/*" multiple data-zal-dodaj="galeria" hidden></label>
      <label class="btn-ghost">📄 Skan dokumentu<input type="file" accept="image/*" capture="environment" data-zal-dodaj="skan" hidden></label>
      <label class="btn-ghost">📎 Plik (PDF, Word)<input type="file" accept="${AKCEPT_PLIKI}" multiple data-zal-dodaj="plik" hidden></label>
    </div></div>`;
}
async function zaladujMiniatury(el) {
  for (const img of el.querySelectorAll('[data-zal-img]')) {
    try { img.src = await linkPliku(img.dataset.zalImg); } catch (e) { img.alt = 'brak podglądu'; }
  }
}
// zdjęcie: zmniejszenie do 1800 px (oszczędza miejsce); skan: czarno-białe i kontrastowe, jak z kserokopiarki
async function przygotujPlik(plik, skan) {
  if (!(plik.type || '').startsWith('image/')) return { blob: plik, typ: typPliku(plik), nazwa: plik.name || 'plik.pdf' };
  try {
    const img = await new Promise((ok, nie) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nie; i.src = URL.createObjectURL(plik); });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, c.width, c.height);
    if (skan) {
      const im = x.getImageData(0, 0, c.width, c.height), p = im.data;
      for (let i = 0; i < p.length; i += 4) {
        let g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        g = (g - 128) * 1.7 + 160;
        p[i] = p[i + 1] = p[i + 2] = g < 0 ? 0 : g > 255 ? 255 : g;
      }
      x.putImageData(im, 0, 0);
    }
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', skan ? 0.85 : 0.82));
    const nazwa = (skan ? 'skan-' : '') + (plik.name || 'zdjecie').replace(/\.[^.]+$/, '') + '.jpg';
    return { blob, typ: 'image/jpeg', nazwa };
  } catch (e) {
    return { blob: plik, typ: plik.type, nazwa: plik.name || 'zdjecie' }; // np. HEIC na komputerze: wysyłamy oryginał
  }
}
async function dodajZalaczniki(zid, pliki, skan) {
  const z = S.zadania.find((x) => x.id === zid);
  if (!z) return;
  let ok = 0, nr = 0;
  for (const f of pliki) {
    nr++;
    toast(pliki.length > 1 ? `Wysyłam ${nr} z ${pliki.length}…` : `Wysyłam ${f.name || 'zdjęcie'}…`);
    try {
      const p = await przygotujPlik(f, skan);
      if (p.blob.size > 10 * 1024 * 1024) { toast(`${p.nazwa}: ponad 10 MB, za duży`); continue; }
      const bezpieczna = p.nazwa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-60);
      const sciezka = `${zid}/${uuid()}-${bezpieczna}`;
      await store.wyslijPlik(sciezka, p.blob, p.typ);
      const meta = { sciezka, nazwa: p.nazwa, typ: p.typ, rozmiar: p.blob.size, kto: S.me.id, kiedy: new Date().toISOString(), skan: !!skan };
      const lista_ = (z.zalaczniki || []).concat([meta]);
      await store.zapiszZadanie({ id: zid, zalaczniki: lista_, zmieniono: new Date().toISOString() }, false, [`Dodano załącznik: ${p.nazwa}`]);
      z.zalaczniki = lista_;
      ok++;
    } catch (e) { toast('Nie wysłano: ' + e.message); }
  }
  if (ok) toast(ok === 1 ? 'Załącznik dodany' : `Dodane załączniki: ${ok}`);
  if (biezacy() === 'detail') renderSzczegoly();
}
async function usunZalacznik(zid, i) {
  const z = S.zadania.find((x) => x.id === zid);
  const a = z && (z.zalaczniki || [])[i];
  if (!a || !confirm(`Usunąć załącznik „${a.nazwa}”?`)) return;
  try {
    await store.usunPlik(a.sciezka).catch(() => {});
    const lista_ = z.zalaczniki.filter((_, j) => j !== i);
    await store.zapiszZadanie({ id: zid, zalaczniki: lista_, zmieniono: new Date().toISOString() }, false, [`Usunięto załącznik: ${a.nazwa}`]);
    z.zalaczniki = lista_;
    renderSzczegoly();
  } catch (e) { toast('Nie usunięto: ' + e.message); }
}

// ---------- POWIADOMIENIA NA TELEFON ----------
function b64uNaBajty(t) {
  const b = atob((t + '='.repeat((4 - (t.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
const jestIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const zainstalowana = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function opisUrzadzenia() {
  const u = navigator.userAgent;
  const sys = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'urządzenie';
  const prz = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : '';
  return `${sys}${prz ? ', ' + prz : ''}`;
}
async function mojaSubskrypcja() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}
async function wlaczPowiadomienia() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error(jestIphone() && !zainstalowana()
      ? 'Na iPhonie powiadomienia działają tylko w zainstalowanej aplikacji: Safari → Udostępnij → „Do ekranu początkowego”, potem otwórz Zadania RM z ikony i włącz tutaj.'
      : 'Ta przeglądarka nie obsługuje powiadomień. Użyj Chrome, Edge albo Safari.');
  }
  if (!cfg.vapidPublic) throw new Error('Serwer powiadomień nie jest jeszcze skonfigurowany.');
  const zgoda = await Notification.requestPermission();
  if (zgoda !== 'granted') throw new Error('Brak zgody. Włącz powiadomienia dla tej aplikacji w ustawieniach telefonu albo przeglądarki.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uNaBajty(cfg.vapidPublic) });
  const j = sub.toJSON();
  await store.zapiszSubskrypcje({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, uzytkownik: S.me.id, urzadzenie: opisUrzadzenia() });
}
async function wylaczPowiadomienia() {
  const sub = await mojaSubskrypcja();
  if (sub) { await store.usunSubskrypcje(sub.endpoint); await sub.unsubscribe().catch(() => {}); }
}
async function rysujPowiadomienia() {
  const info = $('#s-push-info');
  if (!info) return;
  const sub = await mojaSubskrypcja().catch(() => null);
  const zgoda = 'Notification' in window ? Notification.permission : 'brak';
  const inne = await store.mojeSubskrypcje().catch(() => []);
  const tu = sub && zgoda === 'granted';
  info.innerHTML = (tu ? '✅ <b>Włączone na tym urządzeniu.</b>' : zgoda === 'denied' ? '⛔ Zablokowane w ustawieniach telefonu albo przeglądarki. Odblokuj je tam i wróć tutaj.' : 'Wyłączone na tym urządzeniu.')
    + (inne.length ? `<br>Twoje urządzenia z powiadomieniami: ${inne.map((x) => esc(x.urzadzenie || 'urządzenie')).join(', ')}` : '')
    + '<br><small>Dostaniesz: nowe zadanie od kogoś, odhaczenie zleconego przez Ciebie, przypomnienie godzinę przed zadaniem z godziną, plan dnia o 7:30 i podsumowanie o 23:50.</small>'
    + (jestIphone() && !zainstalowana() ? '<br><small>iPhone: najpierw dodaj aplikację do ekranu początkowego i otwórz ją z ikony.</small>' : '');
  $('#s-push-wlacz').style.display = tu ? 'none' : '';
  $('#s-push-test').style.display = tu ? '' : 'none';
  $('#s-push-wylacz').style.display = tu ? '' : 'none';
}

// ---------- FORMULARZ ZADANIA ----------
function otworzFormularz(z, preset = {}) {
  S.edycja = z || null;
  const f = z ? {
    tytul: z.tytul, typ: z.typ, przypisany: z.przypisany, termin: z.termin || '', godzina: hhmm(z.godzina),
    priorytet: z.priorytet || 3, oferta: z.oferta || '', opis: z.opis || '', kalendarz: !!z.kalendarz, lista_id: z.lista_id || null, od: z.od || '', powtarzanie: z.powtarzanie || ''
  } : Object.assign({ tytul: '', typ: 'zadanie', przypisany: S.me.id, termin: '', godzina: '', priorytet: 3, oferta: '', opis: '', kalendarz: false, lista_id: null, od: '', powtarzanie: '' }, preset);
  S.form = f;
  $('#form-title').textContent = z ? 'Edycja zadania' : 'Nowe zadanie';
  $('#f-tytul').value = f.tytul;
  $('#f-termin').value = f.termin;
  $('#f-godzina').value = f.godzina;
  $('#f-od').value = f.od;
  $('#f-powtarzanie').innerHTML = POWTARZANIE.map(([k, n]) => `<option value="${k}"${f.powtarzanie === k ? ' selected' : ''}>${n}</option>`).join('');
  $('#f-kalendarz').checked = f.kalendarz;
  $('#f-oferta').value = f.oferta;
  $('#f-opis').value = f.opis;
  S.formPliki = [];
  rysujFormZdjecia();
  rysujFormChipy();
  wejdz('form');
  if (!z) setTimeout(() => $('#f-tytul').focus(), 50);
}
function czesteOferty() {
  const licz = {};
  S.zadania.concat(S.kredyty).forEach((z) => { if (z.oferta) licz[z.oferta] = (licz[z.oferta] || 0) + 1; });
  return Object.keys(licz).sort((a, b) => licz[b] - licz[a]);
}
function rysujFormChipy() {
  const f = S.form;
  $('#f-typ').innerHTML = TYPY.map((t) => `<button type="button" class="chip${f.typ === t.k ? ' on' : ''}" data-typ="${t.k}">${t.i} ${t.n}</button>`).join('');
  $('#f-lista').innerHTML = `<button type="button" class="chip${!f.lista_id ? ' on' : ''}" data-lista-f="">Bez listy</button>` +
    S.listy.filter((l) => !l.szablon || l.id === f.lista_id).map((l) => `<button type="button" class="chip${f.lista_id === l.id ? ' on' : ''}" data-lista-f="${esc(l.id)}">${esc(l.ikona)} ${esc(l.nazwa)}</button>`).join('');
  $('#f-priorytet').innerHTML = PRIORYTETY.map((p) => `<button type="button" class="chip prio p${p.k}${Number(f.priorytet) === p.k ? ' on' : ''}" data-prio="${p.k}">${p.i} ${p.n}</button>`).join('');
  // wybór osoby pogrupowany: menedżer, asystentka, doradca, agenci
  $('#f-osoba').innerHTML = ROLE_GRUPY.map(([r, n]) => {
    const l = S.osoby.filter((p) => p.rola === r && (p.aktywny !== false || p.id === f.przypisany));
    if (!l.length) return '';
    return `<div class="sub mini">${n}</div><div class="chips">${l.map((p) =>
      `<button type="button" class="chip${f.przypisany === p.id ? ' on' : ''}" data-osoba-f="${esc(p.id)}">${avatar(p.id, true)} ${esc(p.id === S.me.id ? p.imie + ' (ja)' : p.imie)}</button>`).join('')}</div>`;
  }).join('');
  const t = dzis();
  const pon = plusDni(t, ((8 - parseYmd(t).getDay()) % 7) || 7);
  const szybkie = [['Dziś', t], ['Jutro', plusDni(t, 1)], ['Pojutrze', plusDni(t, 2)], ['Poniedziałek', pon], ['Bez terminu', '']];
  $('#f-szybkie').innerHTML = szybkie.map(([n, d]) => `<button type="button" class="pill${$('#f-termin').value === d ? ' on' : ''}" data-szybki="${d}">${n}</button>`).join('');
  const oferty = czesteOferty();
  $('#oferty-lista').innerHTML = oferty.map((o) => `<option value="${esc(o)}">`).join('');
  $('#f-oferty-chips').innerHTML = oferty.slice(0, 6).map((o) => `<button type="button" class="chip" data-oferta="${esc(o)}">${esc(o)}</button>`).join('');
  const maTermin = !!$('#f-termin').value;
  $('#f-kalendarz').disabled = !maTermin;
  if (!maTermin) $('#f-kalendarz').checked = false;
  $('#f-od').max = $('#f-termin').value || '';
  $('#f-powtarzanie').disabled = !$('#f-termin').value;
  $('#f-powtarzanie-opis').textContent = $('#f-termin').value ? 'Po odhaczeniu od razu pojawi się następne, z kolejną datą' : 'Najpierw wybierz dzień';
  $('#f-kalendarz-opis').textContent = !maTermin ? 'Najpierw wybierz dzień'
    : f.przypisany === S.me.id ? 'Po zapisaniu otworzy się gotowe wydarzenie w Twoim kalendarzu'
      : `${osoba(f.przypisany).imie} zobaczy przycisk, który doda je do jej/jego kalendarza`;
}
$('#task-form').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.typ) { S.form.typ = b.dataset.typ; rysujFormChipy(); }
  else if (b.dataset.prio) { S.form.priorytet = Number(b.dataset.prio); rysujFormChipy(); }
  else if (b.dataset.listaF !== undefined) { S.form.lista_id = b.dataset.listaF || null; rysujFormChipy(); }
  else if (b.dataset.osobaF) { S.form.przypisany = b.dataset.osobaF; rysujFormChipy(); }
  else if (b.dataset.szybki !== undefined) { $('#f-termin').value = b.dataset.szybki; if (!b.dataset.szybki) $('#f-godzina').value = ''; rysujFormChipy(); }
  else if (b.dataset.oferta) { $('#f-oferta').value = b.dataset.oferta; }
});
$('#f-termin').addEventListener('change', rysujFormChipy);
// zdjęcia w formularzu: czekają w pamięci i wysyłają się po zapisaniu zadania
function rysujFormZdjecia() {
  (S.formPodglady || []).forEach((u) => u && URL.revokeObjectURL(u));
  S.formPodglady = (S.formPliki || []).map((f) => ((f.type || '').startsWith('image/') ? URL.createObjectURL(f) : ''));
  const n = S.formPliki.length;
  $('#f-zdjecia').innerHTML = n ? `<div class="zal-grid">${S.formPliki.map((f, i) => `<div class="zal">
      ${S.formPodglady[i] ? `<img src="${S.formPodglady[i]}" alt="${esc(f.name || 'zdjęcie')}">` : `<span class="zal-pdf">${ikonaPliku(typPliku(f))}</span>`}<small>${esc(f.name || 'zdjęcie')}</small>
      <button type="button" class="zal-x" data-f-zdjecie-usun="${i}" aria-label="Usuń zdjęcie">✕</button></div>`).join('')}</div>
      <p class="hint">${n === 1 ? '1 plik wyśle się' : `${n} ${[2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'pliki wyślą' : 'plików wyśle'} się`} po zapisaniu zadania.</p>` : '';
}
$('#f-zdjecia').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f-zdjecie-usun]');
  if (!b) return;
  S.formPliki.splice(Number(b.dataset.fZdjecieUsun), 1);
  rysujFormZdjecia();
});
document.querySelectorAll('[data-f-zdjecia]').forEach((inp) => {
  inp.onchange = () => { S.formPliki = (S.formPliki || []).concat([...inp.files]); inp.value = ''; rysujFormZdjecia(); };
});
$('#f-anuluj').addEventListener('click', cofnij);
$('#task-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = S.form;
  const z = {
    tytul: $('#f-tytul').value.trim(),
    typ: f.typ,
    przypisany: f.przypisany,
    termin: $('#f-termin').value || null,
    godzina: $('#f-godzina').value || null,
    priorytet: Number(f.priorytet) || 3,
    oferta: $('#f-oferta').value.trim(),
    opis: $('#f-opis').value.trim(),
    kalendarz: $('#f-kalendarz').checked && !!$('#f-termin').value,
    lista_id: f.lista_id || null,
    od: $('#f-od').value || null,
    powtarzanie: $('#f-termin').value ? $('#f-powtarzanie').value : '',
    zmieniono: new Date().toISOString()
  };
  if (!z.tytul) { toast('Wpisz, co trzeba zrobić'); return; }
  if (z.od && (!z.termin || z.od > z.termin)) { toast('Początek musi być przed terminem'); return; }
  const stare = S.edycja;
  const wpisy = [];
  // zmiana terminu albo osoby = trzeba dodać do kalendarza od nowa
  const zmianaTerminu = stare && ((stare.termin || '') !== (z.termin || '') || hhmm(stare.godzina) !== (z.godzina || '') || stare.przypisany !== z.przypisany);
  z.w_kalendarzu = stare && !zmianaTerminu ? !!stare.w_kalendarzu : false;
  // Kalendarz Google otwieramy od razu (przed zapisem), inaczej przeglądarka zablokuje okno
  const otworzGoogle = z.kalendarz && z.przypisany === S.me.id && !z.w_kalendarzu;
  if (otworzGoogle) { window.open(linkGoogle(z), '_blank', 'noopener'); z.w_kalendarzu = true; }
  if (!stare) {
    z.id = uuid();
    if (z.powtarzanie) z.seria = z.id;
    z.status = 'otwarte';
    z.utworzyl = S.me.id;
    wpisy.push(z.przypisany === S.me.id ? 'Utworzono zadanie' : `Zlecono: ${osoba(z.przypisany).imie}`);
  } else {
    z.id = stare.id;
    if (stare.przypisany !== z.przypisany) wpisy.push(`Przekazano: ${osoba(stare.przypisany).imie} → ${osoba(z.przypisany).imie}`);
    const tStary = (stare.termin || '') + ' ' + hhmm(stare.godzina), tNowy = (z.termin || '') + ' ' + (z.godzina || '');
    if (tStary.trim() !== tNowy.trim()) wpisy.push(`Termin: ${nazwaDnia(stare.termin)} ${hhmm(stare.godzina)} → ${nazwaDnia(z.termin)} ${z.godzina || ''}`.replace(/\s+/g, ' ').trim());
    if ((stare.priorytet || 3) !== z.priorytet) wpisy.push(`Priorytet: ${prio(stare.priorytet).n} → ${prio(z.priorytet).n}`);
    if ((stare.powtarzanie || '') !== z.powtarzanie) {
      wpisy.push(`Powtarzanie: ${nazwaPowt(stare.powtarzanie || '')} → ${nazwaPowt(z.powtarzanie)}`);
      if (z.powtarzanie && !stare.seria) z.seria = stare.id;
    }
    if ((stare.lista_id || null) !== z.lista_id) wpisy.push(`Lista: ${stare.lista_id && lista(stare.lista_id) ? lista(stare.lista_id).nazwa : 'bez listy'} → ${z.lista_id && lista(z.lista_id) ? lista(z.lista_id).nazwa : 'bez listy'}`);
    if (stare.tytul !== z.tytul || (stare.opis || '') !== z.opis || (stare.oferta || '') !== z.oferta || stare.typ !== z.typ) wpisy.push('Poprawiono treść zadania');
  }
  if (otworzGoogle) wpisy.push('Dodano do Kalendarza Google');
  $('#f-zapisz').disabled = true;
  try {
    const zapisane = await store.zapiszZadanie(z, !stare, wpisy);
    const niewidoczne = !jestemAdminem() && osoba(zapisane.przypisany).rola === 'admin' && zapisane.przypisany !== S.me.id;
    const i = S.zadania.findIndex((x) => x.id === zapisane.id);
    if (niewidoczne) { if (i >= 0) S.zadania.splice(i, 1); } // zlecone menedżerowi znika z widoku zlecającego
    else if (i >= 0) S.zadania[i] = zapisane; else S.zadania.push(zapisane);
    toast(stare ? 'Zapisane' : (z.przypisany === S.me.id ? 'Dodane' : `Zlecone: ${osoba(z.przypisany).imie}`));
    const pliki = S.formPliki || [];
    S.formPliki = [];
    wpisyZadania = { id: null, lista: [] };
    cofnij();
    odswiez();
    if (pliki.length) {
      if (niewidoczne) toast('Plików nie dodano: zadanie menedżera jest dla Ciebie niewidoczne');
      else dodajZalaczniki(zapisane.id, pliki, false).then(odswiez);
    }
  } catch (err) {
    toast('Nie zapisano: ' + err.message);
  }
  $('#f-zapisz').disabled = false;
});

// ---------- GŁÓWNY: ZDARZENIA ----------
function ustawWidok(w) {
  S.widok = w;
  try { localStorage.setItem('rm-zadania-widok', w); } catch (err) { /* brak */ }
  renderMain();
  window.scrollTo(0, 0);
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) ustawWidok(b.dataset.view); });
$('#osoby-filtr').addEventListener('click', (e) => {
  const b = e.target.closest('[data-osoba]');
  if (!b) return;
  S.filtrOsoba = b.dataset.osoba;
  renderMain();
});
// wybór konkretnego miesiąca, kwartału, roku w Gantcie
document.addEventListener('change', (e) => {
  const wm = e.target.closest('[data-wyn-miesiac]');
  if (wm && wm.value) { S.wynMiesiac = wm.value; renderMain(); return; }
  const wk = e.target.closest('[data-wyn-kwartal]');
  if (wk) { S.wynKwartal = Number(wk.value); renderMain(); return; }
  const wkr = e.target.closest('[data-wyn-kwartal-rok]');
  if (wkr) { S.wynKwartalRok = Number(wkr.value); renderMain(); return; }
  const wr = e.target.closest('[data-wyn-rok]');
  if (wr) { S.wynRok = Number(wr.value); renderMain(); return; }
  const m = e.target.closest('[data-gantt-miesiac]');
  if (m && m.value) { S.ganttKotwica = m.value + '-01'; renderMain(); return; }
  const q = e.target.closest('[data-gantt-kwartal]');
  if (q) { const y = parseYmd(okresGantta().od).getFullYear(); S.ganttKotwica = ymd(new Date(y, Number(q.value) * 3, 1)); renderMain(); return; }
  const y = e.target.closest('[data-gantt-rok]');
  if (y) { const k = parseYmd(S.ganttKotwica || dzis()); S.ganttKotwica = ymd(new Date(Number(y.value), k.getMonth(), 1)); renderMain(); }
});
$('#szukaj').addEventListener('input', (e) => { S.szukaj = e.target.value.trim(); renderMain(); if (S.szukaj) dociagnijStarsze(); });
document.addEventListener('click', (e) => {
  if (e.target.closest('a[href]')) return; // link w zadaniu: przeglądarka otwiera go sama
  if (Date.now() - ostatniePrzeciagniecie < 400) return; // puszczenie po przeciągnięciu to nie kliknięcie
  const pm = e.target.closest('[data-przekaz-menu]');
  if (pm) { e.stopPropagation(); if ($('#przekaz-menu')) zamknijMenuPrzekaz(); else menuPrzekaz(pm.dataset.przekazMenu, pm); return; }
  const pk = e.target.closest('[data-przekaz]');
  if (pk) { e.stopPropagation(); zamknijMenuPrzekaz(); przekaz(pk.dataset.przekaz, pk.dataset.do); return; }
  zamknijMenuPrzekaz();
  const qk = e.target.closest('[data-q-kto]');
  if (qk) { S.qKto = qk.dataset.qKto; renderSzybko(); return; }
  const qd = e.target.closest('[data-q-kiedy]');
  if (qd) { S.qKiedy = qd.dataset.qKiedy; renderSzybko(); return; }
  const zu = e.target.closest('[data-zal-usun]');
  if (zu) { e.stopPropagation(); usunZalacznik(S.otwarte, Number(zu.dataset.zalUsun)); return; }
  const zo = e.target.closest('[data-zal-otworz]');
  if (zo) { const okno = window.open('', '_blank'); linkPliku(zo.dataset.zalOtworz, zo.dataset.zalNazwa).then((u) => { if (okno) okno.location = u; else location.href = u; }).catch((er) => { if (okno) okno.close(); toast(er.message); }); return; }
  const gd = e.target.closest('[data-gantt-dzien]');
  if (gd) { S.ganttDzien = gd.dataset.ganttDzien; renderMain(); return; }
  const od = e.target.closest('[data-okno-dzien]');
  if (od) { otworzDzien(od.dataset.oknoDzien, true); return; }
  const dn = e.target.closest('[data-dzien-nav]');
  if (dn) { const n = Number(dn.dataset.dzienNav); S.dzien = n === 0 ? dzis() : plusDni(S.dzien || dzis(), n); renderDzien(); return; }
  const dos = e.target.closest('[data-dzien-osoba]');
  if (dos) { S.dzienOsoba = dos.dataset.dzienOsoba; renderDzien(); return; }
  const pl = e.target.closest('[data-planuj]');
  if (pl) { e.stopPropagation(); wybierzDate(pl.dataset.planuj); return; }
  const nd = e.target.closest('[data-na-dzien]');
  if (nd) { ustawDzien(nd.dataset.zadanie, nd.dataset.naDzien); return; }
  const zst = e.target.closest('[data-zr-starsze]');
  if (zst) { S.zrStarsze = zst.dataset.zrStarsze === '1'; odrysuj(); if (S.zrStarsze) dociagnijStarsze(); return; }
  const zww = e.target.closest('[data-zwin-wszystkie]');
  if (zww) {
    const zwin = zww.dataset.zwinWszystkie === '1';
    (S.zrobioneDni || []).forEach((d) => { ZWINIETE['zrobione:' + d] = zwin; });
    try { localStorage.setItem('rm-zadania-zwiniete', JSON.stringify(ZWINIETE)); } catch (er) { /* brak */ }
    odrysuj(); return;
  }
  const tg = e.target.closest('[data-tydzien]');
  if (tg) { S.tydzien = tg.dataset.tydzien; odrysuj(); return; }
  const dt_ = e.target.closest('[data-dzien-tab]');
  if (dt_) { const [d, t] = dt_.dataset.dzienTab.split('|'); S.dzienTab[d] = t; odrysuj(); return; }
  const mw = e.target.closest('[data-miesiac-wybor]');
  if (mw) { S.miesiacOceny = mw.dataset.miesiacWybor; odrysuj(); if (S.miesiacOceny < miesiaceOceny()[1]) dociagnijStarsze(); return; }
  const zw = e.target.closest('[data-zwin]');
  if (zw) { przelaczGrupe(zw.dataset.zwin, zw.dataset.domyslnie === '1'); odrysuj(); return; }
  const g = e.target.closest('[data-gcal]');
  if (g) { e.stopPropagation(); dodajDoGoogle(g.dataset.gcal); return; }
  const t = e.target.closest('[data-toggle]');
  if (t) { const z = S.zadania.find((x) => x.id === t.dataset.toggle); if (z) ustawStatus(z.id, z.status === 'zrobione' ? 'otwarte' : 'zrobione'); return; }
  const o = e.target.closest('[data-open]');
  if (o) { otworz(o.dataset.open); return; }
  const kr = e.target.closest('[data-kredyt]');
  if (kr) { const k = S.kredyty.find((x) => x.id === kr.dataset.kredyt); if (k) otworzKredyt(k); return; }
  const ps = e.target.closest('[data-podsum]');
  if (ps) { pokazPodsumowanie(ps.dataset.podsum, ps.dataset.podsumOsoba); return; }
  const ol = e.target.closest('[data-otworz-liste]');
  if (ol) { otworzListe(ol.dataset.otworzListe); return; }
  const nl = e.target.closest('[data-nowa-lista]');
  if (nl) { nowaLista(nl.dataset.nowaLista === 'szablon'); return; }
  const gn = e.target.closest('[data-gantt-nav]');
  if (gn) { przesunGantt(Number(gn.dataset.ganttNav)); renderMain(); return; }
  const gz = e.target.closest('[data-gantt-zakres]');
  if (gz) { S.ganttZakres = gz.dataset.ganttZakres; if (gz.dataset.ganttZakres === 'dzien') { S.ganttKotwica = dzis(); S.ganttDzien = dzis(); } renderMain(); return; }
  const gp = e.target.closest('[data-gantt-osoba]');
  if (gp) { S.ganttOsoba = gp.dataset.ganttOsoba; renderMain(); return; }
  const kf = e.target.closest('[data-kfiltr]');
  if (kf) { S.filtrKredyt = kf.dataset.kfiltr; renderMain(); return; }
  const po = e.target.closest('[data-panel-osoba]');
  if (po) { if (po.dataset.panelOsoba === S.me.id) { ustawWidok('moje'); return; } S.filtrOsoba = po.dataset.panelOsoba; ustawWidok('wszystkie'); return; }
  const w = e.target.closest('[data-widok]');
  if (w) { ustawWidok(w.dataset.widok); return; }
  const idz = e.target.closest('[data-idz="settings"]');
  if (idz) { otworzUstawienia(); return; }
  const d = e.target.closest('[data-dzien]');
  if (d) { S.kalDzien = d.dataset.dzien; const x = parseYmd(S.kalDzien); if (x.getMonth() !== S.kalMiesiac.getMonth()) S.kalMiesiac = new Date(x.getFullYear(), x.getMonth(), 1); renderMain(); return; }
  const k = e.target.closest('[data-kal]');
  if (k) {
    const n = Number(k.dataset.kal);
    if (n === 0) { S.kalDzien = dzis(); S.kalMiesiac = null; }
    else S.kalMiesiac = new Date(S.kalMiesiac.getFullYear(), S.kalMiesiac.getMonth() + n, 1);
    renderMain(); return;
  }
  const a = e.target.closest('[data-dodaj-dzien]');
  if (a) otworzFormularz(null, { termin: a.dataset.dodajDzien });
});
$('#fab').addEventListener('click', () => {
  if (S.widok === 'kredyty') { otworzKredyt(null); return; }
  if (S.widok === 'listy') { nowaLista(false); return; }
  otworzFormularz(null, S.widok === 'cykliczne' ? { termin: dzis(), powtarzanie: 'tydzien' } : {});
});

// ---------- USTAWIENIA I ZESPÓŁ ----------
function otworzUstawienia() {
  const p = ja();
  $('#s-imie').value = p.imie || '';
  S.nowyKolor = p.kolor;
  rysujUstawienia();
  wejdz('settings');
}
$('#settings-btn').addEventListener('click', otworzUstawienia);
function rysujUstawienia() {
  $('#s-kolor').innerHTML = KOLORY.map((k) => `<button type="button" class="kolor${S.nowyKolor === k ? ' on' : ''}" style="background:${k}" data-kolor="${k}" aria-label="kolor"></button>`).join('');
  const admin = jestemAdminem();
  const lista = S.osoby.slice().sort((a, b) => (b.aktywny !== false) - (a.aktywny !== false) || ROLE_GRUPY.findIndex(([r]) => r === a.rola) - ROLE_GRUPY.findIndex(([r]) => r === b.rola));
  $('#s-zespol').innerHTML = lista.map((p) => {
    const nieaktywny = p.aktywny === false;
    const ja_ = p.id === S.me.id;
    const sterowanie = admin && !ja_ ? `
      <select data-rola-osoby="${esc(p.id)}" ${nieaktywny ? 'disabled' : ''}>${Object.entries(ROLE).map(([k, n]) => `<option value="${k}"${p.rola === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
      ${nieaktywny ? `<button class="mini-btn" data-przywroc="${esc(p.id)}">Przywróć</button>` : `<button class="mini-btn danger" data-usun-osobe="${esc(p.id)}">Usuń</button>`}` : '';
    return `<div class="team-row${nieaktywny ? ' off' : ''}">${avatar(p.id)} <div class="team-name">${esc(p.imie)}${ja_ ? ' (ja)' : ''}<small>${esc(ROLE[p.rola] || p.rola || '')}${nieaktywny ? ', bez dostępu' : ''}</small></div>${sterowanie}</div>`;
  }).join('');
  $('#s-zespol-hint').textContent = admin
    ? (store.demo ? 'Tryb próbny.' : 'Nową osobę dodajesz w Supabase: Authentication, Users, Add user. Po pierwszym logowaniu pojawi się tutaj, wtedy ustaw jej rolę.') + ' Usunięcie odbiera dostęp od razu, historia zadań zostaje.'
    : '';
  rysujPowiadomienia();
  $('#s-haslo-email').value = S.me.email || '';
  $('#s-konto').textContent = store.demo ? 'Tryb próbny, baza niepodłączona.' : 'Zalogowano jako ' + (S.me.email || '');
}
$('#s-push-wlacz').addEventListener('click', async () => {
  try { await wlaczPowiadomienia(); toast('Powiadomienia włączone 🔔'); } catch (e) { toast(e.message); }
  rysujPowiadomienia();
});
$('#s-push-test').addEventListener('click', async () => {
  try { const r = await store.testPush(); toast(r && r.wyslano ? 'Wysłane, za chwilę przyjdzie' : 'Serwer nie znalazł Twojego urządzenia, włącz ponownie'); }
  catch (e) { toast(e.message); }
});
$('#s-push-wylacz').addEventListener('click', async () => { await wylaczPowiadomienia(); toast('Wyłączone na tym urządzeniu'); rysujPowiadomienia(); });
$('#s-kolor').addEventListener('click', (e) => { const b = e.target.closest('[data-kolor]'); if (b) { S.nowyKolor = b.dataset.kolor; rysujUstawienia(); } });
$('#s-zespol').addEventListener('click', async (e) => {
  const u = e.target.closest('[data-usun-osobe]');
  const pr = e.target.closest('[data-przywroc]');
  const b = u || pr;
  if (!b) return;
  const p = osoba(u ? u.dataset.usunOsobe : pr.dataset.przywroc);
  if (u) {
    const otwarte = robocze().filter((z) => z.przypisany === p.id && z.status !== 'zrobione').length;
    if (!confirm(`Usunąć ${p.imie} z zespołu? Straci dostęp od razu.${otwarte ? `\n\nMa ${otwarte} otwartych zadań. Przekaż je komuś w zakładce Wszystkie (filtr: ${p.imie}).` : ''}`)) return;
  }
  try {
    await store.adminOsoba(p.id, !u, p.rola);
    await wczytajDane(); rysujUstawienia();
    toast(u ? `${p.imie} bez dostępu` : `${p.imie} przywrócony dostęp`);
  } catch (err) { toast('Nie udało się: ' + err.message); }
});
$('#s-zespol').addEventListener('change', async (e) => {
  const s = e.target.closest('[data-rola-osoby]');
  if (!s) return;
  const p = osoba(s.dataset.rolaOsoby);
  try { await store.adminOsoba(p.id, true, s.value); await wczytajDane(); rysujUstawienia(); toast(`${p.imie}: ${ROLE[s.value]}`); }
  catch (err) { toast('Nie udało się: ' + err.message); rysujUstawienia(); }
});
$('#s-zapisz').addEventListener('click', async () => {
  const imie = $('#s-imie').value.trim();
  if (!imie) { toast('Wpisz imię'); return; }
  try { await store.zapiszProfil({ imie, kolor: S.nowyKolor }); await wczytajDane(); rysujUstawienia(); toast('Profil zapisany'); }
  catch (e) { toast('Nie zapisano: ' + e.message); }
});
$('#s-haslo-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (store.demo) { toast('Tryb próbny, hasła nie ma'); return; }
  try { await store.noweHaslo($('#s-haslo').value); $('#s-haslo').value = ''; toast('Hasło zmienione'); }
  catch (err) { toast('Nie udało się: ' + err.message); }
});
$('#s-wyloguj').addEventListener('click', async () => {
  await store.logout();
  S.me = null; S.ekrany = [];
  try { localStorage.removeItem(CACHE_KEY); localStorage.removeItem('rm-zadania-widok'); } catch (e) { /* brak */ }
  location.replace(location.pathname);
});

// ---------- LOGOWANIE ----------
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#login-submit').disabled = true;
  $('#login-msg').textContent = '';
  try { S.me = await store.login($('#login-email').value.trim().toLowerCase(), $('#login-pass').value); await start(); }
  catch (err) { $('#login-msg').textContent = /invalid/i.test(err.message) ? 'Zły e-mail albo hasło.' : 'Nie udało się zalogować: ' + err.message; }
  $('#login-submit').disabled = false;
});
$('#forgot-btn').addEventListener('click', async () => {
  const email = $('#login-email').value.trim().toLowerCase();
  if (!email) { $('#login-msg').textContent = 'Wpisz najpierw swój e-mail, wyślę link do zmiany hasła.'; return; }
  try { await store.resetHasla(email); $('#login-msg').textContent = 'Wysłane. Sprawdź skrzynkę (także spam) i kliknij link.'; }
  catch (err) { $('#login-msg').textContent = 'Nie udało się wysłać: ' + err.message; }
});
$('#haslo-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await store.noweHaslo($('#haslo-nowe').value); toast('Hasło zmienione'); history.replaceState(null, '', location.pathname); await start(); }
  catch (err) { toast('Nie udało się: ' + err.message); }
});

async function start() {
  await wczytajDane();
  const p = S.osoby.find((x) => x.id === S.me.id);
  if (!p || p.aktywny === false) {
    baner(p ? 'Twoje konto zostało wyłączone. Napisz do Rafała.' : 'Twoje konto nie ma jeszcze profilu w zespole. Napisz do Rafała.');
  }
  let zapamietany = null;
  try { zapamietany = localStorage.getItem('rm-zadania-widok'); } catch (e) { /* brak */ }
  S.widok = zakladki().includes(zapamietany) ? zapamietany : zakladki()[0];
  S.ekrany = [];
  history.replaceState({ e: 'main' }, '');
  renderMain();
  pokaz('main');
  const par = new URLSearchParams(location.search);
  if (/^\d{4}-\d{2}-\d{2}$/.test(par.get('podsumowanie') || '')) { pokazPodsumowanie(par.get('podsumowanie')); return; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(par.get('dzien') || '')) {
    S.dzienOsoba = par.get('osoba') || '';
    otworzDzien(par.get('dzien'));
    return;
  }
  sprawdzPodsumowanie(true);
}

(async function init() {
  let odzyskiwanie = false;
  const user = await store.init(() => { odzyskiwanie = true; pokaz('haslo'); });
  store.naZmiany(() => { if (S.me) odswiez(); });
  if (LINK_BLAD) {
    history.replaceState(null, '', location.pathname);
    $('#login-msg').textContent = LINK_BLAD === 'otp_expired'
      ? 'Ten link do zmiany hasła wygasł albo był już użyty. Wpisz e-mail, kliknij „Nie pamiętam hasła” jeszcze raz i otwórz tylko najnowszy mail.'
      : 'Link do zmiany hasła nie zadziałał. Wpisz e-mail i kliknij „Nie pamiętam hasła” jeszcze raz.';
    if (!user) { pokaz('login'); return; }
  }
  if (odzyskiwanie || LINK_ODZYSKIWANIE) {
    if (!user) { $('#login-msg').textContent = 'Link do zmiany hasła nie zadziałał. Kliknij „Nie pamiętam hasła” jeszcze raz.'; pokaz('login'); return; }
    S.me = user; pokaz('haslo'); return;
  }
  if (user) { S.me = user; await start(); return; }
  if (store.demo) {
    $('#demo-card').style.display = '';
    $('#login-form').closest('.card').style.display = 'none';
    $('#demo-users').innerHTML = store.demoOsoby().map((p) => `<button class="chip" data-demo="${esc(p.id)}">${esc(p.imie)} <small>${esc(ROLE[p.rola])}</small></button>`).join('');
    $('#demo-users').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-demo]');
      if (b) { S.me = await store.loginDemo(b.dataset.demo); await start(); }
    });
  }
  pokaz('login');
})();
