// applications.api.ts
import { RestEnvelope, restRequest } from "@/apis/config/restClient";

export interface CustomerApplication {
  applicationAmount: number;
  applicationDate: string;
  applicationId: number;
  applicationNumber: number;
  applicationProvider: string;
  applicationTenure: number;
  appliedBy?: number | null;
  appliedByName?: string | null;
  companyId: number;
  company_id?: number;
  customer_id?: number;

  customerContact: string;
  customerDesignation: string;
  customerEmail: string;
  customerId: number;
  customerLocation: string;
  customerName: string;
  customerPAN: string;
  customerProfileImage: string[];
  customerState: string;

  loanCategory: "secured" | "unsecured";
  loanType: string;
  loanStatus: string;
}

export type ApplicationsPage = {
  results: CustomerApplication[];
  count: number;
  pages: number;
};

// GET /get-customer-loan-applications?page=&limit=&search=
export function fetchCustomerApplications(params: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  appliedBy?: string | number;
  teamScope?: boolean;
  memberId?: string | number;
  designation?: string;
  companyId?: string | number;
  startDate?: string;
  endDate?: string;
  signal?: AbortSignal;
}) {
  const companyId = params.companyId ? String(params.companyId) : undefined;
  const queryParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 10,
    ...(params.startDate ? { startDate: params.startDate } : {}),
    ...(params.endDate ? { endDate: params.endDate } : {}),
    ...(params.appliedBy
      ? /^\d+$/.test(String(params.appliedBy))
        ? { appliedBy: params.appliedBy }
        : { aggregatorMemberId: params.appliedBy }
      : {}),
    ...(params.teamScope ? { teamScope: "true" } : {}),
    ...(params.memberId !== undefined && params.memberId !== ""
      ? { memberId: String(params.memberId) }
      : {}),
    ...(params.designation ? { designation: params.designation } : {}),
    ...(companyId
      ? companyId === "all"
        ? { _cid: companyId }
        : { _cid: companyId, companyId }
      : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.search ? { search: params.search } : {}),
  };

  if (__DEV__) {
    console.log("[Applications API] fetchCustomerApplications", {
      path: "/get-customer-loan-applications",
      params: queryParams,
      companyIdHeader: companyId === "all" ? undefined : companyId,
      allCompanies: companyId === "all",
    });
  }

  return restRequest<RestEnvelope<ApplicationsPage>>(
    "/get-customer-loan-applications",
    {
      method: "GET",
      params: queryParams,
      config: {
        signal: params.signal,
        ...(companyId && companyId !== "all" ? { headers: { companyid: companyId } } : {}),
      },
    },
  );
}

// GET /get-customer-full-details/:id
export function fetchCustomerFullDetails(
  customerId: string | number,
  applicationId?: string | number | null,
) {
  return restRequest<RestEnvelope<any>>(`/get-customer-full-details/${customerId}`, {
    method: "GET",
    ...(applicationId ? { params: { applicationId } } : {}),
  });
}

export interface OmsSubordinateItem {
  id: number;
  username: string;
  email: string;
  designation: string;
  role: string;
  level: string | null;
}

// GET /teams/my-subordinates/:userId
export function fetchOmsSubordinates(
  userId: string | number,
  designation?: string | null,
) {
  return restRequest<RestEnvelope<OmsSubordinateItem[]>>(
    `/teams/my-subordinates/${userId}`,
    {
      method: "GET",
      params: designation ? { designation } : undefined,
    },
  );
}
