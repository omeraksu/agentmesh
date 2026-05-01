import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as fs from "fs";
import * as dotenv from "dotenv";
dotenv.config({ override: true });

export const connection = new Connection(
  process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
  "confirmed"
);

function loadKeypair(envVar: string, fallbackPath: string): Keypair {
  const envVal = process.env[envVar];
  if (envVal) {
    return Keypair.fromSecretKey(Buffer.from(JSON.parse(envVal)));
  }
  if (fs.existsSync(fallbackPath)) {
    const raw = JSON.parse(fs.readFileSync(fallbackPath, "utf8"));
    return Keypair.fromSecretKey(Uint8Array.from(raw));
  }
  // Demo için rastgele keypair — gerçek kullanımda .env gerekli
  console.warn(`⚠️  ${envVar} bulunamadı, geçici keypair kullanılıyor`);
  return Keypair.generate();
}

// Ömer = provider (iş yapan agent sahibi)
export const omerKeypair = loadKeypair(
  "OMER_PRIVATE_KEY",
  `${process.env.HOME}/.config/solana/omer.json`
);

// Ahmet = requester (iş isteyen agent sahibi)
export const ahmetKeypair = loadKeypair(
  "AHMET_PRIVATE_KEY",
  `${process.env.HOME}/.config/solana/ahmet.json`
);

export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";
export const AGENT_ESCROW_PROGRAM_ID = new PublicKey(
  process.env.AGENT_ESCROW_PROGRAM_ID ||
    "GJw1j2Cw9KHNdquLRCEEnkPmvVvKJVThBV3cD5yGmrAB"
);
export const VALIDATION_REGISTRY_PROGRAM_ID = new PublicKey(
  process.env.VALIDATION_REGISTRY_PROGRAM_ID ||
    "F9FdyQgRxDMTu3xVidGbLrFfFRJ4P7jMSiKf5q6kRzKr"
);
