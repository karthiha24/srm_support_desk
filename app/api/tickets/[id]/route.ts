import { NextResponse } from "next/server";
import type { Ticket, TicketPriority, TicketStatus } from "@/lib/tickets";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
  TICKET_COLUMNS,
} from "../supabase";

export const dynamic = "force-dynamic";

const STATUSES: readonly TicketStatus[] = ["Open", "In progress", "Closed"];
const PRIORITIES: readonly TicketPriority[] = ["Low", "Medium", "High"];

type TicketUpdate = {
  status?: TicketStatus;
  priority?: TicketPriority;
  assigned_to?: number | null;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: NO_STORE_HEADERS },
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ticketId = Number(id);

  if (!/^\d+$/.test(id) || !Number.isSafeInteger(ticketId)) {
    return errorResponse("Ticket not found", 404);
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tickets")
      .select(TICKET_COLUMNS)
      .eq("id", ticketId)
      .maybeSingle();

    if (error) {
      console.error(`Failed to load ticket ${id}:`, error.message, error.code);
      return errorResponse("Could not load this ticket. Please try again.", 500);
    }

    if (!data) {
      return errorResponse("Ticket not found", 404);
    }

    return NextResponse.json(data as Ticket, {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error(`Failed to load ticket ${id}:`, error);
    return errorResponse("Could not load this ticket. Please try again.", 500);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ticketId = Number(id);

  if (!/^\d+$/.test(id) || !Number.isSafeInteger(ticketId)) {
    return errorResponse("Ticket not found", 404);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch (error) {
    console.error(`Failed to read ticket update request for ${id}:`, error);
    return errorResponse("Could not save the ticket. Please try again.", 400);
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return errorResponse("Please choose valid ticket values.", 400);
  }

  const { status, priority, assigned_to } = payload as {
    status?: unknown;
    priority?: unknown;
    assigned_to?: unknown;
  };

  const update: TicketUpdate = {};
  let assignedUserId: number | null | undefined;

  if (status !== undefined) {
    if (
      typeof status !== "string" ||
      !STATUSES.includes(status as TicketStatus)
    ) {
      return errorResponse("Please choose a valid status.", 400);
    }
    update.status = status as TicketStatus;
  }

  if (priority !== undefined) {
    if (
      typeof priority !== "string" ||
      !PRIORITIES.includes(priority as TicketPriority)
    ) {
      return errorResponse("Please choose a valid priority.", 400);
    }
    update.priority = priority as TicketPriority;
  }

  if (assigned_to !== undefined) {
    if (assigned_to === null) {
      assignedUserId = null;
      update.assigned_to = null;
    } else if (
      typeof assigned_to === "number" &&
      Number.isSafeInteger(assigned_to) &&
      assigned_to > 0
    ) {
      assignedUserId = assigned_to;
    } else {
      return errorResponse("Please choose a valid person.", 400);
    }
  }

  if (
    update.status === undefined &&
    update.priority === undefined &&
    assignedUserId === undefined
  ) {
    return errorResponse("Please choose a value to update.", 400);
  }

  try {
    const supabase = createSupabaseServerClient();

    if (typeof assignedUserId === "number") {
      const { data: user, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("id", assignedUserId)
        .maybeSingle();

      if (userError) {
        console.error(
          `Failed to check user for ticket ${id}:`,
          userError.message,
          userError.code,
        );
        return errorResponse(
          "Could not save the ticket. Please try again.",
          500,
        );
      }

      if (!user) {
        return errorResponse("Please choose a valid person.", 400);
      }

      update.assigned_to = assignedUserId;
    }

    const { data, error } = await supabase
      .from("tickets")
      .update(update)
      .eq("id", ticketId)
      .select(TICKET_COLUMNS)
      .maybeSingle();

    if (error) {
      if (error.code === "23503") {
        return errorResponse("Please choose a valid person.", 400);
      }

      console.error(
        `Failed to update ticket ${id}:`,
        error.message,
        error.code,
      );
      return errorResponse("Could not save the ticket. Please try again.", 500);
    }

    if (!data) {
      return errorResponse("Ticket not found", 404);
    }

    return NextResponse.json(data as Ticket, {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error(`Failed to update ticket ${id}:`, error);
    return errorResponse("Could not save the ticket. Please try again.", 500);
  }
}
