"use client";
import { useEffect, useState } from "react";
import { today, addDays } from "../lib/core";
import { fmtClock, fmtHM, fmtHours, timerSeconds, totalsByDate, weekDatesOf, mondayOf, sumDates, weeksWithData } from "../lib/study-time";

const DOW = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const fmtDM = (s) => (s ? s.split("-").reverse().slice(0, 2).join("/") : "—");

// Relógio/tempo: atualiza a cada segundo só quando `active` (evita re-render desnecessário).
export function useNow(active = true) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

// ---------- Relógio com horário atual ----------
export function Clock({ compact = false }) {
  const now = useNow(true);
  if (now === null) return <div className={"clockcard" + (compact ? " compact" : "")} aria-hidden="true"><b className="clocktime">--:--:--</b></div>;
  const d = new Date(now);
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const date = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className={"clockcard" + (compact ? " compact" : "")} role="timer" aria-label={`Horário atual: ${time}`}>
      <span className="hand clockhand">agora</span>
      <b className="clocktime">{time}</b>
      <small className="clockdate">{date}</small>
    </div>
  );
}

// ---------- Total ao vivo (hoje / semana) incluindo o trecho em andamento ----------
export function LiveHours({ sessions, timer, scope = "today" }) {
  const now = useNow(!!timer.running);
  const n = now ?? Date.now();
  const totals = totalsByDate(sessions, timer, n);
  const t0 = today();
  const sec = scope === "week" ? sumDates(totals, weekDatesOf(t0)) : totals[t0] || 0;
  return <>{fmtHM(sec, "0min")}</>;
}

// ---------- Cronômetro: iniciar, pausar, zerar ----------
export function StudyTimer({ timer, onStart, onPause, onReset, sessions, scheduleWeeks, taggedWeek, setTaggedWeek, label, setLabel, goalMin = 0 }) {
  const now = useNow(!!timer.running);
  const n = now ?? Date.now();
  const elapsed = timerSeconds(timer, n);
  const totals = totalsByDate(sessions, timer, n);
  const t0 = today();
  const todaySec = totals[t0] || 0;
  const goalSec = goalMin * 60;
  const status = timer.running ? "Em andamento" : elapsed > 0 ? "Pausado" : "Pronto para começar";
  return (
    <div className="box timercard">
      <div className="sectionhead">
        <div>
          <div className="eyebrow">CRONÔMETRO DE ESTUDOS</div>
          <h3>Tempo de foco</h3>
        </div>
        <span className={"statuschip " + (timer.running ? "on" : "")}>{status}</span>
      </div>
      <div className="timerdisplay" aria-live="off">{fmtClock(elapsed)}</div>
      <div className="formactions timerbtns">
        {timer.running
          ? <button className="primary" onClick={onPause}>⏸ Pausar</button>
          : <button className="primary" onClick={onStart}>{elapsed > 0 ? "▶ Continuar" : "▶ Iniciar"}</button>}
        <button onClick={onReset} disabled={elapsed === 0 && !timer.running}>↺ Zerar</button>
      </div>
      <div className="formgrid timeropts">
        <label>O que você está estudando? (opcional)
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Glomerulopatias" />
        </label>
        <label>Semana do cronograma (opcional)
          <select value={taggedWeek} onChange={(e) => setTaggedWeek(e.target.value)}>
            <option value="">Sem vínculo</option>
            {scheduleWeeks.map((w) => <option key={w}>{w}</option>)}
          </select>
        </label>
      </div>
      <div className="timerfoot">
        <span>Hoje: <b><LiveToday sec={todaySec} /></b>{goalSec > 0 && <> · meta {fmtHM(goalSec)}</>}</span>
        {goalSec > 0 && <div className="bar goalbar"><i style={{ width: Math.min(100, todaySec / goalSec * 100) + "%" }} /></div>}
      </div>
      <p className="tiny">Ao pausar ou zerar, o tempo é registrado automaticamente no histórico (neste navegador). Se você recarregar a página com o cronômetro rodando, ele continua contando.</p>
    </div>
  );
}
const LiveToday = ({ sec }) => <>{fmtHM(sec, "0min")}</>;

