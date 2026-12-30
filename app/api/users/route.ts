import { NextResponse } from "next/server";
import type { User } from "@/lib/tickets";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
  USER_COLUMNS,
} from "../tickets/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("users")
      .select(USER_COLUMNS)
      .order("name", { ascending: true });

    if (error) {
      console.error("Failed to load users:", error.message, error.code);
      return NextResponse.json(
        { error: "Could not load the staff list. Please try again." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json((data ?? []) as User[], {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to load users:", error);
    return NextResponse.json(
      { error: "Could not load the staff list. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
