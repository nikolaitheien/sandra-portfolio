import { type SiteContent, SiteContentSchema } from "../content/schema";

export type DraftValidationResult =
  | { success: true; content: SiteContent }
  | { success: false; message: string };

export function validateDraft(content: SiteContent): DraftValidationResult {
  const result = SiteContentSchema.safeParse(content);

  if (result.success) {
    return { success: true, content: result.data };
  }

  const issue = result.error.issues[0];
  const field = issue?.path.length
    ? issue.path.map(String).join(" → ")
    : "Draft";

  return {
    success: false,
    message: issue ? `${field}: ${issue.message}` : "The draft is invalid.",
  };
}
