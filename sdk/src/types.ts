import { PublicKey } from "@solana/web3.js";

export interface CreateTaskParams {
  taskHash: Uint8Array;        // SHA-256(task description)
  provider: PublicKey;         // Ömer'in cüzdanı
  amountLamports: bigint;
  deadlineUnix: number;        // Unix timestamp
  disputeWindowSecs: number;   // Kaç saniye sonra iptal açılır
}

export interface TaskAccount {
  requester: PublicKey;
  provider: PublicKey;
  amountLamports: bigint;
  taskHash: number[];
  resultHash: number[];
  status: TaskStatus;
  createdAt: bigint;
  deadline: bigint;
  disputeWindow: bigint;
  bump: number;
}

export type TaskStatus =
  | { open: {} }
  | { active: {} }
  | { submitted: {} }
  | { validated: {} }
  | { paid: {} }
  | { cancelled: {} }
  | { disputed: {} };

export interface RequestValidationParams {
  taskHash: Uint8Array;
  resultHash: Uint8Array;      // SEAL v1: SHA-256(output + timestamp + provider)
  requester: PublicKey;
}

export interface SubmitResponseParams {
  score: number;               // 0-100
  approved: boolean;
}

export interface ValidationRecord {
  taskPubkey: PublicKey;
  provider: PublicKey;
  requester: PublicKey;
  taskHash: number[];
  resultHash: number[];
  score: number;
  status: ValidationStatus;
  createdAt: bigint;
  respondedAt: bigint;
  bump: number;
}

export type ValidationStatus =
  | { pending: {} }
  | { approved: {} }
  | { rejected: {} }
  | { disputed: {} };
