import type { Ticket, TicketStatus } from "./tickets";

export type StatusFilter = "All" | TicketStatus;

export function searchTickets(
  tickets: readonly Ticket[],
  search: string,
  status: StatusFilter = "All",
): Ticket[] {
  const query = search.trim().toLowerCase();

  return tickets.filter((ticket) => {
    const matchesTitle = ticket.title.toLowerCase().includes(query);
    const matchesStatus = status === "All" || ticket.status === status;
    return matchesTitle && matchesStatus;
  });
}
