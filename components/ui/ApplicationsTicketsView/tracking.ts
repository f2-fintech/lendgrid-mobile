import type { CustomerApplication } from "@/apis/modules/applications.api_rest";
import type { TicketItem } from "@/apis/modules/tickets.api_rest";
import dayjs from "dayjs";

export type Period = { from: string; to: string };
export type Filters = Period & { status: string; lender: string; loan: string };
export type Pickup = "All" | "Submitted" | "Picked";
export function month(offset = 0): Period {
  const date = dayjs().add(offset, "month");
  return {
    from: date.startOf("month").format("YYYY-MM-DD"),
    to: date.endOf("month").format("YYYY-MM-DD"),
  };
}
export function defaults(): Filters {
  return { ...month(), status: "", lender: "", loan: "" };
}
export function periodLabel({ from, to }: Period) {
  if (!from) return "All time";
  const start = dayjs(from),
    end = dayjs(to);
  if (start.date() === 1 && start.endOf("month").isSame(end, "day")) return start.format("MMM YYYY");
  return (
    start.format(start.year() === end.year() ? "D MMM" : "D MMM YY") + " – " + end.format("D MMM YY")
  );
}
function statusText(raw?: string) {
  const text = raw?.replace(/_/g, " ").trim();
  if (!text || /^(no status( available)?|null|undefined|N\/A)$/i.test(text)) return "";
  if (/^(abnd|pd|kyc|bt)$/i.test(text)) return text.toUpperCase();
  return text[0].toUpperCase() + text.slice(1).toLowerCase();
}
type Source = CustomerApplication | TicketItem;
// Keep just the listing fields, not the full customer/document payloads.
export function lenders(value: string) {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  );
}
export function toCase(item: Source) {
  const ticket = "ticketId" in item && Number(item.ticketId) > 0 ? item : undefined;
  const ticketId = Number(ticket?.ticketId) || undefined;
  const loanStatus = statusText(item.loanStatus);
  const status = ticket
    ? statusText(ticket.ticketStatus) ||
      (loanStatus !== "Submitted" && loanStatus) ||
      "Status unavailable"
    : "Submitted";
  const date = ticket
    ? ticket.createdAt || ticket.created_at || item.applicationDate
    : item.applicationDate;
  const timestamp = date ? dayjs(date).valueOf() || 0 : 0;
  const appId = Number(item.applicationId) || undefined;
  const number = item.applicationNumber || appId;
  const customerId = Number(item.customerId || item.customer_id) || undefined;
  const lender = lenders(item.applicationProvider || "").join(", ");
  const loan = (item.loanType || "").replace(/\b\w/g, (c) => c.toUpperCase());
  const name = item.customerName || "Customer";
  const appliedBy = item.appliedBy != null ? Number(item.appliedBy) : undefined;
  const appliedByName = item.appliedByName || undefined;
  return {
    key: appId ? "a" + appId : "t" + ticketId,
    appId,
    customerId,
    ticketId,
    number,
    officialNumber: !!item.applicationNumber,
    name,
    lender,
    loan,
    timestamp,
    amount: Number(item.applicationAmount),
    status,
    appliedBy,
    appliedByName,
    secondary:
      ticket && loanStatus && loanStatus !== "Submitted" && loanStatus !== status ? loanStatus : "",
    search: [name, number, appId, ticketId && "F2FIN-" + ticketId, lender, loan, item.customerContact, appliedByName]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  };
}
export type CaseRow = ReturnType<typeof toCase>;

export function mergeCases(submissions: CaseRow[], tickets: CaseRow[]) {
  const rows = new Map<string, CaseRow>();
  for (const row of [...submissions, ...tickets]) {
    const prev = rows.get(row.key);
    if (
      prev?.ticketId &&
      (prev.timestamp > row.timestamp ||
        (prev.timestamp === row.timestamp && prev.ticketId >= (row.ticketId || 0)))
    )
      continue;
    if (prev?.officialNumber && !row.officialNumber) {
      rows.set(row.key, {
        ...row,
        number: prev.number,
        officialNumber: true,
        search: row.search + " " + prev.number,
      });
    } else rows.set(row.key, row);
  }
  return Array.from(rows.values()).sort(
    (a, b) =>
      b.timestamp - a.timestamp ||
      (b.appId || 0) - (a.appId || 0) ||
      (b.ticketId || 0) - (a.ticketId || 0),
  );
}
export function filterCases(rows: CaseRow[], filters: Filters, query: string, pickup: Pickup) {
  const q = query
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/^f2fin[\s-]*/, "f2fin-");
  const matches = rows.filter(
    (r) =>
      (!filters.status || r.status === filters.status) &&
      (!filters.loan || r.loan === filters.loan) &&
      (!filters.lender || lenders(r.lender).includes(filters.lender)) &&
      (!q || r.search.includes(q)),
  );
  const picked = matches.filter((r) => !!r.ticketId);
  const submitted = matches.filter((r) => !r.ticketId);
  return {
    rows: pickup === "Picked" ? picked : pickup === "Submitted" ? submitted : matches,
    counts: { All: matches.length, Submitted: submitted.length, Picked: picked.length },
  };
}

// The APIs page their results independently. A company-filtered ticket page
// can be empty even when later pages contain matching tickets.
export async function readPages<T extends Source>(
  load: (page: number) => Promise<{ data: { results: T[]; pages: number; count: number } }>,
  companyId: string,
  signal: AbortSignal,
) {
  const result: CaseRow[] = [];
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    if (signal.aborted) throw new Error("Request cancelled");
    const { data } = await load(page);
    if (!Array.isArray(data?.results)) throw new Error("Invalid list response");
    if (page === 1) pages = Number(data.pages) || 1;
    for (const item of data.results) {
      const company = item.companyId ?? item.company_id;
      if (companyId !== "all" && company != null && String(company) !== companyId) continue;
      if (!Number(item.applicationId) && !("ticketId" in item && Number(item.ticketId) > 0)) continue;
      result.push(toCase(item));
    }
  }
  return result;
}
