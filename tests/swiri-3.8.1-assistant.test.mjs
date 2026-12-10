import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const edge=readFileSync(new URL("../supabase/functions/swiri-assistant/index.ts",import.meta.url),"utf8");
const ui=readFileSync(new URL("../swiri-assistant.js",import.meta.url),"utf8");
test("assistente exige autenticação e workspace",()=>{assert.match(edge,/Bearer /);assert.match(edge,/auth\.getUser/);assert.match(edge,/workspace não autorizado|Workspace não autorizado/);});
test("Gemini secret não aparece no frontend",()=>{assert.match(edge,/GEMINI_API_KEY/);assert.doesNotMatch(ui,/GEMINI_API_KEY|AIza[0-9A-Za-z_-]{20,}/);});
test("somente leitura e sem execução de ações",()=>{assert.match(edge,/read_only:true/);assert.match(edge,/Não.*execute|nunca afirme que executou/i);assert.doesNotMatch(edge,/\.insert\(|\.update\(|\.delete\(/);});
test("UI chama somente endpoint SWIRI",()=>{assert.match(ui,/functions\/v1\/swiri-assistant/);assert.match(ui,/storageKey:"swiri-auth-v1"/);});

test("modelo Gemini configurado é o modelo estável 3.8 Flash",()=>{assert.ok(edge.includes('gemini-3.8-flash'));assert.ok(!edge.includes('gemini-2.5-flash'));});
test("consultas do assistente usam colunas explícitas",()=>{assert.ok(edge.includes("select(cfg.select)"));assert.ok(edge.includes(".limit(10)"));assert.ok(!edge.includes('.select("*")'));});
test("limite da mensagem é validado antes da sanitização",()=>{assert.ok(edge.includes('rawMessage.length>4000'));});
