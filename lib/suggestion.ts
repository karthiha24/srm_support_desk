import type { TicketPriority } from "./tickets";

const ALLOWED_PRIORITIES: readonly TicketPriority[] = ["Low", "Medium", "High"];

export function checkSuggestion(data: unknown): TicketPriority | null {
  let priority: unknown;

  if (typeof data === "string") {
    priority = data;
  } else if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    priority = (data as { priority?: unknown }).priority;
  } else {
    return null;
  }

  if (
    typeof priority === "string" &&
    ALLOWED_PRIORITIES.includes(priority as TicketPriority)
  ) {
    return priority as TicketPriority;
  }

  return null;
}
