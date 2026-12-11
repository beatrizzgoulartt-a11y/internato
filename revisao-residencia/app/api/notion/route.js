// Proxy server-side para a API do Notion (evita CORS e esconde o token do navegador do Notion).
import { NextResponse } from "next/server";
const BASE = "https://api.notion.com/v1";

async function nf(token, path, method = "GET", body) {
  const r = await fetch(BASE + path, {
    method, cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.message || r.statusText);
  return j;
}

export async function POST(req) {
  try {
    const { action, config = {}, ...a } = await req.json();
    const token = process.env.NOTION_TOKEN || config.token;
    const raw = process.env.NOTION_DATABASE_ID || config.databaseId || "";
    const db = (raw.replace(/-/g, "").match(/[0-9a-f]{32}/i) || [""])[0]; // aceita ID ou URL
    if (!token || !db) throw new Error("Informe o token e o Database ID na aba Configurar.");

    if (action === "list") {
      const schema = await nf(token, `/databases/${db}`);
      const types = Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, v.type]));
      const pages = []; let cursor;
      do { // paginação: o Notion devolve 100 por vez
        const r = await nf(token, `/databases/${db}/query`, "POST", { page_size: 100, start_cursor: cursor });
        pages.push(...r.results); cursor = r.has_more ? r.next_cursor : undefined;
      } while (cursor);
      return NextResponse.json({ pages, types });
    }
    if (action === "update") return NextResponse.json(await nf(token, `/pages/${a.pageId}`, "PATCH", { properties: a.properties }));
    if (action === "create") return NextResponse.json(await nf(token, "/pages", "POST", { parent: { database_id: db }, properties: a.properties }));
    if (action === "blocks") return NextResponse.json(await nf(token, `/blocks/${a.pageId}/children?page_size=100`));
    throw new Error("Ação inválida");
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
