/**
 * AgentMesh Protocol — Full Demo Flow
 *
 * Ömer'in DeFi analiz agent'ı ↔ Ahmet'in task agent'ı
 *
 * Adımlar:
 * 1. Ahmet görev oluşturur + SOL escrow kilitler
 * 2. Ömer görevi alır → Claude ile analiz → SEAL receipt → validation request
 * 3. Ahmet sonucu doğrular → escrow açılır → Ömer ödeme alır
 */
import { computeTaskHash } from "../../sdk/src/seal";
import { createTask, verifyAndPay } from "./ahmet-agent";
import { processTask } from "./omer-agent";
import { ahmetKeypair, omerKeypair, connection } from "./config";

async function printBalances(label: string) {
  const omerBal = await connection.getBalance(omerKeypair.publicKey);
  const ahmetBal = await connection.getBalance(ahmetKeypair.publicKey);
  console.log(`\n💰 Bakiyeler [${label}]:`);
  console.log(`   Ömer:  ${(omerBal / 1e9).toFixed(4)} SOL`);
  console.log(`   Ahmet: ${(ahmetBal / 1e9).toFixed(4)} SOL\n`);
}

async function main() {
  console.log("╔════════════════════════════════════════╗");
  console.log("║     AgentMesh Protocol — Demo Flow     ║");
  console.log("╚════════════════════════════════════════╝\n");
  console.log("Ömer  (provider):", omerKeypair.publicKey.toString());
  console.log("Ahmet (requester):", ahmetKeypair.publicKey.toString());

  await printBalances("başlangıç");

  // Görev tanımı
  const taskDescription =
    "Solana ekosisteminde en yüksek TVL'ye sahip 3 protokolü listele " +
    "ve her birinin güvenlik geçmişini kısaca değerlendir.";

  const taskHash = computeTaskHash(taskDescription);

  // ─── Adım 1: Ahmet escrow oluşturur ───────────────────────────
  console.log("─── ADIM 1: Ahmet Escrow Oluşturuyor ───");
  await createTask(taskDescription);

  // ─── Adım 2: Ömer'in agent'ı görevi alır ve işler ─────────────
  console.log("\n─── ADIM 2: Ömer'in Agent'ı Görevi İşliyor ───");
  await processTask(taskDescription, ahmetKeypair.publicKey, taskHash);

  // ─── Adım 3: Ahmet doğrular ve escrow açılır ──────────────────
  console.log("\n─── ADIM 3: Ahmet Doğrular ve Ödeme Yapılır ───");
  await verifyAndPay(taskHash);

  await printBalances("sonuç");

  console.log("✅ AgentMesh demo tamamlandı!");
  console.log("   → Ömer'in agent'ı iş yaptı ve trustless ödeme aldı");
  console.log("   → Ahmet iş kanıtını on-chain doğruladı");
  console.log("   → Arada hiçbir merkezi platform olmadı");
}

main().catch(console.error);
