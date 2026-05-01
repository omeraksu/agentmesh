import { createHash } from "crypto";
import { PublicKey } from "@solana/web3.js";

/**
 * SEAL v1 — Solana Event Authenticity Layer
 * 8004-solana'nın hash-chain integrity pattern'inden adapte edildi.
 *
 * result_hash = SHA-256(output_bytes | timestamp_le | provider_pubkey)
 *
 * Bu hash on-chain'e yazılır. Herkes output + timestamp + provider bilgisiyle
 * hash'i yeniden hesaplayıp doğrulayabilir.
 */
export function computeResultHash(
  output: string | Buffer,
  timestampUnix: number,
  provider: PublicKey
): Buffer {
  const h = createHash("sha256");
  h.update(typeof output === "string" ? Buffer.from(output, "utf8") : output);

  const tsBuf = Buffer.alloc(8);
  tsBuf.writeBigInt64LE(BigInt(timestampUnix));
  h.update(tsBuf);

  h.update(provider.toBuffer());
  return h.digest();
}

export function computeTaskHash(taskDescription: string): Buffer {
  return createHash("sha256")
    .update(Buffer.from(taskDescription, "utf8"))
    .digest();
}

export function hashToU8Array(hash: Buffer): number[] {
  return Array.from(hash);
}
