import { Program, BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { RequestValidationParams, SubmitResponseParams, ValidationRecord } from "./types";

export function getValidationPda(
  taskHash: Uint8Array,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("validation"), Buffer.from(taskHash)],
    programId
  );
}

export class ValidationClient {
  constructor(
    private program: any,
    private programId: PublicKey
  ) {}

  /**
   * Ömer işi bitince SEAL v1 result_hash ile validation talep eder.
   */
  async requestValidation(
    provider: PublicKey,
    params: RequestValidationParams
  ): Promise<string> {
    const [validationPda] = getValidationPda(params.taskHash, this.programId);

    return this.program.methods
      .requestValidation({
        taskHash: Array.from(params.taskHash),
        resultHash: Array.from(params.resultHash),
        requester: params.requester,
      })
      .accounts({
        validation: validationPda,
        provider,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
  }

  /**
   * Requester (Ahmet) veya bağımsız validator çıktıyı onaylar/reddeder.
   */
  async submitResponse(
    authority: PublicKey,
    taskHash: Uint8Array,
    params: SubmitResponseParams
  ): Promise<string> {
    const [validationPda] = getValidationPda(taskHash, this.programId);

    return this.program.methods
      .submitResponse({ score: params.score, approved: params.approved })
      .accounts({ validation: validationPda, authority })
      .rpc();
  }

  async fetchValidation(taskHash: Uint8Array): Promise<ValidationRecord> {
    const [validationPda] = getValidationPda(taskHash, this.programId);
    return this.program.account.validationRecord.fetch(validationPda) as Promise<ValidationRecord>;
  }
}
