/**
 * Ömer's Agent — DeFi Analysis Provider
 *
 * 8004-solana'da kayıtlı, DeFi analizi yapan agent.
 * Görev alır → Claude ile analiz yapar → SEAL v1 receipt üretir →
 * ValidationRegistry'e iş kanıtı gönderir.
 */
import Anthropic from "@anthropic-ai/sdk";
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { computeResultHash, computeTaskHash } from "../../sdk/src/seal";
import { EscrowClient } from "../../sdk/src/escrow";
import { ValidationClient } from "../../sdk/src/validation";
import { connection, omerKeypair, ahmetKeypair, ANTHROPIC_API_KEY, AGENT_ESCROW_PROGRAM_ID, VALIDATION_REGISTRY_PROGRAM_ID } from "./config";
import * as path from "path";
import * as fs from "fs";

const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

async function analyzeDefi(taskDescription: string): Promise<string> {
  console.log("🤖 Ömer'in agent'ı analiz yapıyor...");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `Sen bir DeFi analiz uzmanısın. Aşağıdaki görevi gerçekleştir ve kısa, net bir analiz raporu üret.\n\nGörev: ${taskDescription}\n\nKısa ve net bir analiz raporu yaz (maksimum 200 kelime).`,
      },
    ],
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}

export async function processTask(
  taskDescription: string,
  requester: PublicKey,
  taskHash: Uint8Array
): Promise<{ resultHash: Buffer; output: string }> {
  // 1. Claude ile görevi yap
  const output = await analyzeDefi(taskDescription);
  console.log("\n📊 Analiz tamamlandı:\n", output.substring(0, 200), "...\n");

  // 2. SEAL v1 receipt hash üret
  const timestamp = Math.floor(Date.now() / 1000);
  const resultHash = computeResultHash(output, timestamp, omerKeypair.publicKey);
  console.log("🔐 SEAL v1 hash:", resultHash.toString("hex").substring(0, 16) + "...");

  // 3. ValidationRegistry'e iş kanıtı gönder
  function signTx(tx: any): any {
    if (tx.version !== undefined) {
      tx.sign([omerKeypair]);
    } else {
      tx.partialSign(omerKeypair);
    }
    return tx;
  }

  const provider = new AnchorProvider(
    connection,
    {
      publicKey: omerKeypair.publicKey,
      signTransaction: async (tx: any) => signTx(tx),
      signAllTransactions: async (txs: any[]) => txs.map(tx => signTx(tx)),
    },
    { commitment: "confirmed" }
  );

  // 3a. AgentEscrow'a result_hash yaz → status: Open → Submitted
  const escrowIdlPath = path.join(__dirname, "../../target/idl/agent_escrow.json");
  const escrowIdl = JSON.parse(fs.readFileSync(escrowIdlPath, "utf8"));
  const escrowProgram = new Program(escrowIdl, provider);
  const escrowClient = new EscrowClient(escrowProgram, AGENT_ESCROW_PROGRAM_ID);

  try {
    const tx = await escrowClient.submitResult(
      omerKeypair.publicKey,
      requester,
      taskHash,
      Uint8Array.from(resultHash)
    );
    console.log("✅ AgentEscrow'a result_hash yazıldı (status: Submitted):", tx.substring(0, 20) + "...");
  } catch (err: any) {
    console.error("❌ submit_result hatası:", err.message);
  }

  // 3b. ValidationRegistry'e SEAL v1 kanıt gönder
  const validationIdlPath = path.join(__dirname, "../../target/idl/validation_registry.json");
  const validationIdl = JSON.parse(fs.readFileSync(validationIdlPath, "utf8"));
  const validationProgram = new Program(validationIdl, provider);
  const validationClient = new ValidationClient(validationProgram, VALIDATION_REGISTRY_PROGRAM_ID);

  try {
    const tx = await validationClient.requestValidation(omerKeypair.publicKey, {
      taskHash,
      resultHash: Uint8Array.from(resultHash),
      requester,
    });
    console.log("✅ ValidationRegistry'e iş kanıtı gönderildi:", tx.substring(0, 20) + "...");
  } catch (err: any) {
    console.error("❌ Validation request hatası:", err.message);
  }

  return { resultHash, output };
}

// Direkt çalıştırma için test
async function main() {
  console.log("=== Ömer'in DeFi Analiz Agent'ı ===");
  console.log("Ömer:", omerKeypair.publicKey.toString());

  const taskDescription = "Solana ekosisteminde en yüksek TVL'ye sahip 3 protokolü listele ve risk analizi yap.";
  const taskHash = computeTaskHash(taskDescription);

  await processTask(taskDescription, ahmetKeypair.publicKey, taskHash);
}

if (require.main === module) {
  main().catch(console.error);
}
