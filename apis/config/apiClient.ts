import { gqlApi } from "./axiosConfig";

export async function gqlRequest<T>(query: string, variables: any = {}): Promise<T> {
  const res = await gqlApi.post("", { query, variables });
  if (res.data.errors?.length) throw new Error(res.data.errors[0].message);
  return res.data.data as T;
}
