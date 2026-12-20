import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Persona } from "../shared/contracts";
import type { Actor, WorkerEnv } from "./access";

type RequestContext = Context<WorkerEnv>;

const subjects: Record<Persona, string> = {
  faculty: "faculty",
  stores: "storekeeper",
  labLead: "lab-lead",
};

export async function isSyntheticLocal(c: RequestContext) {
  const { hostname } = new URL(c.req.url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return false;
  const demo = await c.env.DB.prepare(
    `
    SELECT id FROM colleges WHERE id = 'demo' AND synthetic = 1
      AND NOT EXISTS (SELECT 1 FROM colleges WHERE synthetic = 0)
  `,
  ).first();
  return demo !== null;
}

const cookie = "slaims_demo";
const lifetime = 60 * 60;

async function tokenHash(token: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function currentTokenHash(c: RequestContext) {
  const token = getCookie(c, cookie);
  return token ? tokenHash(token) : null;
}

export async function demoActor(
  c: RequestContext,
  choice?: Persona,
): Promise<Actor | null> {
  const key = choice ? subjects[choice] : await currentTokenHash(c);
  if (!key) return null;
  const selector = choice
    ? "u.subject = ?"
    : "u.id = (SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > unixepoch())";
  const row = await c.env.DB.prepare(
    `
    SELECT u.id, u.subject, u.name, u.college_id, c.name AS college_name
    FROM users u JOIN colleges c ON u.college_id = c.id
    WHERE c.id = 'demo' AND c.synthetic = 1 AND u.issuer = 'local-demo'
      AND u.active = 1 AND ${selector}
  `,
  )
    .bind(key)
    .first<{
      id: string;
      subject: string;
      name: string;
      college_id: string;
      college_name: string;
    }>();
  if (!row) return null;
  const persona = (Object.keys(subjects) as Persona[]).find(
    (p) => subjects[p] === row.subject,
  );
  if (!persona) return null;
  return {
    persona,
    user: { id: row.id, name: row.name },
    college: { id: row.college_id, name: row.college_name },
  };
}

export async function rotateSession(c: RequestContext, actor?: Actor) {
  const db = c.env.DB;
  const invalidate = db
    .prepare(
      "DELETE FROM sessions WHERE token_hash = ? OR expires_at <= unixepoch()",
    )
    .bind(await currentTokenHash(c));
  if (!actor) {
    await invalidate.run();
    deleteCookie(c, cookie, { path: "/api" });
    return;
  }
  const token = crypto.randomUUID() + crypto.randomUUID();
  await db.batch([
    invalidate,
    db
      .prepare(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, unixepoch() + ?)",
      )
      .bind(await tokenHash(token), actor.user.id, lifetime),
  ]);
  setCookie(c, cookie, token, {
    maxAge: lifetime,
    path: "/api",
    httpOnly: true,
    sameSite: "Strict",
    secure: new URL(c.req.url).protocol === "https:",
  });
}
