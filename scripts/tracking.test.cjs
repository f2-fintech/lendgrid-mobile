const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
const src = readFileSync(
  require.resolve("../components/ui/ApplicationsTicketsView/tracking.ts"),
  "utf8",
);
const code = ts.transpileModule(src, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
}).outputText;
const lib = {};
new Function("exports", "require", code)(lib, require);
const { toCase, filterCases, mergeCases, defaults, readPages, periodLabel } = lib;
const app = {
  applicationId: 123,
  customerName: "Same customer",
  companyId: 5,
  customerId: 77,
  applicationNumber: 953414,
  applicationDate: "2026-01-01",
  loanStatus: "approved",
  applicationProvider: "Bank A",
  loanType: "Doctor",
  customerContact: "998877",
};
const ticket = {
  ...app,
  applicationNumber: undefined,
  ticketId: 987,
  ticketStatus: "under credit review",
  createdAt: "2026-01-02",
};
test("submission stays Submitted until pickup and then shows the ticket status", () => {
  const pending = toCase(app),
    picked = toCase(ticket);
  assert.equal(pending.status, "Submitted");
  assert.equal(picked.status, "Under credit review");
  assert.equal(picked.secondary, "Approved");
  assert.equal(toCase({ ...ticket, ticketStatus: "" }).status, "Approved");
  assert.equal(
    toCase({ ...ticket, ticketStatus: "", loanStatus: "No status available" }).status,
    "Status unavailable",
  );
});
test("pickup wins across calls and the same customer can have separate cases", () => {
  const rows = mergeCases(
    [toCase(app), toCase({ ...app, applicationId: 124 })],
    [
      toCase(ticket),
      toCase({ ...ticket, ticketId: 990, createdAt: "2026-01-03", ticketStatus: "DISBURSED" }),
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    ["Disbursed", "Submitted"],
  );
  assert.equal(rows[0].number, app.applicationNumber);
  assert.equal(rows[0].ticketId, 990);
  assert.equal(rows[0].customerId, 77);
});
test("filters, reference search and counts work across results", () => {
  const rows = mergeCases(
    [toCase({ ...app, applicationId: 128, applicationProvider: "Bank B" })],
    [toCase(ticket)],
  );
  const filters = defaults();
  assert.deepEqual(filterCases(rows, filters, "", "All").counts, { All: 2, Picked: 1, Submitted: 1 });
  for (const text of ["F2FIN-987", "f2fin987", "#987", "123", "998877", "same customer"]) {
    assert.equal(filterCases(rows, filters, text, "Picked").rows.length, 1);
  }
  assert.equal(
    filterCases(
      rows,
      { ...filters, lender: "Bank A", loan: "Doctor", status: "Under credit review" },
      "",
      "All",
    ).rows.length,
    1,
  );
  assert.equal(filterCases(rows, filters, "987", "Submitted").rows.length, 0);
  assert.equal(filterCases(rows, filters, "953414", "Submitted").rows.length, 1);
  assert.equal(periodLabel({ from: "2024-02-01", to: "2024-02-29" }), "Feb 2024");
});
test("read every page even after a filtered page, and retain company scope", async () => {
  const seen = [];
  const rows = await readPages(
    async (page) => {
      seen.push(page);
      return {
        data: {
          pages: 3,
          count: 0,
          results: page === 1 ? [] : page === 2 ? [{ ...ticket, companyId: 6 }] : [ticket],
        },
      };
    },
    "5",
    new AbortController().signal,
  );
  assert.deepEqual(seen, [1, 2, 3]);
  assert.deepEqual(
    rows.map((r) => r.ticketId),
    [987],
  );
});
test("do not show partial totals on page failure or cancellation", async () => {
  const ctl = new AbortController();
  await assert.rejects(
    readPages(
      async (page) => ({ data: page === 1 ? { pages: 2, results: [app] } : null }),
      "5",
      ctl.signal,
    ),
  );
  ctl.abort();
  await assert.rejects(
    readPages(
      async () => {
        throw Error("unexpected request");
      },
      "5",
      ctl.signal,
    ),
    /cancelled/,
  );
});
test("ignore empty ticket IDs and avoid stale Submitted loan text after pickup", () => {
  assert.equal(toCase({ ...app, ticketId: null }).status, "Submitted");
  assert.equal(toCase({ ...ticket, loanStatus: "submitted" }).secondary, "");
  assert.equal(
    toCase({ ...ticket, loanStatus: "submitted", ticketStatus: null }).status,
    "Status unavailable",
  );
});
test("multi-lender rows match individual lenders exactly and appear only once", () => {
  const row = toCase({ ...ticket, applicationProvider: "Bank A, Bank B, Bank A" });
  assert.equal(row.lender, "Bank A, Bank B");
  for (const lender of ["Bank A", "Bank B"])
    assert.equal(filterCases([row], { ...defaults(), lender }, "", "All").rows.length, 1);
  assert.equal(filterCases([row], { ...defaults(), lender: "Bank" }, "", "All").rows.length, 0);
});
