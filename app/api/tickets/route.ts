import { NextResponse } from "next/server";
import {
  describeEmailError,
  sendTicketRaisedEmail,
} from "@/lib/email";
import type { Ticket, TicketPriority } from "@/lib/tickets";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
  TICKET_COLUMNS,
} from "./supabase";

export const dynamic = "force-dynamic";

const PRIORITIES: readonly TicketPriority[] = ["Low", "Medium", "High"];

export async function GET() {
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tickets")
      .select(TICKET_COLUMNS)
      .order("id", { ascending: true });

    if (error) {
      console.error("Failed to load tickets:", error.message, error.code);
      return NextResponse.json(
        { error: "Could not load tickets. Please try again." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json((data ?? []) as Ticket[], {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to load tickets:", error);
    return NextResponse.json(
      { error: "Could not load tickets. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch (error) {
    console.error("Failed to read new ticket request:", error);
    return NextResponse.json(
      { error: "Could not create the ticket. Please try again." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const { title, description, priority } = (body ?? {}) as {
    title?: unknown;
    description?: unknown;
    priority?: unknown;
  };

  if (typeof title !== "string" || title.trim() === "") {
    return NextResponse.json(
      { error: "Please enter a title" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (
    typeof priority !== "string" ||
    !PRIORITIES.includes(priority as TicketPriority)
  ) {
    return NextResponse.json(
      { error: "Please choose a valid priority." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tickets")
      .insert({
        title: title.trim(),
        description: typeof description === "string" ? description.trim() : "",
        priority,
        status: "Open",
      })
      .select(TICKET_COLUMNS)
      .single();

    if (error) {
      console.error("Failed to create ticket:", error.message, error.code);
      return NextResponse.json(
        { error: "Could not create the ticket. Please try again." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const ticket = data as Ticket;

    // The ticket is already saved; an email failure must not undo that.
    try {
      await sendTicketRaisedEmail(ticket);
    } catch (emailError) {
      console.error(
        `Failed to send raised email for ticket ${ticket.id}:`,
        describeEmailError(emailError),
      );
    }

    return NextResponse.json(ticket, {
      status: 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to create ticket:", error);
    return NextResponse.json(
      { error: "Could not create the ticket. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
