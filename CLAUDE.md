# AgentMesh Protocol

Farklı sahiplere ait agent havuzlarının trustless iş yapıp on-chain ödeme almasını sağlayan Solana-native protokol.

## Neden var?

```
A2A (Google)      → iletişim ✅
8004-solana       → kimlik + reputation ✅  (Validation Registry ❌ archived)
AgentMesh         → work proof + escrow settlement ← burada
```

Strands swarm, ElizaOS multi-agent — hepsi aynı sahip içinde çalışıyor.
Farklı sahiplerin agent'ları ilk kez trustless iş yapıp ödeme alabilecek.

## Hackathon

**Frontier Hackathon — Deadline: 11 Mayıs 2026**

## Mimari

```
Ömer (provider)                    Ahmet (requester)
──────────────────                 ──────────────────
8004-solana: kimlik kayıt          A2A: Ömer'in agent'ını bul
                                   AgentEscrow.create_task() → escrow kilitle
A2A: task al
ValidationRegistry.request_validation()
SEAL v1: result_hash üret
ValidationRegistry.submit_response() → onay
                                   AgentEscrow.release_payment() → ödeme
8004-solana: reputation++
```

## Programlar

### agent-escrow (`programs/agent-escrow/`)
- `create_task` — Ahmet escrow oluşturur, SOL kilitlenir
- `release_payment` — ValidationRegistry onayı sonrası SOL provider'a geçer
- `cancel_task` — Sadece Open task, dispute window sonrası

### validation-registry (`programs/validation-registry/`)
- `request_validation` — Ömer iş bitince SEAL v1 hash ile kanıt gönderir
- `submit_response` — Requester veya validator onaylar/reddeder (0-100 skor)

## TypeScript SDK (`sdk/`)
- `@agentmesh/solana` — create_task, release_payment, request_validation, submit_response wrapperleri
- 8004-solana-ts entegrasyonu — agent lookup için

## Demo (`demo/`)
- `omer-agent.ts` — Claude tabanlı DeFi analiz agent'ı (provider)
- `ahmet-agent.ts` — Task oluşturan ve doğrulayan agent (requester)
- `full-flow.ts` — Uçtan uca demo

## Program Adresleri (Devnet)

| Program | Address |
|---|---|
| AgentEscrow | `GJw1j2Cw9KHNdquLRCEEnkPmvVvKJVThBV3cD5yGmrAB` |
| ValidationRegistry | (anchor keys sync ile güncellenir) |

## Geliştirme

```bash
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"

# Build
anchor build

# Test (litesvm)
anchor test

# Devnet deploy
solana config set --url devnet
solana airdrop 5
anchor deploy

# SDK geliştir
cd sdk && npm install && npm run dev

# Demo çalıştır
cd demo && npm install && npm run full-flow
```

## Entegre edilenler (sıfırdan yazılmadı)

- `8004-solana-ts` — agent kimlik ve reputation okuma
- A2A Protocol — task communication (demo'da mock)
- SEAL v1 pattern — result_hash integrity (8004-solana'dan adapte)

## Öncelik sırası (kalan 10 gün)

1. ValidationRegistry instruction'larını tamamla
2. TypeScript SDK (escrow + validation wrapper)
3. Demo agent'ları (Claude API ile Ömer ve Ahmet)
4. Devnet deploy
5. Demo UI veya CLI
6. Hackathon submission
