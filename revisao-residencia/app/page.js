"use client";
// Abas: Revisões | Registrar estudo | Semana | Configurar
// Os dados ficam salvos neste navegador (localStorage) e, se o Notion estiver conectado, são espelhados nele.
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_MAP, sm2, today, addDays, parseSchedule, toCard, buildProps } from "../lib/core";
import { CRONOGRAMA } from "../lib/cronograma";

const COLORS = { "Clínica": "#3b82f6", Cirurgia: "#ef4444", GO: "#ec4899", Pediatria: "#f59e0b", Preventiva: "#10b981" };
const GRADES = [["again", "Errei"], ["hard", "Difícil"], ["good", "Bom"], ["easy", "Fácil"]];
const DOW = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const SEED = parseSchedule(CRONOGRAMA);
const key = (c) => c.week + "|" + c.title;
const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const fmt = (s) => s.split("-").reverse().slice(0, 2).join("/");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const monday = (off) => addDays(today(), -((new Date().getDay() + 6) % 7) + off * 7);

const Badge = ({ a }) => {
  const c = COLORS[a] || "#888";
  return <span className="badge" style={{ background: `color-mix(in srgb, ${c} 18%, transparent)`, color: c }}>{a}</span>;
};

export default function Page() {
  const [cfg, setCfg] = useState({ token: "", databaseId: "", map: DEFAULT_MAP });
  const [tab, setTab] = useState("review");
  const [cards, setCards] = useState([]);   // páginas vindas do Notion
  const [store, setStore] = useState({});   // progresso salvo no navegador
  const [extra, setExtra] = useState([]);   // assuntos adicionados por você
  const [types, setTypes] = useState({});
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [fArea, setFArea] = useState(""); const [fWeek, setFWeek] = useState(""); const [q, setQ] = useState("");
  const [open, setOpen] = useState(null); const [blocks, setBlocks] = useState(null);
  const [sd, setSd] = useState(today()); const [off, setOff] = useState(0); const [start, setStart] = useState(monday(0));
  const [nf, setNf] = useState({ title: "", area: "Clínica", week: "Semana 01" });
  const [bulk, setBulk] = useState(CRONOGRAMA); const [msg, setMsg] = useState("");

  const api = async (action, body = {}) => {
    const r = await fetch("/api/notion", { method: "POST", body: JSON.stringify({ action, config: cfg, ...body }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
  };
  const load = async (c = cfg) => {
    setLoading(true); setErr("");
    try {
      const r = await fetch("/api/notion", { method: "POST", body: JSON.stringify({ action: "list", config: c }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setTypes(j.types); setCards(j.pages.map((p) => toCard(p, c.map)));
    } catch (e) { setErr("Notion não conectado (" + e.message + "). O app funciona assim mesmo, salvando neste computador."); }
    setLoading(false);
  };
  useEffect(() => {
    let c = cfg; const s = ls("cfg", null);
    if (s) c = { ...c, ...s, map: { ...DEFAULT_MAP, ...s.map } };
    setCfg(c); setStore(ls("store", {})); setExtra(ls("extra", [])); setStart(ls("start", monday(0))); load(c);
    // eslint-disable-next-line
  }, []);
  const saveCfg = () => { localStorage.setItem("cfg", JSON.stringify(cfg)); load(); setTab("review"); };

  // Lista final: cronograma + seus assuntos + progresso (Notion e/ou navegador; vale o registro mais recente)
  const all = useMemo(() => {
    const m = new Map();
    [...SEED, ...extra].forEach((s) => m.set(key(s), { ...s, id: null, status: "A Estudar", last: null, next: null, reps: 0, interval: 0, ease: 2.5 }));
    cards.forEach((c) => {
      const b = m.get(key(c));
      m.set(key(c), b ? { ...b, ...(c.next ? { last: c.last, next: c.next, reps: c.reps, interval: c.interval, ease: c.ease, status: c.status } : {}), id: c.id, url: c.url } : c);
    });
    Object.entries(store).forEach(([k, v]) => { const b = m.get(k); if (b && (v.last || "") >= (b.last || "")) m.set(k, { ...b, ...v }); });
    return [...m.values()];
  }, [cards, store, extra]);

  const t0 = today();
  const studied = all.filter((c) => c.next);
  const due = studied.filter((c) => c.next <= t0);
  const late = due.filter((c) => c.next < t0);
  const weeks = useMemo(() => [...new Set(all.map((c) => c.week))].sort(), [all]);
  const filt = (l) => l.filter((c) => (!fArea || c.area === fArea) && (!fWeek || c.week === fWeek) &&
    (!q || c.title.toLowerCase().includes(q.toLowerCase())));
  const toStudy = filt(all.filter((c) => !c.next));
  const mon = monday(off), days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
  // Semana do cronograma que cai nesta semana do calendário (a partir da data de início escolhida)
  const wn = Math.floor(Math.round((new Date(mon + "T12:00:00") - new Date(start + "T12:00:00")) / 864e5) / 7) + 1;
  const wkName = wn >= 1 ? "Semana " + String(wn).padStart(2, "0") : null;
  const plan = wkName ? all.filter((c) => c.week === wkName).sort((a, b) => a.area.localeCompare(b.area)) : [];

  const openCard = async (c) => {
    setOpen(c); setSd(t0); setBlocks(c.id ? null : []);
    if (!c.id) return;
    try { setBlocks((await api("blocks", { pageId: c.id })).results); } catch (e) { setBlocks([{ type: "error", msg: e.message }]); }
  };
  // Botão do Anki: calcula o SM-2, salva aqui e tenta espelhar no Notion
  const grade = async (c, g) => {
    const n = sm2(c, g), vals = { status: "Em Revisão", last: sd, next: addDays(sd, n.interval), ...n };
    const ns = { ...store, [key(c)]: vals };
    setStore(ns); localStorage.setItem("store", JSON.stringify(ns)); setOpen(null);
    try {
      if (c.id) await api("update", { pageId: c.id, properties: buildProps(cfg.map, types, vals) });
      else {
        const r = await api("create", { properties: buildProps(cfg.map, types, { title: c.title, area: c.area, week: c.week, ...vals }) });
        setCards((l) => [...l, { ...c, ...vals, id: r.id, url: r.url }]);
      }
    } catch (e) { setErr("Salvo neste computador, mas não sincronizou com o Notion: " + e.message); }
  };
  const addTopic = () => {
    if (!nf.title.trim()) return;
    const x = [...extra, { title: nf.title.trim(), area: nf.area, week: nf.week }];
    setExtra(x); localStorage.setItem("extra", JSON.stringify(x)); setNf({ ...nf, title: "" });
  };
  const importBulk = async () => {
    const items = parseSchedule(bulk).filter((i) => !cards.some((c) => c.title === i.title && c.week === i.week));
    for (let i = 0; i < items.length; i++) {
      setMsg(`Criando ${i + 1}/${items.length}: ${items[i].title}`);
      try { await api("create", { properties: buildProps(cfg.map, types, { ...items[i], status: "A Estudar", reps: 0, interval: 0, ease: 2.5 }) }); }
      catch (e) { setErr(e.message); break; }
      await sleep(350); // limite de ~3 requisições/s do Notion
    }
    setMsg(`Concluído: ${items.length} temas processados.`); load();
  };

  const List = ({ items, empty }) => !items.length ? <p className="mut">{empty}</p> : (
    <div className="box" style={{ padding: 0 }}>
      {items.map((c) => (
        <div className="row" key={key(c)} onClick={() => openCard(c)}>
          <Badge a={c.area} /><b>{c.title}</b><span className="mut">{c.week}</span>
          {c.next && <span className={c.next < t0 ? "red" : "mut"}>{fmt(c.next)}</span>}
        </div>))}
    </div>);
  const Filters = ({ search }) => (
    <div className="filters">
      {search && <input placeholder="Buscar assunto…" value={q} onChange={(e) => setQ(e.target.value)} />}
      <select value={fArea} onChange={(e) => setFArea(e.target.value)}><option value="">Todas as áreas</option>{Object.keys(COLORS).map((a) => <option key={a}>{a}</option>)}</select>
      <select value={fWeek} onChange={(e) => setFWeek(e.target.value)}><option value="">Todas as semanas</option>{weeks.map((w) => <option key={w}>{w}</option>)}</select>
    </div>);
  const Mini = ({ c, tag }) => (
    <div onClick={() => openCard(c)} style={{ borderLeft: `3px solid ${COLORS[c.area] || "#888"}`, paddingLeft: 6, margin: "4px 0", cursor: "pointer", fontSize: 13 }}>{tag && <span className="mut">{tag} </span>}{c.title}</div>);
  const toggleTheme = () => { const r = document.documentElement; r.dataset.theme = (r.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark" ? "light" : "dark"; };

  return (
    <main>
      <header>
        <h1>Revisão Residência</h1>
        {[["review", "Revisões"], ["study", "Registrar estudo"], ["week", "Semana"], ["cfg", "Configurar"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
        <button onClick={() => load()} title="Recarregar do Notion">{loading ? "…" : "↻"}</button>
        <button onClick={toggleTheme} title="Tema">◐</button>
      </header>
      {err && <div className="err">{err}</div>}

      {tab === "review" && <>
        <div className="grid">
          <div className="box"><div className="big">{due.length}</div><div className="mut">Revisões para hoje</div></div>
          <div className="box"><div className={"big " + (late.length ? "red" : "")}>{late.length}</div><div className="mut">Atrasadas</div></div>
          <div className="box"><div className="big">{all.length ? Math.round((studied.length / all.length) * 100) : 0}%</div><div className="mut">Do edital já estudado ({studied.length}/{all.length})</div></div>
          <div className="box">{Object.keys(COLORS).map((a) => { const t = all.filter((c) => c.area === a), s = t.filter((c) => c.next).length;
            return <div key={a}><div className="mut">{a} · {s}/{t.length}</div><div className="bar"><i style={{ width: (t.length ? (s / t.length) * 100 : 0) + "%", background: COLORS[a] }} /></div></div>; })}</div>
        </div>
        <Filters />
        <List items={filt(due).sort((a, b) => a.next.localeCompare(b.next))} empty="Nenhuma revisão pendente. Registre um estudo na aba ao lado." />
      </>}

      {tab === "study" && <>
        <div className="filters">
          <input placeholder="Novo assunto fora do cronograma…" value={nf.title} onChange={(e) => setNf({ ...nf, title: e.target.value })} />
          <select value={nf.area} onChange={(e) => setNf({ ...nf, area: e.target.value })}>{Object.keys(COLORS).map((a) => <option key={a}>{a}</option>)}</select>
          <select value={nf.week} onChange={(e) => setNf({ ...nf, week: e.target.value })}>{weeks.map((w) => <option key={w}>{w}</option>)}</select>
          <button onClick={addTopic}>Adicionar assunto</button>
        </div>
        <Filters search />
        {[...new Set(toStudy.map((c) => c.week))].sort().map((w) => (
          <div key={w}><div className="wk">{w}</div><List items={toStudy.filter((c) => c.week === w)} /></div>))}
        {!toStudy.length && <p className="mut">Nenhum assunto encontrado com esses filtros.</p>}
      </>}

      {tab === "week" && <>
        <div className="filters">
          <button onClick={() => setOff(off - 1)}>← Anterior</button><button onClick={() => setOff(0)}>Esta semana</button><button onClick={() => setOff(off + 1)}>Próxima →</button>
          <span className="mut" style={{ alignSelf: "center" }}>{fmt(mon)} a {fmt(days[6])}</span>
        </div>
        <div className="filters">
          <label className="mut">A Semana 01 do cronograma começa em{" "}
            <input type="date" value={start} onChange={(e) => { const v = e.target.value || monday(0); setStart(v); localStorage.setItem("start", JSON.stringify(v)); }} /></label>
        </div>
        <div className="wk">{wkName ? `Para estudar: ${wkName}` : "Antes do início do cronograma"}</div>
        <List items={plan} empty={wkName ? "Nenhum tema previsto para esta semana." : "Ajuste a data de início acima ou avance para a próxima semana."} />
        <div className="wk">Agenda de revisões</div>
        {days.map((d, i) => {
          const done = all.filter((c) => c.last === d);
          const rev = all.filter((c) => c.next && (c.next === d || (d === t0 && c.next < t0)));
          return (
            <div className="box" key={d} style={{ marginBottom: 8, ...(d === t0 ? { borderColor: "var(--ac)", borderWidth: 2 } : {}) }}>
              <b>{DOW[i]} {fmt(d)}{d === t0 ? " · hoje" : ""}</b>
              {!done.length && !rev.length && <div className="mut">Nada agendado.</div>}
              {rev.map((c) => <Mini key={key(c)} c={c} tag={c.next < d ? "Atrasada:" : "Revisar:"} />)}
              {done.map((c) => <Mini key={"d" + key(c)} c={c} tag="Feito:" />)}
            </div>);
        })}
      </>}

      {tab === "cfg" && <div className="cfg">
        <label>Notion Integration Token<input type="password" value={cfg.token} onChange={(e) => setCfg({ ...cfg, token: e.target.value })} placeholder="secret_… ou ntn_…" /></label>
        <label>Database ID (ou URL do banco)<input value={cfg.databaseId} onChange={(e) => setCfg({ ...cfg, databaseId: e.target.value })} /></label>
        <b>Nomes das colunas no seu Notion</b>
        {Object.keys(DEFAULT_MAP).map((k) => <label key={k}>{k}<input value={cfg.map[k]} onChange={(e) => setCfg({ ...cfg, map: { ...cfg.map, [k]: e.target.value } })} /></label>)}
        <button className="pri" onClick={saveCfg}>Salvar e conectar</button>
        <hr style={{ width: "100%", borderColor: "var(--bd)" }} />
        <b>Criar todos os temas no Notion (opcional)</b>
        <span className="mut">Não é necessário para usar o app: cada tema é criado no Notion quando você dá a primeira nota.</span>
        <textarea rows={8} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <span className="mut">{parseSchedule(bulk).length} temas reconhecidos. {msg}</span>
        <button onClick={importBulk} disabled={!bulk}>Importar cronograma em lote</button>
      </div>}

      {open && <aside className="drawer">
        <div style={{ padding: 16, borderBottom: "1px solid var(--bd)" }}>
          <button style={{ float: "right" }} onClick={() => setOpen(null)}>✕</button>
          <Badge a={open.area} /> <span className="mut">{open.week}</span>
          <h2 style={{ margin: "6px 0" }}>{open.title}</h2>
          {open.url && <a className="mut" href={open.url} target="_blank" rel="noreferrer">Abrir no Notion</a>}
          <label className="mut" style={{ display: "block", marginTop: 8 }}>Data em que estudou/revisou{" "}
            <input type="date" value={sd} max={t0} onChange={(e) => setSd(e.target.value || t0)} /></label>
        </div>
        <div className="body">
          {!blocks ? <p className="mut">Carregando notas…</p> : !blocks.length ? <p className="mut">Sem notas do Notion para este assunto.</p> :
            blocks.map((b, i) => <Block key={i} b={b} />)}
        </div>
        <div className="foot">
          {GRADES.map(([g, l]) => <button key={g} className="grade" onClick={() => grade(open, g)}><small>{sm2(open, g).interval} d</small>{l}</button>)}
        </div>
      </aside>}
    </main>
  );
}

// Renderização simples dos blocos mais comuns do Notion
function Block({ b }) {
  if (b.type === "error") return <p className="red">{b.msg}</p>;
  const t = (b[b.type]?.rich_text || []).map((r) => r.plain_text).join("");
  switch (b.type) {
    case "heading_1": return <h2>{t}</h2>;
    case "heading_2": case "heading_3": return <h3>{t}</h3>;
    case "bulleted_list_item": return <div>• {t}</div>;
    case "numbered_list_item": return <div>– {t}</div>;
    case "to_do": return <div>{b.to_do.checked ? "☑" : "☐"} {t}</div>;
    case "toggle": return <div><b>▸ {t}</b></div>;
    case "quote": case "callout": return <blockquote style={{ borderLeft: "3px solid var(--ac)", margin: "8px 0", paddingLeft: 10 }}>{t}</blockquote>;
    case "code": return <pre>{t}</pre>;
    case "divider": return <hr />;
    default: return t ? <p>{t}</p> : null;
  }
}