// ---------- Quadro semanal: horas por dia + total da semana ----------
export function WeekBoard({ sessions, timer, date, goalMin = 0, tasksFor, onPick }) {
  const now = useNow(!!timer.running);
  const n = now ?? Date.now();
  const totals = totalsByDate(sessions, timer, n);
  const dates = weekDatesOf(date), t0 = today();
  const total = sumDates(totals, dates);
  const goalSec = goalMin * 60;
  const max = Math.max(goalSec, ...dates.map((d) => totals[d] || 0), 3600);
  const studiedDays = dates.filter((d) => (totals[d] || 0) > 0).length;
  return (
    <div className="weekboard">
      <div className="weekboardgrid">
        {dates.map((d, i) => {
          const sec = totals[d] || 0, extra = tasksFor ? tasksFor(d) : null;
          return (
            <button key={d} type="button" className={"daycol" + (d === t0 ? " istoday" : "") + (d < t0 ? " ispast" : "")} onClick={() => onPick && onPick(d)}>
              <span className="dayhead"><b>{DOW[i]}</b><small>{fmtDM(d)}</small></span>
              <span className="dayhours">{fmtHM(sec)}</span>
              <span className="daybar"><i style={{ height: Math.max(sec > 0 ? 6 : 0, sec / max * 100) + "%" }} /></span>
              {extra && <small className="daymeta">{extra}</small>}
            </button>
          );
        })}
      </div>
      <div className="weeksummary">
        <span><b>{fmtHM(total, "0min")}</b> na semana</span>
        <span>{fmtHours(total)}</span>
        <span>{studiedDays} dia(s) com estudo</span>
        <span>média {fmtHM(studiedDays ? total / studiedDays : 0, "—")} por dia estudado</span>
      </div>
    </div>
  );
}

