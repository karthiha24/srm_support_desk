import { NextResponse } from "next/server";
import type { Ticket } from "@/lib/tickets";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
  TICKET_COLUMNS,
} from "../supabase";

export const dynamic = "force-dynamic";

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
