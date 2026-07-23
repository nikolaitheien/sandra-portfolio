import type { ContactFormInput } from "./contactForm";

export async function notifyContactSubmission(
  webhookUrl: string,
  data: ContactFormInput,
) {
  const response = await fetch(`${webhookUrl}?wait=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [
        {
          title: "New contact form submission",
          color: 0xfbbf24,
          fields: [
            { name: "Name", value: data.name, inline: true },
            { name: "Phone", value: data.phone, inline: true },
            { name: "Email", value: data.email, inline: true },
          ],
          description: data.description,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to post Discord webhook message: ${response.status} ${await response.text()}`,
    );
  }
}
