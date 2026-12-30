import { NextResponse } from "next/server";
import {
  describeEmailError,
  sendTicketAnsweredEmail,
} from "@/lib/email";
import type { Reply } from "@/lib/tickets";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
  REPLY_COLUMNS,
} from "../../supabase";

export const dynamic = "force-dynamic";

const EMAIL_WARNING =
  "Reply saved, but the email notification could not be sent.";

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
      .from("replies")
      .select(REPLY_COLUMNS)
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error(
        `Failed to load replies for ticket ${id}:`,
        error.message,
        error.code,
      );
      return errorResponse("Could not load replies. Please try again.", 500);
    }

    return NextResponse.json((data ?? []) as Reply[], {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error(`Failed to load replies for ticket ${id}:`, error);
    return errorResponse("Could not load replies. Please try again.", 500);
  }
}

export async function POST(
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
    console.error(`Failed to read reply request for ticket ${id}:`, error);
    return errorResponse("Could not add the reply. Please try again.", 400);
  }

  const { body } = (payload ?? {}) as { body?: unknown };

  if (typeof body !== "string" || body.trim() === "") {
    return errorResponse("Please enter a reply.", 400);
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("replies")
      .insert({ ticket_id: ticketId, body: body.trim() })
      .select(REPLY_COLUMNS)
      .single();

    if (error) {
      if (error.code === "23503") {
        return errorResponse("Ticket not found", 404);
      }

      console.error(
        `Failed to add reply to ticket ${id}:`,
        error.message,
        error.code,
      );
      return errorResponse("Could not add the reply. Please try again.", 500);
    }

    const reply = data as Reply;
    let emailWarning: string | null = null;

    // The reply is already saved; an email failure must not undo that.
    try {
      await sendTicketAnsweredEmail(ticketId, reply.body);
    } catch (emailError) {
      console.error(
        `Failed to send answered email for ticket ${ticketId}:`,
        describeEmailError(emailError),
      );
      emailWarning = EMAIL_WARNING;
    }

    if (emailWarning) {
      return NextResponse.json(
        { ...reply, emailWarning },
        {
          status: 201,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    return NextResponse.json(reply, {
      status: 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error(`Failed to add reply to ticket ${id}:`, error);
    return errorResponse("Could not add the reply. Please try again.", 500);
  }
}
