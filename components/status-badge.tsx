import type { TicketStatus } from "@/lib/tickets";

const statusStyles: Record<TicketStatus, string> = {
  Open: "bg-blue-50 text-blue-700 ring-blue-200",
  "In progress": "bg-amber-50 text-amber-800 ring-amber-200",
  Closed: "bg-slate-100 text-slate-600 <ring-slate-100>"
};

type StatusBadgeProps = {
  status: TicketStatus;
};

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}
