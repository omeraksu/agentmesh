import { Program, AnchorProvider } from "@coral-xyz/anchor";
import { Connection, PublicKey, Keypair } from "@solana/web3.js";
import { EscrowClient } from "./escrow";
import { ValidationClient } from "./validation";

export * from "./types";
export * from "./seal";
export * from "./escrow";
export * from "./validation";

export const AGENT_ESCROW_PROGRAM_ID = new PublicKey(
  "GJw1j2Cw9KHNdquLRCEEnkPmvVvKJVThBV3cD5yGmrAB"
);

// validation-registry program ID — anchor keys sync sonrası güncellenir
export const VALIDATION_REGISTRY_PROGRAM_ID = new PublicKey(
  "F9FdyQgRxDMTu3xVidGbLrFfFRJ4P7jMSiKf5q6kRzKr"
);

export interface AgentMeshClients {
  escrow: EscrowClient;
  validation: ValidationClient;
}

/**
 * Ana entry point — connection ve signer ile tüm client'ları döner.
 */
export function createAgentMeshClients(
  connection: Connection,
  wallet: { publicKey: PublicKey; signTransaction: any; signAllTransactions: any }
): AgentMeshClients {
  const provider = new AnchorProvider(connection, wallet as any, {
    commitment: "confirmed",
  });

  // IDL'ler anchor build sonrası target/idl/ altında üretilir
  // Runtime'da yükle
  const escrowIdl = require("../../target/idl/agent_escrow.json");
  const validationIdl = require("../../target/idl/validation_registry.json");

  const escrowProgram = new Program(escrowIdl, provider);
  const validationProgram = new Program(validationIdl, provider);

  return {
    escrow: new EscrowClient(escrowProgram, AGENT_ESCROW_PROGRAM_ID),
    validation: new ValidationClient(validationProgram, VALIDATION_REGISTRY_PROGRAM_ID),
  };
}
