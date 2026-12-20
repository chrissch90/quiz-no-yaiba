// Quiz no Yaiba · Push „Du bist dran“
// Wird von der Datenbank (Trigger auf qny.duels) aufgerufen, sobald sich der Zug ändert oder ein Duell endet.
// Braucht das Geheimnis FCM_SERVICE_ACCOUNT (Firebase → Projekteinstellungen → Dienstkonten → neuer privater Schlüssel).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SB = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

function b64url(data: ArrayBuffer | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = ""; bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
let cached: { token: string; exp: number } | null = null;
// Beim Einfügen am Handy werden aus "\n" im Schlüssel oft echte Zeilenumbrüche – die werden hier repariert.
function parseKey(raw: string) {
  try { return JSON.parse(raw); } catch (_) { /* weiter unten reparieren */ }
  let out = "", inStr = false, esc = false;
  for (const ch of raw.trim()) {
    if (inStr) {
      if (esc) { esc = false; out += ch; continue; }
      if (ch === "\\") { esc = true; out += ch; continue; }
      if (ch === '"') { inStr = false; out += ch; continue; }
      if (ch === "\n") { out += "\\n"; continue; }
      if (ch === "\r") continue;
      if (ch === "\t") { out += "\\t"; continue; }
      out += ch;
    } else { if (ch === '"') inStr = true; out += ch; }
  }
  return JSON.parse(out);
}

async function accessToken(sa: { client_email: string; private_key: string }) {
  if (cached && cached.exp > Date.now() + 60000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64url(sig)}` }) });
  const j = await r.json();
  if (!j.access_token) throw new Error("token: " + JSON.stringify(j));
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}
async function send(sa: any, token: string, title: string, body: string, duel: string) {
  const at = await accessToken(sa);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST", headers: { Authorization: `Bearer ${at}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: { title, body }, data: { duel }, android: { priority: "high", notification: { sound: "default", tag: "duel-" + duel } } } }),
  });
  return r.ok ? r.status : `${r.status} ${(await r.text()).slice(0, 200)}`;
}
const turnOf = (r: any[]) => { for (let i = 0; i < 6; i++) { const o = r[i], ch = i % 2 === 0 ? 1 : 2, ot = 3 - ch;
  if (!o.cat) return ch; if ((o["a" + ch] || []).length < 3) return ch; if ((o["a" + ot] || []).length < 3) return ot; } return 0; };
const score = (r: any[], s: number) => r.reduce((n, o) => n + (o["a" + s] || []).filter((a: any) => a.ok).length, 0);

Deno.serve(async (req) => {
  try {
    const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
    if (!raw) return new Response("no FCM_SERVICE_ACCOUNT", { status: 200 });
    const sa = parseKey(raw);
    const { duel } = await req.json();
    const { data: info } = await SB.rpc("qny_push_info", { p_duel: duel });
    const d = info?.duel, ps = info?.players;
    if (!d) return new Response("no duel", { status: 200 });
    if (Date.now() - Date.parse(d.updated_at) > 120000) return new Response("stale", { status: 200 });
    const P1 = ps?.find((p: any) => p.id === d.p1), P2 = ps?.find((p: any) => p.id === d.p2);
    const sent: (number | string)[] = [];
    if (d.status === "active") {
      const t = turnOf(d.rounds), who = t === 1 ? P1 : P2, other = t === 1 ? P2 : P1;
      const r = d.rounds.findIndex((o: any) => !(o.cat && (o.a1 || []).length >= 3 && (o.a2 || []).length >= 3));
      if (who?.push_token) sent.push(await send(sa, who.push_token, "⚔ Du bist dran!", `${other?.name ?? "Dein Gegner"} hat gespielt – Runde ${r + 1} von 6 wartet auf dich.`, d.id));
    } else {
      const s1 = score(d.rounds, 1), s2 = score(d.rounds, 2);
      for (const [me, op, ms, os, side] of [[P1, P2, s1, s2, 1], [P2, P1, s2, s1, 2]] as any[]) {
        if (!me?.push_token) continue;
        const win = d.forfeit ? d.forfeit !== side : ms > os, draw = !d.forfeit && ms === os;
        sent.push(await send(sa, me.push_token, win ? "🏆 Duell gewonnen!" : draw ? "Duell unentschieden" : "Duell beendet",
          `Gegen ${op?.name ?? "deinen Gegner"}: ${ms} – ${os}${d.forfeit ? " (Zeit abgelaufen)" : ""}`, d.id));
      }
    }
    return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response("error: " + (e as Error).message, { status: 200 });
  }
});
