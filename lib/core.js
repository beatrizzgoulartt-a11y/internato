// ===== Núcleo: SM-2, parser do cronograma e helpers de propriedades do Notion =====

export const DEFAULT_MAP = {
  title: "Assunto", area: "Grande Área", week: "Semana", status: "Status",
  last: "Último Estudo", next: "Próxima Revisão",
  reps: "Repetições", interval: "Intervalo (dias)", ease: "Ease Factor",
};
const DEFAULT_TYPE = { title: "title", area: "select", week: "select", status: "status",
  last: "date", next: "date", reps: "number", interval: "number", ease: "number" };

// ---- Datas (locais, formato YYYY-MM-DD) ----
export const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };

// ---- SM-2 (regras do seu briefing) ----
// card: { reps, interval, ease }  |  grade: "again" | "hard" | "good" | "easy"
export function sm2({ reps = 0, interval = 0, ease = 2.5 }, grade) {
  const clamp = (e) => Math.max(1.3, +e.toFixed(2));
  const good = () => (reps === 0 ? 1 : reps === 1 ? 6 : Math.round(interval * ease));
  switch (grade) {
    case "again": return { reps: 0, interval: 1, ease: clamp(ease - 0.2) };
    case "hard":  return { reps, interval: Math.max(1, Math.round(interval * 1.2)), ease: clamp(ease - 0.15) };
    case "good":  return { reps: reps + 1, interval: good(), ease };
    case "easy": {
      let i = Math.round(good() * 1.3);
      if (reps === 0) i = Math.max(4, i); // mínimo de 4 dias no primeiro estudo
      return { reps: reps + 1, interval: i, ease: clamp(ease + 0.15) };
    }
  }
}

// ---- Parser do texto em lote (Semana > Área > Temas) ----
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[*#:_]/g, "").trim();
const AREAS = { clinica: "Clínica", "clinica medica": "Clínica", cirurgia: "Cirurgia", go: "GO",
  "ginecologia e obstetricia": "GO", "ginecologia/obstetricia": "GO", pediatria: "Pediatria",
  preventiva: "Preventiva", "medicina preventiva": "Preventiva" };
const IGNORE = /n[aã]o h[aá] (temas|registros)/i;

export function parseSchedule(text) {
  const out = []; let week = null, area = null;
  for (const raw of String(text || "").split(/\r?\n/)) {
    let line = raw.trim().replace(/^[-•*\s]+/, "").replace(/\*\*/g, "");
    if (!line) continue;
    const w = norm(line).match(/^semana\s*(\d+)/);
    if (w) { week = "Semana " + w[1].padStart(2, "0"); area = null; continue; }
    if (IGNORE.test(line) || /^dever de casa/i.test(line) || /^observa[cç][aã]o:/i.test(line)) continue;

    // Formato completo: Área [normal|bonus|homework]: título(s).
    const typed = line.match(/^([^:[\]]+)\s*\[(normal|bonus|homework)\]\s*:\s*(.*)$/i);
    if (typed && AREAS[norm(typed[1])]) {
      const typedArea = AREAS[norm(typed[1])];
      const kind = typed[2].toLowerCase();
      const titles = kind === "bonus" ? typed[3].split(";") : [typed[3]];
      for (const rawTitle of titles) {
        const title = rawTitle.trim().replace(/\.+$/, "").trim();
        if (title && !/^n[aã]o h[aá]$/i.test(title)) out.push({ title, area: typedArea, week, classType: kind === "normal" ? "Aula normal" : kind === "bonus" ? "Aula bônus" : "Dever de casa" });
      }
      area = typedArea;
      continue;
    }

    // Compatibilidade com o formato antigo de importação Área: tema; tema.
    const m = line.match(/^([^:—]{1,40}?)\s*[:—]\s*(.*)$/);
    if (m && AREAS[norm(m[1])]) { area = AREAS[norm(m[1])]; line = m[2]; }
    else if (AREAS[norm(line)]) { area = AREAS[norm(line)]; continue; }
    line = line.replace(/\.?\s*dever de casa\s*:.*$/i, "");
    for (let t of line.split(";")) {
      t = t.trim().replace(/^[-•*\d.)\s]+(?=[A-Za-zÀ-ú])/, "").replace(/\.+$/, "").trim();
      if (t && !IGNORE.test(t) && week && area) out.push({ title: t, area, week, classType: "Aula bônus" });
    }
  }
  return out;
}

// ---- Leitura/escrita de propriedades do Notion ----
const txt = (a) => (a || []).map((t) => t.plain_text).join("");
export function readProp(p) {
  if (!p) return null;
  const v = p[p.type];
  switch (p.type) {
    case "title": case "rich_text": return txt(v);
    case "select": case "status": return v?.name ?? null;
    case "date": return v?.start?.slice(0, 10) ?? null;
    default: return v;
  }
}
function writeProp(type, v) {
  switch (type) {
    case "title": return { title: [{ text: { content: v } }] };
    case "rich_text": return { rich_text: [{ text: { content: String(v) } }] };
    case "select": return { select: { name: v } };
    case "status": return { status: { name: v } };
    case "date": return { date: { start: v } };
    default: return { number: v };
  }
}
// Converte uma página do Notion em um "card" simples
export function toCard(page, m) {
  const g = (k) => readProp(page.properties[m[k]]);
  const wk = g("week");
  return {
    id: page.id, url: page.url, title: g("title") || "(sem título)", area: g("area") || "—",
    week: typeof wk === "number" ? "Semana " + String(wk).padStart(2, "0") : wk || "—",
    status: g("status") || "A Estudar", last: g("last"), next: g("next"),
    reps: g("reps") || 0, interval: g("interval") || 0, ease: g("ease") || 2.5,
  };
}
// Monta o objeto "properties" respeitando o tipo real de cada coluna
export function buildProps(m, types, vals) {
  const o = {};
  for (const k in vals) {
    const t = types[m[k]] || DEFAULT_TYPE[k];
    let v = vals[k];
    if (k === "week" && t === "number") v = parseInt(String(v).replace(/\D/g, ""), 10);
    o[m[k]] = writeProp(t, v);
  }
  return o;
}
