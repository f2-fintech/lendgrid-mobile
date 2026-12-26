// use-customer-applications.ts
import { RestEnvelope } from "@/apis/config/restClient";
import {
  ApplicationsPage,
  fetchCustomerApplications,
  fetchOmsSubordinates,
  OmsSubordinateItem,
} from "@/apis/modules/applications.api_rest";
import { useQuery } from "@tanstack/react-query";

type UseCustomerApplicationsProps = {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  appliedBy?: string | number;
  teamScope?: boolean;
  memberId?: string | number;
  designation?: string;
  companyId?: string | number;
  enabled?: boolean;
};

export function useCustomerApplications({
  page = 1,
  limit = 10,
  status,
  search,
  appliedBy,
  teamScope,
  memberId,
  designation,
  companyId,
  enabled = true,
}: UseCustomerApplicationsProps) {
  return useQuery<RestEnvelope<ApplicationsPage>, Error, ApplicationsPage>({
    queryKey: [
      "customer-applications",
      page,
      limit,
      status,
      search,
      appliedBy,
      teamScope,
      memberId,
      designation,
      companyId,
    ],
    queryFn: () =>
      fetchCustomerApplications({
        page,
        limit,
        status,
        search,
        appliedBy,
        teamScope,
        memberId,
        designation,
        companyId,
      }),
    enabled,
    // 👇 unwrap .data so your screen directly gets {results, count, pages}
    select: (resp) => resp.data,
  });
}

export function useOmsSubordinates(
  userId?: string | number | null,
  designation?: string | null,
  enabled = true,
) {
  return useQuery<RestEnvelope<OmsSubordinateItem[]>, Error, OmsSubordinateItem[]>({
    queryKey: ["oms-subordinates", userId ? String(userId) : "", designation || ""],
    queryFn: () => fetchOmsSubordinates(userId!, designation || undefined),
    enabled: enabled && Boolean(userId && /^\d+$/.test(String(userId))),
    staleTime: 60_000,
    select: (resp) => resp.data ?? [],
  });
}
