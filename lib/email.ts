import nodemailer from "nodemailer";
import type { Ticket } from "./tickets";

type EmailConfig = {
  user: string;
  password: string;
  notifyEmail: string;
};

function getEmailConfig(): EmailConfig {
  const user = process.env.GMAIL_USER?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.trim();
  const notifyEmail = process.env.NOTIFY_EMAIL?.trim();

  const missing: string[] = [];
  if (!user) missing.push("GMAIL_USER");
  if (!password) missing.push("GMAIL_APP_PASSWORD");
  if (!notifyEmail) missing.push("NOTIFY_EMAIL");

  if (missing.length > 0) {
    // Only variable names are reported, never their values.
    throw new Error(
      `Missing email environment variables: ${missing.join(", ")}`,
    );
  }

  return {
    user: user as string,
    password: password as string,
    notifyEmail: notifyEmail as string,
  };
}

async function sendEmail(subject: string, text: string): Promise<void> {
  const { user, password, notifyEmail } = getEmailConfig();
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass: password,
    },
  });

  try {
    await transporter.sendMail({
      from: user,
      to: notifyEmail,
      subject,
      text,
    });
  } finally {
    transporter.close();
  }
}

export async function sendTicketRaisedEmail(
  ticket: Pick<Ticket, "id" | "title" | "priority" | "description">,
): Promise<void> {
  const text = [
    `Title: ${ticket.title}`,
    `Priority: ${ticket.priority}`,
    `Description: ${ticket.description.trim() || "(no description)"}`,
  ].join("\n");

  await sendEmail(`Ticket ${ticket.id} raised`, text);
}

export async function sendTicketAnsweredEmail(
  ticketId: number,
  replyBody: string,
): Promise<void> {
  await sendEmail(`Ticket ${ticketId} answered`, replyBody);
}

/**
 * Builds a log-safe reason for a failed email attempt. The app password is
 * never included; if it somehow appears in the message it is redacted.
 */
export function describeEmailError(error: unknown): string {
  let reason: string;

  if (error instanceof Error) {
    const details = error as Error & {
      code?: unknown;
      responseCode?: unknown;
    };
    const parts = [error.message];
    if (details.code !== undefined) {
      parts.push(`(code: ${String(details.code)})`);
    }
    if (details.responseCode !== undefined) {
      parts.push(`(responseCode: ${String(details.responseCode)})`);
    }
    reason = parts.filter(Boolean).join(" ");
  } else {
    reason = String(error);
  }

  const password = process.env.GMAIL_APP_PASSWORD?.trim();
  if (password) {
    reason = reason.split(password).join("[redacted]");
  }

  return reason;
}
