import { fetchCustomerApplications } from "@/apis/modules/applications.api_rest";
import { fetchTickets } from "@/apis/modules/tickets.api_rest";
import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { type Period, readPages, mergeCases } from "./tracking";

export function useTracking(
  companyId: string,
  userId: string | undefined,
  { from, to }: Period,
  ticket?: string,
  teamOptions?: {
    teamScope?: boolean;
    memberId?: string;
    designation?: string;
  },
) {
  const focused = useIsFocused();
  const teamScope = teamOptions?.teamScope;
  const memberId = teamOptions?.memberId;
  const designation = teamOptions?.designation;
  return useQuery({
    queryKey: [
      "customer-applications",
      "tracking",
      companyId,
      userId,
      from,
      to,
      ticket,
      teamScope,
      memberId,
      designation,
    ],
    enabled: focused && !!companyId,
    staleTime: 0,
    gcTime: 60000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const shared = { companyId, limit: 100, signal };
      // OMS uses submission dates for unpicked applications and creation dates for tickets.
      // Only tickets accept "all" as a date sentinel.
      const [apps, tickets] = await Promise.all([
        ticket
          ? []
          : readPages(
              (page) =>
                fetchCustomerApplications({
                  ...shared,
                  page,
                  appliedBy: userId,
                  teamScope,
                  memberId,
                  designation,
                  startDate: from || "1970-01-01",
                  endDate: to || "2099-12-31",
                }),
              companyId,
              signal,
            ),
        readPages(
          (page) =>
            fetchTickets({
              ...shared,
              page,
              userId,
              appliedBy: userId ? "sales" : undefined,
              teamScope,
              memberId,
              designation,
              startDate: ticket ? "all" : from || "all",
              endDate: ticket ? "all" : to || "all",
              search: ticket,
            }),
          companyId,
          signal,
        ),
      ]);
      return mergeCases(apps, ticket ? tickets.filter((t) => String(t.ticketId) === ticket) : tickets);
    },
  });
}
