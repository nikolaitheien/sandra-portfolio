export type SaveStatusKind = "loading" | "saved" | "dirty" | "saving" | "error";

export interface SaveStatus {
  kind: SaveStatusKind;
  message: string;
  canRefresh: boolean;
}
