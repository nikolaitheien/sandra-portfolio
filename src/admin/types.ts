export type SaveStatusKind = "loading" | "saved" | "dirty" | "saving" | "error";

export type AdminPage = "home" | "tracks" | "contact";

export interface SaveStatus {
  kind: SaveStatusKind;
  message: string;
  canUpdatePreview: boolean;
}
