import { z } from "zod";

export const demoSessionInput = z
  .object({
    persona: z.enum(["faculty", "stores", "labLead"]),
  })
  .strict();

const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
export const labParams = z.object({ labId: identifier });
export const labelParams = labParams.extend({ assetId: identifier });

export type Persona = z.infer<typeof demoSessionInput>["persona"];
export type Role =
  | "administrator"
  | "principal"
  | "lab_in_charge"
  | "storekeeper"
  | "purchase_officer"
  | "auditor"
  | "faculty"
  | "technician"
  | "head_of_department"
  | "inspector"
  | "committee_member"
  | "finance_delegate";

export interface Lab {
  id: string;
  name: string;
  department: string;
  role: Role;
  canPreviewLabels: boolean;
}

export interface Session {
  persona: Persona;
  user: { id: string; name: string };
  college: { id: string; name: string };
  labs: Lab[];
}

export type Condition = "working" | "in_repair" | "faulty";
export type AssetKind =
  "scope" | "meter" | "microscope" | "pc" | "supply" | "printer" | "board";

export interface Asset {
  id: string;
  tag: string;
  name: string;
  model: string;
  kind: AssetKind;
  condition: Condition;
  location: string;
}

export interface Inventory {
  labId: string;
  assets: Asset[];
}

export interface LabelPreview {
  labId: string;
  asset: Pick<Asset, "id" | "tag" | "name" | "model">;
}
