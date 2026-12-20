import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { demoSessionInput, labelParams, labParams } from "../shared/contracts";
import type { Asset, Inventory, LabelPreview } from "../shared/contracts";
import { loadSession, type WorkerEnv } from "./access";
import { demoActor, isSyntheticLocal, rotateSession } from "./demo";

const app = new Hono<WorkerEnv>();
const localBuild = import.meta.env.DEV && __SLAIMS_LOCAL_DEMO__;

app.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  await next();
});
app.notFound((c) => c.json({ error: "Not found." }, 404));
app.onError((cause, c) => {
  console.error("SLAIMS request failed", cause.name);
  return c.json({ error: "Service unavailable. Try again." }, 503);
});

app.get("/api/health", async (c) =>
  c.json({ ok: true, demo: localBuild && (await isSyntheticLocal(c)) }),
);

if (localBuild) {
  app.use("/api/demo/session", async (c, next) => {
    if (!(await isSyntheticLocal(c))) return c.notFound();
    if (c.req.header("Origin") !== new URL(c.req.url).origin) {
      return c.json({ error: "Use the local app to change sessions." }, 403);
    }
    await next();
  });
  app.post("/api/demo/session", async (c) => {
    if (
      c.req.header("Content-Type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
    ) {
      return c.json({ error: "Expected JSON." }, 415);
    }
    const input = demoSessionInput.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!input.success)
      return c.json({ error: "Choose a demo identity." }, 422);
    const actor = await demoActor(c, input.data.persona);
    if (!actor) return c.json({ error: "Demo identity unavailable." }, 403);
    const session = await loadSession(c.env.DB, actor);
    if (!session.labs.length)
      return c.json({ error: "No active lab assignment." }, 403);
    await rotateSession(c, actor);
    return c.json(session);
  });
  app.delete("/api/demo/session", async (c) => {
    await rotateSession(c);
    return c.body(null, 204);
  });
}

const requireSession = createMiddleware<WorkerEnv>(async (c, next) => {
  const actor =
    localBuild && (await isSyntheticLocal(c)) ? await demoActor(c) : null;
  if (!actor) return c.json({ error: "Sign in to continue." }, 401);
  const session = await loadSession(c.env.DB, actor);
  if (!session.labs.length)
    return c.json({ error: "No active lab assignment." }, 403);
  if (new URL(c.req.url).search)
    return c.json({ error: "Unexpected query parameters." }, 422);
  c.set("session", session);
  await next();
});

app.get("/api/session", requireSession, (c) => c.json(c.get("session")));

app.get("/api/labs/:labId/inventory", requireSession, async (c) => {
  const params = labParams.safeParse(c.req.param());
  if (!params.success) return c.json({ error: "Invalid lab identifier." }, 422);
  const session = c.get("session");
  const lab = session.labs.find((l) => l.id === params.data.labId);
  if (!lab) return c.json({ error: "Outside your lab assignment." }, 403);
  const { results } = await c.env.DB.prepare(
    `
    SELECT a.id, a.tag, a.name, a.model, a.kind, a.condition, p.name AS location
    FROM assets a
    JOIN locations p ON p.id = a.location_id AND p.college_id = a.college_id AND p.lab_id = a.lab_id
    WHERE a.college_id = ? AND a.lab_id = ? ORDER BY a.id
  `,
  )
    .bind(session.college.id, lab.id)
    .all<Asset>();
  return c.json({ labId: lab.id, assets: results } satisfies Inventory);
});

app.get("/api/labs/:labId/labels/:assetId", requireSession, async (c) => {
  const params = labelParams.safeParse(c.req.param());
  if (!params.success)
    return c.json({ error: "Invalid lab or asset identifier." }, 422);
  const session = c.get("session");
  const lab = session.labs.find((l) => l.id === params.data.labId);
  if (!lab?.canPreviewLabels)
    return c.json({ error: "Label preview is restricted." }, 403);
  const asset = await c.env.DB.prepare(
    `
    SELECT id, tag, name, model FROM assets
    WHERE college_id = ? AND lab_id = ? AND id = ?
  `,
  )
    .bind(session.college.id, lab.id, params.data.assetId)
    .first<LabelPreview["asset"]>();
  if (!asset) return c.notFound();
  return c.json({ labId: lab.id, asset } satisfies LabelPreview);
});

export default app;
