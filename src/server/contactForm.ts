import { z } from "astro/zod";

export const CONTACT_FORM_LIMITS = {
  name: 200,
  phone: 30,
  email: 254,
  // Kept under Discord's 4096-character embed description limit.
  description: 4_000,
} as const;

export const ContactFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter your name.")
      .max(CONTACT_FORM_LIMITS.name),
    phone: z
      .string()
      .trim()
      .min(1, "Enter a phone number.")
      .max(CONTACT_FORM_LIMITS.phone)
      .regex(/^[0-9+()\-.\s]+$/, "Enter a valid phone number."),
    email: z
      .email("Enter a valid email address.")
      .max(CONTACT_FORM_LIMITS.email),
    description: z
      .string()
      .trim()
      .min(1, "Tell us a bit about your inquiry.")
      .max(CONTACT_FORM_LIMITS.description),
  })
  .strict();

export type ContactFormInput = z.infer<typeof ContactFormSchema>;

export const CONTACT_FORM_FIELDS = [
  "name",
  "phone",
  "email",
  "description",
] as const;

export type ContactFormField = (typeof CONTACT_FORM_FIELDS)[number];

export function isContactFormField(value: unknown): value is ContactFormField {
  return (
    typeof value === "string" &&
    (CONTACT_FORM_FIELDS as readonly string[]).includes(value)
  );
}
