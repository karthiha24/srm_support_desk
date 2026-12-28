"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TicketPriority } from "@/lib/tickets";

const fieldStyles =
  "mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2";

const defaultFieldStyles =
  "border-slate-300 focus:border-blue-500 focus:ring-blue-200";

const errorFieldStyles =
  "border-red-400 focus:border-red-500 focus:ring-red-100";

export default function NewTicketPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("Medium");
  const [titleError, setTitleError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError("Please enter a title");
      return;
    }

    setTitleError("");
    setFormError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim(),
          priority,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);

        if (response.status === 400 && data?.error === "Please enter a title") {
          setTitleError("Please enter a title");
        } else {
          setFormError(
            typeof data?.error === "string"
              ? data.error
              : "Could not create the ticket. Please try again.",
          );
        }
        return;
      }

      router.push("/");
    } catch (error) {
      console.error("Failed to create ticket:", error);
      setFormError("Could not create the ticket. Please try again.");
    } finally {
      setIsSubmitting(false);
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

      <header className="mt-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          New Ticket
        </h1>
        <p className="mt-1 text-slate-600">
          Tell us what went wrong and how urgent it is.
        </p>
      </header>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div>
          <label
            htmlFor="title"
            className="block text-sm font-medium text-slate-700"
          >
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (titleError) {
                setTitleError("");
              }
            }}
            placeholder="e.g. WiFi not working in the library"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? "title-error" : undefined}
            className={`${fieldStyles} ${
              titleError ? errorFieldStyles : defaultFieldStyles
            }`}
          />
          {titleError && (
            <p
              id="title-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-red-600"
            >
              {titleError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe the problem and where it is happening."
            className={`${fieldStyles} ${defaultFieldStyles} resize-y`}
          />
        </div>

        <div>
          <label
            htmlFor="priority"
            className="block text-sm font-medium text-slate-700"
          >
            Priority
          </label>
          <select
            id="priority"
            name="priority"
            value={priority}
            onChange={(event) =>
              setPriority(event.target.value as TicketPriority)
            }
            className={`${fieldStyles} ${defaultFieldStyles}`}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {formError}
          </p>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Submit
          </button>
        </div>
      </form>
    </main>
  );
}
