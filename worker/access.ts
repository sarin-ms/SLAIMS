import type { Lab, Role, Session } from "../shared/contracts";

export type WorkerEnv = {
  Bindings: { DB: D1Database };
  Variables: { session: Session };
};

const capabilities: Record<Role, readonly ("inventory" | "labels")[]> = {
  faculty: ["inventory"],
  lab_in_charge: ["inventory"],
  storekeeper: ["inventory", "labels"],
  administrator: [],
  principal: [],
  purchase_officer: [],
  auditor: [],
  technician: [],
  head_of_department: [],
  inspector: [],
  committee_member: [],
  finance_delegate: [],
};

export type Actor = Omit<Session, "labs">;

export async function loadSession(
  db: D1Database,
  actor: Actor,
): Promise<Session> {
  const { results } = await db
    .prepare(
      `
    SELECT l.id, l.name, d.name AS department, g.role
    FROM role_grants g
    JOIN labs l ON l.college_id = g.college_id AND l.id = g.lab_id
    JOIN departments d ON d.college_id = l.college_id AND d.id = l.department_id
    WHERE g.college_id = ? AND g.user_id = ? AND g.revoked_at IS NULL
      AND g.starts_at <= unixepoch() AND g.expires_at > unixepoch()
    ORDER BY l.id DESC, g.role
  `,
    )
    .bind(actor.college.id, actor.user.id)
    .all<Omit<Lab, "canPreviewLabels">>();

  const labs = new Map<string, Lab>();
  for (const row of results) {
    const allowed = capabilities[row.role];
    if (!allowed?.includes("inventory")) continue;
    const canPreviewLabels = allowed.includes("labels");
    if (canPreviewLabels || !labs.has(row.id))
      labs.set(row.id, { ...row, canPreviewLabels });
  }
  return { ...actor, labs: [...labs.values()] };
}
