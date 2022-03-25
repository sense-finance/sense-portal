import { getAppDb } from ".";

export async function getSignature(account: string): Promise<string | null> {
  const db = getAppDb();
  const sig = await db("tos_signatures").select("signature").where("account", account).first();
  if (!sig) {
    return null;
  } else {
    return sig.signature;
  }
}

export async function insertSignature(account: string, signature: string): Promise<void> {
  const db = getAppDb();
  await db("tos_signatures").insert({ account, signature });
}
