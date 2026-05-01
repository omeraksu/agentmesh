import { Program, AnchorProvider, BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { CreateTaskParams, TaskAccount } from "./types";

export function getTaskPda(
  requester: PublicKey,
  taskHash: Uint8Array,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("task"), requester.toBuffer(), Buffer.from(taskHash)],
    programId
  );
}

export class EscrowClient {
  constructor(
    private program: any,
    private programId: PublicKey
  ) {}

  /**
   * Ahmet bir görev oluşturur, SOL escrow'a kilitlenir.
   */
  async createTask(
    requester: PublicKey,
    params: CreateTaskParams
  ): Promise<string> {
    const [taskPda] = getTaskPda(requester, params.taskHash, this.programId);

    const tx = await this.program.methods
      .createTask({
        taskHash: Array.from(params.taskHash),
        provider: params.provider,
        amountLamports: new BN(params.amountLamports.toString()),
        deadline: new BN(params.deadlineUnix),
        disputeWindow: new BN(params.disputeWindowSecs),
      })
      .accounts({
        task: taskPda,
        requester,
        provider: params.provider,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return tx;
  }

  /**
   * ValidationRegistry onayı sonrası SOL provider'a geçer.
   * validationAuthority = requester (optimistic model).
   */
  async releasePayment(
    requester: PublicKey,
    taskHash: Uint8Array,
    provider: PublicKey,
    validationAuthority: PublicKey
  ): Promise<string> {
    const [taskPda] = getTaskPda(requester, taskHash, this.programId);

    return this.program.methods
      .releasePayment()
      .accounts({
        task: taskPda,
        validationAuthority,
        provider,
      })
      .rpc();
  }

  /**
   * Sadece Open görevler, dispute window sonrası iptal edilebilir.
   */
  async cancelTask(
    requester: PublicKey,
    taskHash: Uint8Array
  ): Promise<string> {
    const [taskPda] = getTaskPda(requester, taskHash, this.programId);

    return this.program.methods
      .cancelTask()
      .accounts({ task: taskPda, requester })
      .rpc();
  }

  async fetchTask(
    requester: PublicKey,
    taskHash: Uint8Array
  ): Promise<TaskAccount> {
    const [taskPda] = getTaskPda(requester, taskHash, this.programId);
    return this.program.account.taskAccount.fetch(taskPda) as Promise<TaskAccount>;
  }
}
