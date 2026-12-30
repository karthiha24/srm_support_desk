"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import type { Ticket } from "@/lib/tickets";

const STATUS_OPTIONS = ["All", "Open", "In progress", "Closed"] as const;

type StatusFilter = (typeof STATUS_OPTIONS)[number];

const inputStyles =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200";

export default function HomePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  useEffect(() => {
    let cancelled = false;

    async function loadTickets() {
      try {
        const response = await fetch("/api/tickets", { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data: Ticket[] = await response.json();

        if (!cancelled) {
          setTickets(data);
          setLoadError("");
        }
      } catch (error) {
        console.error("Failed to load tickets:", error);

        if (!cancelled) {
          setLoadError("Could not load tickets. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadTickets();

    return () => {
      cancelled = true;
    };
  }, []);

  const query = search.trim().toLowerCase();
  const filteredTickets = tickets.filter((ticket) => {
    const matchesTitle = ticket.title.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "All" || ticket.status === statusFilter;

    return matchesTitle && matchesStatus;
  });

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Support Desk
          </h1>
          <p className="mt-1 text-slate-600">
            Report and track campus problems like WiFi, labs and facilities.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            href="/settings"
            className="text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline"
          >
            AI Settings
          </Link>
          <Link
            href="/tickets/new"
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            New Ticket
          </Link>
        </div>
      </header>

      <section
        aria-label="Search and filter tickets"
        className="mt-8 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="search"
            className="block text-sm font-medium text-slate-700"
          >
            Search by title
          </label>
          <input
            id="search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tickets..."
            className={inputStyles}
          />
        </div>
        <div className="sm:w-44">
          <label
            htmlFor="status"
            className="block text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            className={inputStyles}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section aria-label="Tickets" className="mt-6">
        {isLoading ? (
          <p className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-500 shadow-sm">
            Loading tickets...
          </p>
        ) : loadError ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center font-medium text-red-700 shadow-sm"
          >
            {loadError}
          </p>
        ) : filteredTickets.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-600 shadow-sm">
            No tickets match your search
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      ID
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Title
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Priority
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTickets.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-500">
                        {ticket.id}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/tickets/${ticket.id}`}
                          className="font-medium text-blue-700 hover:text-blue-900 hover:underline"
                        >
                          {ticket.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ticket.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {ticket.priority}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
