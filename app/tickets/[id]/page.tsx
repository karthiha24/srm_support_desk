"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import type { Ticket } from "@/lib/tickets";

type TicketLoadResult =
  | { id: string; state: "loading" }
  | { id: string; state: "error" }
  | { id: string; state: "not-found" }
  | { id: string; state: "ready"; ticket: Ticket };

export default function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [result, setResult] = useState<TicketLoadResult>({
    id,
    state: "loading",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadTicket() {
      try {
        const response = await fetch(
          `/api/tickets/${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );

        if (cancelled) {
          return;
        }

        if (response.status === 404) {
          setResult({ id, state: "not-found" });
          return;
        }

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data: Ticket = await response.json();

        if (!cancelled) {
          setResult({ id, state: "ready", ticket: data });
        }
      } catch (error) {
        console.error(`Failed to load ticket ${id}:`, error);

        if (!cancelled) {
          setResult({ id, state: "error" });
        }
      }
    }

    loadTicket();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const current: TicketLoadResult =
    result.id === id ? result : { id, state: "loading" };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Link
        href="/"
        className="inline-flex text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline"
      >
        Back to list
      </Link>

      {current.state === "loading" && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
          Loading ticket...
        </div>
      )}

      {current.state === "error" && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-8 text-center font-medium text-red-700 shadow-sm"
        >
          Could not load this ticket. Please try again.
        </div>
      )}

      {current.state === "not-found" && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Ticket not found
          </h1>
          <p className="mt-2 text-slate-600">
            There is no ticket with ID {id}.
          </p>
        </div>
      )}

      {current.state === "ready" && (
        <article className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-medium text-slate-500">
            Ticket #{current.ticket.id}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {current.ticket.title}
          </h1>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-slate-200 py-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Status
              </dt>
              <dd className="mt-1.5">
                <StatusBadge status={current.ticket.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Priority
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-slate-900">
                {current.ticket.priority}
              </dd>
            </div>
          </dl>

          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Description
            </h2>
            <p className="mt-2 whitespace-pre-line text-base leading-7 text-slate-700">
              {current.ticket.description || "No description provided."}
            </p>
          </section>
        </article>
      )}
    </main>
  );
}
