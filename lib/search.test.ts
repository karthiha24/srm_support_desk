import assert from "node:assert/strict";
import { test } from "node:test";
import { searchTickets } from "./search.ts";
import type { Ticket } from "./tickets";

const tickets: Ticket[] = [
  {
    id: 1,
    title: "Printer in the Computer Lab is jammed",
    description: "The printer will not print.",
    status: "In progress",
    priority: "Medium",
    assigned_to: null,
  },
  {
    id: 2,
    title: "Broken chair in the Library",
    description: "The chair is broken.",
    status: "Open",
    priority: "High",
    assigned_to: null,
  },
  {
    id: 3,
    title: "WiFi not working in the library",
    description: "The laptop cannot connect.",
    status: "Closed",
    priority: "Low",
    assigned_to: null,
  },
];

test('searching "lab" finds the ticket with "Lab" in its title, and only that one', () => {
  const results = searchTickets(tickets, "lab");

  assert.deepEqual(
    results.map((ticket) => ticket.title),
    ["Printer in the Computer Lab is jammed"],
  );
});

test("an empty search keeps every ticket", () => {
  assert.equal(searchTickets(tickets, "").length, tickets.length);
});

test("the status filter only keeps tickets with that status", () => {
  assert.deepEqual(
    searchTickets(tickets, "", "Open").map((ticket) => ticket.id),
    [2],
  );
});
