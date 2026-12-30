import { NextResponse } from "next/server";
import { isHttpsAddress, normalizeAddress } from "@/lib/ai";
import { NO_STORE_HEADERS } from "../../tickets/supabase";

export const dynamic = "force-dynamic";

const CHECK_TIMEOUT_MS = 30_000;

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: NO_STORE_HEADERS },
  );
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch (error) {
    console.error("Failed to read check key request:", error);
    return errorResponse("Could not check the key. Please try again.", 400);
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return errorResponse("Please fill in the address and API key.", 400);
  }

  const { address, apiKey } = payload as {
    address?: unknown;
    apiKey?: unknown;
  };

  if (typeof address !== "string" || !isHttpsAddress(address)) {
    return errorResponse("The address must start with https://.", 400);
  }

  if (typeof apiKey !== "string" || apiKey.trim() === "") {
    return errorResponse("Please paste an API key.", 400);
  }

  const modelsUrl = `${normalizeAddress(address)}/models`;

  try {
    const response = await fetch(modelsUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });

    if (response.status === 401 || response.status === 403) {
      return errorResponse(
        "The API key was refused. Check the key and try again.",
        400,
      );
    }

    if (!response.ok) {
      return errorResponse(
        `The provider refused the request (status ${response.status}). Check the address and key.`,
        502,
      );
    }

    let data: unknown;

    try {
      data = await response.json();
    } catch (error) {
      if (isTimeoutError(error)) {
        return errorResponse("The provider took too long to answer.", 504);
      }
      return errorResponse("The provider returned an unexpected answer.", 502);
    }

    const list =
      data !== null &&
      typeof data === "object" &&
      Array.isArray((data as { data?: unknown }).data)
        ? ((data as { data: unknown[] }).data)
        : [];

    const models = Array.from(
      new Set(
        list
          .map((item) =>
            item !== null &&
            typeof item === "object" &&
            typeof (item as { id?: unknown }).id === "string"
              ? (item as { id: string }).id
              : null,
          )
          .filter((id): id is string => id !== null),
      ),
    );

    return NextResponse.json({ models }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    if (isTimeoutError(error)) {
      return errorResponse("The provider took too long to answer.", 504);
    }

    console.error("Failed to check AI key:", error);
    return errorResponse(
      "Could not reach the provider. Check the address and try again.",
      502,
    );
  }
}
