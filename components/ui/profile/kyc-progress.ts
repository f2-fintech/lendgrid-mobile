import { remoteFile } from "./profile-save";

type Document = string | { uri?: string | null } | null;
type Key = "aadhaarFront" | "aadhaarBack" | "panCard" | "gstCertificate" | "addressProof";

export function kycProgress(
  docs: Partial<Record<Key, Document>> | null | undefined,
  freelance: boolean,
) {
  const additional: Key[] = freelance ? ["addressProof"] : ["gstCertificate", "addressProof"];
  const keys: Key[] = ["aadhaarFront", "aadhaarBack", "panCard", ...additional];
  const count = keys.filter((key) => {
    const file = docs?.[key];
    return remoteFile(typeof file === "string" ? file : file?.uri);
  }).length;
  return { count, keys, additional };
}
