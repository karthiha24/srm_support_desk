"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import type {
  Reply,
  Ticket,
  TicketPriority,
  TicketStatus,
  User,
} from "@/lib/tickets";

const STATUS_OPTIONS: readonly TicketStatus[] = [
  "Open",
  "In progress",
  "Closed",
];
const PRIORITY_OPTIONS: readonly TicketPriority[] = ["Low", "Medium", "High"];

const fieldStyles =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200";

const primaryButtonStyles =
  "inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonStyles =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";

type TicketLoadResult =
  | { id: string; state: "loading" }
  | { id: string; state: "error" }
  | { id: string; state: "not-found" }
  | { id: string; state: "ready"; ticket: Ticket };

type ReplyWithWarning = Reply & { emailWarning?: string | null };

function getErrorMessage(data: unknown, fallback: string): string {
  if (data !== null && typeof data === "object" && "error" in data) {
    const message = (data as { error?: unknown }).error;
    if (typeof message === "string" && message.trim() !== "") {
      return message;
    }
  }
  return fallback;
}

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

  const [users, setUsers] = useState<User[]>([]);
  const [usersError, setUsersError] = useState("");

  const [replies, setReplies] = useState<Reply[]>([]);
  const [repliesError, setRepliesError] = useState("");
  const [areRepliesLoading, setAreRepliesLoading] = useState(true);

  const [status, setStatus] = useState<TicketStatus>("Open");
  const [priority, setPriority] = useState<TicketPriority>("Medium");
  const [assignedTo, setAssignedTo] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<TicketPriority | null>(null);
  const [suggestError, setSuggestError] = useState("");

  const [replyBody, setReplyBody] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replyWarning, setReplyWarning] = useState("");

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
          setStatus(data.status);
          setPriority(data.priority);
          setAssignedTo(
            data.assigned_to === null || data.assigned_to === undefined
              ? ""
              : String(data.assigned_to),
          );
          setSaveMessage("");
          setSaveError("");
          setSuggestion(null);
          setSuggestError("");
          setReplyBody("");
          setReplyError("");
          setReplyWarning("");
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

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      try {
        const response = await fetch("/api/users", { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data: User[] = await response.json();

        if (!cancelled) {
          setUsers(Array.isArray(data) ? data : []);
          setUsersError("");
        }
      } catch (error) {
        console.error("Failed to load users:", error);

        if (!cancelled) {
          setUsersError("Could not load the staff list. Please try again.");
        }
      }
    }

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadReplies() {
      setAreRepliesLoading(true);
      setRepliesError("");

      try {
        const response = await fetch(
          `/api/tickets/${encodeURIComponent(id)}/replies`,
          { cache: "no-store" },
        );

        if (cancelled) {
          return;
        }

        if (response.status === 404) {
          setReplies([]);
          return;
        }

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data: Reply[] = await response.json();

        if (!cancelled) {
          setReplies(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error(`Failed to load replies for ticket ${id}:`, error);

        if (!cancelled) {
          setRepliesError("Could not load replies. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setAreRepliesLoading(false);
        }
      }
    }

    loadReplies();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const current: TicketLoadResult =
    result.id === id ? result : { id, state: "loading" };

  async function handleSaveTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveMessage("");
    setSaveError("");
    setIsSaving(true);

    try {
      const response = await fetch(
        `/api/tickets/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            priority,
            assigned_to: assignedTo === "" ? null : Number(assignedTo),
          }),
        },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setSaveError(
          getErrorMessage(
            data,
            "Could not save the ticket. Please try again.",
          ),
        );
        return;
      }

      const updated = data as Ticket;
      setResult({ id, state: "ready", ticket: updated });
      setStatus(updated.status);
      setPriority(updated.priority);
      setAssignedTo(
        updated.assigned_to === null || updated.assigned_to === undefined
          ? ""
          : String(updated.assigned_to),
      );
      setSaveMessage("Ticket saved.");
    } catch (error) {
      console.error(`Failed to save ticket ${id}:`, error);
      setSaveError("Could not save the ticket. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSuggest() {
    setSuggestError("");
    setSuggestion(null);
    setIsSuggesting(true);

    try {
      const response = await fetch(
        `/api/tickets/${encodeURIComponent(id)}/suggest`,
        { method: "POST" },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setSuggestError(
          getErrorMessage(
            data,
            "Could not get a priority suggestion. Please try again.",
          ),
        );
        return;
      }

      const value =
        data !== null && typeof data === "object"
          ? (data as { priority?: unknown }).priority
          : null;

      if (value === "Low" || value === "Medium" || value === "High") {
        setSuggestion(value);
      } else {
        setSuggestError("AI did not give a valid priority.");
      }
    } catch (error) {
      console.error(`Failed to suggest priority for ticket ${id}:`, error);
      setSuggestError(
        "Could not get a priority suggestion. Please try again.",
      );
    } finally {
      setIsSuggesting(false);
    }
  }

  function handleUseSuggestion() {
    if (!suggestion) {
      return;
    }

    setPriority(suggestion);
    setSuggestion(null);
    setSaveError("");
    setSaveMessage(
      `Priority set to ${suggestion}. Click Save changes to keep it.`,
    );
  }

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReplyError("");
    setReplyWarning("");

    const trimmedBody = replyBody.trim();

    if (trimmedBody === "") {
      setReplyError("Please enter a reply.");
      return;
    }

    setIsSendingReply(true);

    try {
      const response = await fetch(
        `/api/tickets/${encodeURIComponent(id)}/replies`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmedBody }),
        },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setReplyError(
          getErrorMessage(
            data,
            "Could not add the reply. Please try again.",
          ),
        );
        return;
      }

      const replyWithWarning = data as ReplyWithWarning;
      const { emailWarning, ...replyFields } = replyWithWarning;

      setReplies((currentReplies) => [
        ...currentReplies,
        replyFields as Reply,
      ]);
      setReplyBody("");

      if (typeof emailWarning === "string" && emailWarning !== "") {
        setReplyWarning(emailWarning);
      }
    } catch (error) {
      console.error(`Failed to add reply to ticket ${id}:`, error);
      setReplyError("Could not add the reply. Please try again.");
    } finally {
      setIsSendingReply(false);
    }
  }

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

          <section className="mt-6 border-t border-slate-200 pt-6">
            <h2 className="text-sm font-semibold text-slate-900">
              Work on this ticket
            </h2>

            <form
              noValidate
              onSubmit={handleSaveTicket}
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ticket-status"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Status
                  </label>
                  <select
                    id="ticket-status"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as TicketStatus)
                    }
                    className={fieldStyles}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ticket-priority"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Priority
                  </label>
                  <select
                    id="ticket-priority"
                    value={priority}
                    onChange={(event) => {
                      setPriority(event.target.value as TicketPriority);
                      setSuggestion(null);
                    }}
                    className={fieldStyles}
                  >
                    {PRIORITY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ticket-assigned-to"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Assigned to
                  </label>
                  <select
                    id="ticket-assigned-to"
                    value={assignedTo}
                    onChange={(event) => setAssignedTo(event.target.value)}
                    className={fieldStyles}
                  >
                    <option value="">Nobody</option>
                    {users.map((user) => (
                      <option key={user.id} value={String(user.id)}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {usersError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {usersError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  className={primaryButtonStyles}
                >
                  {isSaving ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={handleSuggest}
                  disabled={isSuggesting}
                  className={secondaryButtonStyles}
                >
                  {isSuggesting ? "Asking AI..." : "Suggest priority"}
                </button>
              </div>

              {saveError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {saveError}
                </p>
              )}

              {saveMessage && (
                <p
                  role="status"
                  className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
                >
                  {saveMessage}
                </p>
              )}

              {suggestError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {suggestError}
                </p>
              )}

              {suggestion && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                  <span>
                    Suggested priority:{" "}
                    <strong className="font-semibold">{suggestion}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleUseSuggestion}
                    className={primaryButtonStyles}
                  >
                    Use
                  </button>
                </div>
              )}
            </form>
          </section>

          <section className="mt-6 border-t border-slate-200 pt-6">
            <h2 className="text-sm font-semibold text-slate-900">Replies</h2>

            <form
              noValidate
              onSubmit={handleSendReply}
              className="mt-3 space-y-3"
            >
              <div>
                <label
                  htmlFor="reply-body"
                  className="block text-sm font-medium text-slate-700"
                >
                  Add a reply
                </label>
                <textarea
                  id="reply-body"
                  name="reply"
                  rows={3}
                  value={replyBody}
                  onChange={(event) => {
                    setReplyBody(event.target.value);
                    if (replyError) setReplyError("");
                  }}
                  placeholder="Write a reply to the ticket..."
                  className={`${fieldStyles} resize-y`}
                />
              </div>

              {replyError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {replyError}
                </p>
              )}

              {replyWarning && (
                <p
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
                >
                  {replyWarning}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  disabled={isSendingReply}
                  className={primaryButtonStyles}
                >
                  {isSendingReply ? "Sending..." : "Send"}
                </button>
              </div>
            </form>

            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Old replies
              </h3>

              {areRepliesLoading ? (
                <p className="mt-2 text-sm text-slate-500">
                  Loading replies...
                </p>
              ) : repliesError ? (
                <p
                  role="alert"
                  className="mt-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {repliesError}
                </p>
              ) : replies.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No replies yet.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {replies.map((reply) => (
                    <li
                      key={reply.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <p className="whitespace-pre-line text-sm leading-6 text-slate-700">
                        {reply.body}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        {new Date(reply.created_at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </article>
      )}
    </main>
  );
}
