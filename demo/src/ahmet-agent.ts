/**
 * Ahmet's Agent — Task Requester
 *
 * Görev oluşturur → Ömer'in agent'ını A2A ile bulur (demo'da mock) →
 * Escrow kilitler → Sonucu doğrular → Ödemeyi serbest bırakır.
 */
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { computeTaskHash } from "../../sdk/src/seal";
import { EscrowClient, getTaskPda } from "../../sdk/src/escrow";
import { ValidationClient } from "../../sdk/src/validation";
import { connection, ahmetKeypair, omerKeypair, AGENT_ESCROW_PROGRAM_ID, VALIDATION_REGISTRY_PROGRAM_ID } from "./config";
import * as path from "path";
import * as fs from "fs";

function signTx(tx: any, keypair: any): any {
  // VersionedTransaction has .sign(signers[]), legacy Transaction has .sign(...signers)
  if (tx.version !== undefined) {
    tx.sign([keypair]);
  } else {
    tx.partialSign(keypair);
  }
  return tx;
}

function makeProvider(keypair: any) {
  return new AnchorProvider(
    connection,
    {
      publicKey: keypair.publicKey,
      signTransaction: async (tx: any) => signTx(tx, keypair),
      signAllTransactions: async (txs: any[]) => txs.map(tx => signTx(tx, keypair)),
    },
    { commitment: "confirmed" }
  );
}

export async function createTask(taskDescription: string): Promise<Uint8Array> {
  console.log("=== Ahmet: Görev Oluşturuyor ===");
  console.log("Ahmet:", ahmetKeypair.publicKey.toString());
  console.log("Görev:", taskDescription);

  const taskHash = computeTaskHash(taskDescription);
  const idlPath = path.join(__dirname, "../../target/idl/agent_escrow.json");
  const escrowIdl = JSON.parse(fs.readFileSync(idlPath, "utf8"));
  const escrowProgram = new Program(escrowIdl, makeProvider(ahmetKeypair));
  const escrowClient = new EscrowClient(escrowProgram, AGENT_ESCROW_PROGRAM_ID);

  const deadlineUnix = Math.floor(Date.now() / 1000) + 3600; // 1 saat
  const amountSol = 0.01;

  try {
    const tx = await escrowClient.createTask(ahmetKeypair.publicKey, {
      taskHash,
      provider: omerKeypair.publicKey,
      amountLamports: BigInt(Math.floor(amountSol * 1e9)),
      deadlineUnix,
      disputeWindowSecs: 300, // 5 dakika
    });

    const [taskPda] = getTaskPda(ahmetKeypair.publicKey, taskHash, AGENT_ESCROW_PROGRAM_ID);
    console.log(`✅ Escrow oluşturuldu: ${amountSol} SOL kilitlendi`);
    console.log("Task PDA:", taskPda.toString());
    console.log("Tx:", tx.substring(0, 20) + "...");
  } catch (err: any) {
    console.error("❌ create_task hatası:", err.message);
  }

  return taskHash;
}

export async function verifyAndPay(taskHash: Uint8Array): Promise<void> {
  console.log("\n=== Ahmet: Sonucu Doğruluyor ve Ödüyor ===");

  const validationIdl = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../../target/idl/validation_registry.json"), "utf8")
  );
  const escrowIdl = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../../target/idl/agent_escrow.json"), "utf8")
  );

  const validationClient = new ValidationClient(
    new Program(validationIdl, makeProvider(ahmetKeypair)),
    VALIDATION_REGISTRY_PROGRAM_ID
  );
  const escrowClient = new EscrowClient(
    new Program(escrowIdl, makeProvider(ahmetKeypair)),
    AGENT_ESCROW_PROGRAM_ID
  );

  // 1. ValidationRegistry'deki kaydı kontrol et
  try {
    const record = await validationClient.fetchValidation(taskHash);
    console.log("📋 Validation kaydı bulundu");
    console.log("   Provider:", record.provider.toString().substring(0, 20) + "...");
    console.log("   Status:", JSON.stringify(record.status));
  } catch {
    console.log("⏳ Validation kaydı henüz yok — Ömer'in agent'ı tamamlamadı");
    return;
  }

  // 2. Optimistic model: Ahmet onaylar (production'da bağımsız validator)
  try {
    await validationClient.submitResponse(ahmetKeypair.publicKey, taskHash, {
      score: 85,
      approved: true,
    });
    console.log("✅ Validation onaylandı (skor: 85/100)");
  } catch (err: any) {
    console.log("ℹ️  Submit response:", err.message?.substring(0, 60));
  }

  // 3. Escrow'u aç — ödeme Ömer'e geçer
  try {
    await escrowClient.releasePayment(
      ahmetKeypair.publicKey,
      taskHash,
      omerKeypair.publicKey
    );
    console.log("💸 Ödeme serbest bırakıldı → Ömer'in cüzdanına geçti");
  } catch (err: any) {
    console.log("ℹ️  Release payment:", err.message?.substring(0, 60));
  }
}

async function main() {
  const taskDescription =
    "Solana ekosisteminde en yüksek TVL'ye sahip 3 protokolü listele ve risk analizi yap.";
  await createTask(taskDescription);
}

if (require.main === module) {
  main().catch(console.error);
}