// ---------- Tabela por semana: horas de cada dia + total da semana ----------
export function WeeksTable({ sessions, timer, limit = 12, selected, onSelect }) {
  const now = useNow(!!timer.running);
  const n = now ?? Date.now();
  const totals = totalsByDate(sessions, timer, n);
  const t0 = today();
  const [all, setAll] = useState(false);
  const weeks = weeksWithData(totals, t0);
  const shown = all ? weeks : weeks.slice(0, limit);
  return (
    <div className="weekstablewrap">
      <table className="weekstable">
        <thead><tr><th>Semana</th>{DOW.map((d) => <th key={d}>{d}</th>)}<th>Total</th></tr></thead>
        <tbody>
          {shown.map((mon) => {
            const dates = weekDatesOf(mon), tot = sumDates(totals, dates);
            return (
              <tr key={mon} className={(selected && mondayOf(selected) === mon ? "sel " : "") + (mon === mondayOf(t0) ? "cur" : "")} onClick={() => onSelect && onSelect(mon)}>
                <th scope="row">{fmtDM(mon)} – {fmtDM(addDays(mon, 6))}{mon === mondayOf(t0) && <em className="band">atual</em>}</th>
                {dates.map((d) => <td key={d} className={(totals[d] || 0) > 0 ? "has" : ""}>{fmtHM(totals[d] || 0)}</td>)}
                <td className="tot"><b>{fmtHM(tot, "0min")}</b></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {weeks.length > limit && <button className="textbtn" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver todas as ${weeks.length} semanas`}</button>}
    </div>
  );
}

// ---------- Gráfico de simulados: acertos (barras) + evolução do % (linha) ----------
export function ExamChart({ exams, types = ["Todos", "ENAMED", "ENARE", "Residência", "Personalizado"], max = 14 }) {
  const [type, setType] = useState("Todos");
  const list = (exams || []).filter((e) => (type === "Todos" || e.type === type) && Number.isFinite(Number(e.correct)))
    .slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const data = list.slice(-max);
  const W = 680, H = 270, L = 44, R = 44, T = 22, B = 52;
  const iw = W - L - R, ih = H - T - B;
  const maxC = Math.max(5, ...data.map((e) => Number(e.correct)));
  const step = maxC <= 10 ? 2 : maxC <= 30 ? 5 : maxC <= 60 ? 10 : 20;
  const topC = Math.ceil(maxC / step) * step;
  const ticks = Array.from({ length: topC / step + 1 }, (_, i) => i * step);
  const slot = data.length ? iw / data.length : iw;
  const bw = Math.min(46, slot * 0.58);
  const x = (i) => L + slot * i + slot / 2;
  const yc = (v) => T + ih - (v / topC) * ih;
  const yp = (p) => T + ih - (Math.max(0, Math.min(100, p)) / 100) * ih;
  const line = data.map((e, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yp(Number(e.percent) || 0).toFixed(1)}`).join(" ");
  const last = data[data.length - 1], first = data[0];
  const best = data.length ? data.reduce((a, e) => (Number(e.correct) > Number(a.correct) ? e : a), data[0]) : null;
  const delta = data.length > 1 ? Math.round((Number(last.percent) - Number(first.percent)) * 10) / 10 : null;
  return (
    <div className="examchart">
      <div className="sectionhead">
        <div>
          <div className="eyebrow">DESEMPENHO NOS SIMULADOS</div>
          <h3>Acertos e evolução</h3>
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filtrar por tipo de simulado">{types.map((t) => <option key={t}>{t}</option>)}</select>
      </div>
      {!data.length ? <p className="mut">Registre simulados na aba Simulados para ver o gráfico de acertos e a evolução ao longo do tempo.</p> : <>
        <div className="chartscroll">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gráfico com ${data.length} simulado(s): barras mostram o número de acertos e a linha mostra o percentual de acerto`} className="chartsvg">
            {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={yc(t)} y2={yc(t)} className="gridline" /><text x={L - 8} y={yc(t) + 4} textAnchor="end" className="axislabel">{t}</text></g>)}
            {[0, 25, 50, 75, 100].map((p) => <text key={p} x={W - R + 8} y={yp(p) + 4} className="axislabel pct">{p}%</text>)}
            {data.map((e, i) => {
              const c = Number(e.correct), h = (c / topC) * ih;
              return (
                <g key={e.id || i}>
                  <title>{`${e.name} · ${fmtDM(e.date)} · ${c} acerto(s) de ${e.questions} · ${e.percent}%`}</title>
                  <rect x={x(i) - bw / 2} y={yc(c)} width={bw} height={Math.max(2, h)} rx="6" className="chartbar" />
                  <text x={x(i)} y={yc(c) - 6} textAnchor="middle" className="barvalue">{c}</text>
                  <text x={x(i)} y={H - B + 18} textAnchor="middle" className="axislabel">{fmtDM(e.date)}</text>
                  <text x={x(i)} y={H - B + 32} textAnchor="middle" className="axislabel sub">{e.type || (e.name || "").slice(0, 11)}</text>
                </g>
              );
            })}
            <path d={line} className="chartline" fill="none" />
            {data.map((e, i) => <circle key={"p" + (e.id || i)} cx={x(i)} cy={yp(Number(e.percent) || 0)} r="4" className="chartdot"><title>{`${e.percent}% em ${fmtDM(e.date)}`}</title></circle>)}
            <text x={L} y={12} className="axislabel unit">acertos</text>
            <text x={W - R} y={12} textAnchor="end" className="axislabel unit">% de acerto</text>
          </svg>
        </div>
        <div className="chartlegend"><span><i className="lgbar" />Nº de acertos</span><span><i className="lgline" />Evolução do % de acerto</span></div>
        <div className="chartsummary">
          <span>Último: <b>{last.correct} acertos</b> ({last.percent}%)</span>
          <span>Melhor: <b>{best.correct} acertos</b> ({fmtDM(best.date)})</span>
          {delta !== null && <span>Evolução: <b className={delta >= 0 ? "up" : "down"}>{delta >= 0 ? "+" : ""}{String(delta).replace(".", ",")} p.p.</b> desde o primeiro</span>}
        </div>
        {list.length > max && <p className="tiny">Exibindo os {max} simulados mais recentes de {list.length}.</p>}
      </>}
    </div>
  );
}
