import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/ai-secret";
import {
  isAiProviderName,
  isHttpsAddress,
  normalizeAddress,
  type AiProviderSummary,
} from "@/lib/ai";
import {
  createSupabaseServerClient,
  NO_STORE_HEADERS,
} from "../../tickets/supabase";

export const dynamic = "force-dynamic";

const SAFE_COLUMNS = "name, model, hint, active";

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: NO_STORE_HEADERS },
  );
}

export async function GET() {
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ai_providers")
      .select(SAFE_COLUMNS)
      .order("name", { ascending: true });

    if (error) {
      console.error("Failed to load AI providers:", error.message, error.code);
      return errorResponse(
        "Could not load AI settings. Please try again.",
        500,
      );
    }

    return NextResponse.json((data ?? []) as AiProviderSummary[], {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to load AI providers:", error);
    return errorResponse("Could not load AI settings. Please try again.", 500);
  }
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch (error) {
    console.error("Failed to read save AI provider request:", error);
    return errorResponse("Could not save the provider. Please try again.", 400);
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return errorResponse("Please fill in the provider details.", 400);
  }

  const { name, address, model, apiKey } = payload as {
    name?: unknown;
    address?: unknown;
    model?: unknown;
    apiKey?: unknown;
  };

  if (!isAiProviderName(name)) {
    return errorResponse("Please choose a valid provider.", 400);
  }

  if (typeof address !== "string" || !isHttpsAddress(address)) {
    return errorResponse("The address must start with https://.", 400);
  }

  if (typeof model !== "string" || model.trim() === "") {
    return errorResponse("Please choose a model.", 400);
  }

  if (typeof apiKey !== "string" || apiKey.trim() === "") {
    return errorResponse("Please paste an API key.", 400);
  }

  const trimmedKey = apiKey.trim();

  if (trimmedKey.length < 4) {
    return errorResponse("The API key is too short.", 400);
  }

  let encryptedKey: string;

  try {
    encryptedKey = encryptSecret(trimmedKey);
  } catch (error) {
    console.error(
      "Failed to encrypt AI provider key:",
      error instanceof Error ? error.message : "unknown error",
    );
    return errorResponse(
      "Could not save the key. Check SETTINGS_SECRET on the server.",
      500,
    );
  }

  const hint = trimmedKey.slice(-4);
  const normalizedAddress = normalizeAddress(address);

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ai_providers")
      .upsert(
        {
          name,
          address: normalizedAddress,
          model: model.trim(),
          secret: encryptedKey,
          hint,
        },
        { onConflict: "name" },
      )
      .select(SAFE_COLUMNS)
      .single();

    if (error) {
      console.error("Failed to save AI provider:", error.message, error.code);
      return errorResponse(
        "Could not save the provider. Please try again.",
        500,
      );
    }

    return NextResponse.json(data as AiProviderSummary, {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to save AI provider:", error);
    return errorResponse("Could not save the provider. Please try again.", 500);
  }
}

export async function PATCH(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch (error) {
    console.error("Failed to read AI provider update request:", error);
    return errorResponse("Could not update AI settings. Please try again.", 400);
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return errorResponse("Could not update AI settings. Please try again.", 400);
  }

  const { name } = payload as { name?: unknown };

  try {
    const supabase = createSupabaseServerClient();

    if (name === null) {
      const { error } = await supabase
        .from("ai_providers")
        .update({ active: false })
        .eq("active", true);

      if (error) {
        console.error(
          "Failed to turn off AI providers:",
          error.message,
          error.code,
        );
        return errorResponse(
          "Could not turn AI off. Please try again.",
          500,
        );
      }

      return NextResponse.json(
        { active: null },
        { headers: NO_STORE_HEADERS },
      );
    }

    if (typeof name !== "string" || name.trim() === "") {
      return errorResponse("Please choose a provider.", 400);
    }

    const providerName = name.trim();
    const { data: existing, error: lookupError } = await supabase
      .from("ai_providers")
      .select("name")
      .eq("name", providerName)
      .maybeSingle();

    if (lookupError) {
      console.error(
        "Failed to find AI provider:",
        lookupError.message,
        lookupError.code,
      );
      return errorResponse(
        "Could not update AI settings. Please try again.",
        500,
      );
    }

    if (!existing) {
      return errorResponse("Provider not found.", 404);
    }

    const { error: offError } = await supabase
      .from("ai_providers")
      .update({ active: false })
      .eq("active", true);

    if (offError) {
      console.error(
        "Failed to turn off AI providers:",
        offError.message,
        offError.code,
      );
      return errorResponse(
        "Could not update AI settings. Please try again.",
        500,
      );
    }

    const { error: onError } = await supabase
      .from("ai_providers")
      .update({ active: true })
      .eq("name", providerName);

    if (onError) {
      console.error(
        "Failed to activate AI provider:",
        onError.message,
        onError.code,
      );
      return errorResponse(
        "Could not update AI settings. Please try again.",
        500,
      );
    }

    return NextResponse.json(
      { active: providerName },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("Failed to update AI settings:", error);
    return errorResponse("Could not update AI settings. Please try again.", 500);
  }
}

export async function DELETE(request: Request) {
  const name = new URL(request.url).searchParams.get("name");

  if (!name || name.trim() === "") {
    return errorResponse("Please choose a provider to remove.", 400);
  }

  const providerName = name.trim();

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("ai_providers")
      .delete()
      .eq("name", providerName);

    if (error) {
      console.error(
        "Failed to remove AI provider:",
        error.message,
        error.code,
      );
      return errorResponse(
        "Could not remove the provider. Please try again.",
        500,
      );
    }

    return NextResponse.json(
      { removed: providerName },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("Failed to remove AI provider:", error);
    return errorResponse(
      "Could not remove the provider. Please try again.",
      500,
    );
  }
}
