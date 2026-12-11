// ===== Tempo de estudo: funções puras (sem React) =====
// Armazenamento (localStorage, chaves novas — não alteram nenhuma chave antiga):
//   studyTime       -> [{ id, date:"YYYY-MM-DD", seconds, start, end, week, label, source }]
//   studyTimerState -> { running:boolean, startedAt:number|null, acc:number }
//   studyGoalMin    -> meta diária opcional, em minutos (0 = sem meta)
import { iso, addDays } from "./core";

export const TIME_KEY = "studyTime";
export const TIMER_KEY = "studyTimerState";
export const GOAL_KEY = "studyGoalMin";
export const EMPTY_TIMER = { running: false, startedAt: null, acc: 0 };

const pad = (n) => String(n).padStart(2, "0");

// Divide um intervalo [startMs, endMs] por dia local (caso o cronômetro atravesse a meia-noite).
export function splitByDay(startMs, endMs) {
  const out = [];
  let cur = startMs;
  while (cur < endMs) {
    const d = new Date(cur);
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const stop = Math.min(next, endMs);
    const seconds = Math.round((stop - cur) / 1000);
    if (seconds > 0) out.push({ date: iso(d), seconds, start: cur, end: stop });
    cur = stop;
  }
  return out;
}

// Segundos decorridos no cronômetro (acumulado + trecho em andamento).
export function timerSeconds(state, nowMs) {
  const acc = Number(state?.acc) || 0;
  if (state?.running && state.startedAt) return acc + Math.max(0, Math.floor((nowMs - state.startedAt) / 1000));
  return acc;
}

// Total por data (YYYY-MM-DD). Inclui o trecho em andamento, se houver.
export function totalsByDate(sessions, timerState, nowMs) {
  const map = {};
  for (const s of sessions || []) map[s.date] = (map[s.date] || 0) + (Number(s.seconds) || 0);
  if (timerState?.running && timerState.startedAt) {
    for (const p of splitByDay(timerState.startedAt, nowMs)) map[p.date] = (map[p.date] || 0) + p.seconds;
  }
  return map;
}

// Segunda-feira da semana de uma data.
export const mondayOf = (date) => addDays(date, -((new Date(date + "T12:00:00").getDay() + 6) % 7));
export const weekDatesOf = (date) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i));

export const sumDates = (totals, dates) => dates.reduce((s, d) => s + (totals[d] || 0), 0);

// Semanas (segunda a domingo) que possuem registros + a semana atual, da mais recente para a mais antiga.
export function weeksWithData(totals, currentDate) {
  const set = new Set([mondayOf(currentDate)]);
  Object.keys(totals).forEach((d) => { if (totals[d] > 0) set.add(mondayOf(d)); });
  return [...set].sort((a, b) => b.localeCompare(a));
}

// Totais por semana do cronograma (as sessões podem ser vinculadas a "Semana NN").
export function totalsByScheduleWeek(sessions) {
  const map = {};
  for (const s of sessions || []) if (s.week) map[s.week] = (map[s.week] || 0) + (Number(s.seconds) || 0);
  return map;
}

// 3725 -> "01:02:05"
export function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
// 3725 -> "1h02" | 0 -> "—" | 30 -> "<1min" | 2700 -> "45min"
export function fmtHM(sec, empty = "—") {
  const s = Math.max(0, Math.floor(sec));
  if (!s) return empty;
  if (s < 60) return "<1min";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h${pad(m)}` : `${m}min`;
}
// Horas decimais com vírgula: 5400 -> "1,5 h"
export const fmtHours = (sec) => `${(sec / 3600).toFixed(1).replace(".", ",")} h`;

export const parseMinutes = (v) => {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 60) : 0;
};

// Valida/normaliza o que vem do localStorage (nunca quebra a página por dado corrompido).
export const cleanSessions = (raw) =>
  Array.isArray(raw)
    ? raw.filter((s) => s && typeof s.date === "string" && Number(s.seconds) > 0).map((s) => ({ ...s, seconds: Number(s.seconds) }))
    : [];
export const cleanTimer = (raw) =>
  raw && typeof raw === "object"
    ? { running: !!raw.running && Number(raw.startedAt) > 0, startedAt: raw.running ? Number(raw.startedAt) || null : null, acc: Math.max(0, Number(raw.acc) || 0) }
    : EMPTY_TIMER;
