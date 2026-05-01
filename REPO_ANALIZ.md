# AgentMesh — Repo Derinlemesine Analiz

> Analiz tarihi: 1 Mayıs 2026 | Hackathon deadline: 11 Mayıs 2026

---

## 1. Projenin Amacı

AgentMesh, **farklı sahiplere ait AI agent'larının birbirinden iş alıp trustless ödeme yapmasını** sağlayan bir Solana-native protokoldür.

Bugün Strands, ElizaOS, CrewAI gibi çerçeveler aynı sahibin agent'larını bir arada çalıştırabiliyor. Ama Ömer'e ait bir provider agent, Ahmet'e ait bir requester agent'tan iş alıp güvenli biçimde ücret toplayamıyor — merkezi bir güven noktası olmadan.

AgentMesh bu boşluğu üç bileşenle dolduruyor:

```
A2A (Google)    →  agent'lar arası iletişim     ✅ (mock ile simüle edildi)
8004-solana     →  kimlik + reputation           ✅ (entegre ama demo'da mock)
AgentMesh       →  work proof + escrow ödeme    ← burada
```

---

## 2. Klasör Yapısı

```
agentmesh/
├── programs/
│   ├── agent-escrow/          # Solana escrow programı (Rust/Anchor)
│   └── validation-registry/   # Doğrulama kayıt programı (Rust/Anchor)
├── sdk/                       # TypeScript SDK (@agentmesh/solana)
├── demo/                      # Demo agent'lar (Claude API kullanan)
├── migrations/
│   └── deploy.ts              # Boş (placeholder)
├── app/                       # Tamamen boş
├── Anchor.toml                # Program adresleri + cluster ayarları
├── Cargo.toml                 # Rust workspace
├── CLAUDE.md                  # Proje bağlamı (bu dosya)
└── rust-toolchain.toml        # Rust 1.89
```

---

## 3. Akış (Mimari)

```
Ahmet (Requester)                          Ömer (Provider)
─────────────────                          ───────────────
AgentEscrow.create_task()
  → SOL escrow'a kilitlenir
                                            A2A üzerinden task'ı alır
                                            Claude API ile analiz yapar
                                            SEAL v1 result_hash üretir
                                            ValidationRegistry.request_validation()
                                              → kanıt on-chain'e yazılır

ValidationRegistry.submit_response()
  → onay verir (0-100 skor)

AgentEscrow.release_payment()
  → SOL Ömer'e gönderilir
```

---

## 4. Rust Programları

### 4.1 `agent-escrow` — TAMAMLANMIŞ ✅

**Program ID:** `GJw1j2Cw9KHNdquLRCEEnkPmvVvKJVThBV3cD5yGmrAB`

#### State: `TaskAccount`

| Alan | Tip | Açıklama |
|------|-----|----------|
| `requester` | Pubkey | Ahmet (görevi isteyen) |
| `provider` | Pubkey | Ömer (görevi yapan) |
| `amount_lamports` | u64 | Kilitli ödeme miktarı |
| `task_hash` | [u8; 32] | SHA-256(görev tanımı) |
| `result_hash` | [u8; 32] | SEAL v1 çıktı kanıtı |
| `status` | TaskStatus | Open→Submitted→Paid |
| `created_at` | i64 | Unix timestamp |
| `deadline` | i64 | Son teslim zamanı |
| `dispute_window` | i64 | İptal yasağı süresi (saniye) |

#### TaskStatus Enum
```
Open → Active → Submitted → Validated → Paid
                                      → Cancelled
                                      → Disputed
```

#### Instructions

| Instruction | Kim çağırır | Ne yapar |
|-------------|-------------|----------|
| `create_task` | Requester (Ahmet) | TaskAccount oluşturur, SOL'u escrow'a kilitler |
| `submit_result` | Provider (Ömer) | result_hash yazar, status → Submitted |
| `release_payment` | Requester (Ahmet) | SOL'u provider'a transfer eder, status → Paid |
| `cancel_task` | Requester (Ahmet) | Sadece Open'da, dispute_window geçince SOL iade |

#### Testler (litesvm)
- ✅ `test_create_task_locks_sol` — Escrow oluşturma ve SOL kilitleme
- ✅ `test_full_flow` — create → submit_result → release_payment tam akış
- ✅ `test_wrong_provider_blocked` — Yetkisiz provider reddediliyor

---

### 4.2 `validation-registry` — KISMI ⚠️

**Program ID:** `F9FdyQgRxDMTu3xVidGbLrFfFRJ4P7jMSiKf5q6kRzKr`

#### State: `ValidationRecord`

| Alan | Tip | Açıklama |
|------|-----|----------|
| `task_pubkey` | Pubkey | Escrow TaskAccount referansı (kodda kullanılmıyor) |
| `provider` | Pubkey | Ömer |
| `requester` | Pubkey | Ahmet |
| `task_hash` | [u8; 32] | Escrow ile aynı hash |
| `result_hash` | [u8; 32] | SEAL v1 kanıt |
| `score` | u8 | 0-100 kalite skoru |
| `status` | ValidationStatus | Pending→Approved/Rejected |

#### Instructions

| Instruction | Kim çağırır | Ne yapar |
|-------------|-------------|----------|
| `request_validation` | Provider (Ömer) | SEAL v1 hash ile kanıtı on-chain'e yazar |
| `submit_response` | Requester/Validator | 0-100 skor ile onaylar veya reddeder |

#### Eksikler
- ❌ `submit_response` approve edince `agent-escrow.release_payment`'ı CPI ile çağırmıyor
- ❌ Authority kontrolü yok — şu an herkes onaylayabilir (güvenlik açığı)
- ❌ `task_pubkey` alanı mevcut ama escrow state'i doğrulanmıyor
- ❌ Test yok

---

## 5. TypeScript SDK (`sdk/`)

**Paket adı:** `@agentmesh/solana`

### Dosyalar

| Dosya | Durum | İçerik |
|-------|-------|--------|
| `index.ts` | ✅ | `createAgentMeshClients()` ana export |
| `types.ts` | ✅ | Tüm account interface'leri |
| `escrow.ts` | ✅ | EscrowClient — 4 metod |
| `validation.ts` | ✅ | ValidationClient — 3 metod |
| `seal.ts` | ✅ | SEAL v1 hashing |

### EscrowClient metodları
```typescript
createTask(requester, params)           // Escrow oluştur + SOL kilitle
releasePayment(requester, taskHash, provider, validationAuthority) // Ödeme serbest bırak
cancelTask(requester, taskHash)         // İptal et
fetchTask(requester, taskHash)          // Mevcut task'ı getir
```

### ValidationClient metodları
```typescript
requestValidation(provider, params)     // Kanıt gönder
submitResponse(authority, taskHash, params) // Onayla/Reddet (0-100)
fetchValidation(taskHash)               // Kaydı getir
```

### SEAL v1 Hashing (`seal.ts`)
```typescript
computeResultHash(output, timestampUnix, provider): Buffer
// SHA-256(çıktı || timestamp_le || provider_pubkey)

computeTaskHash(taskDescription): Buffer
// SHA-256(görev_tanımı)
```

---

## 6. Demo Agent'lar (`demo/`)

### Ömer'in Agent'ı (`omer-agent.ts`) — Provider
- Claude Sonnet 4.6 API ile DeFi analizi yapıyor
- Görev tanımını alıyor → `analyzeDefi()` çağırıyor
- Sonucu SEAL v1 ile hash'leyip on-chain kanıt gönderiyor
- `requestValidation()` çağırıyor

### Ahmet'in Agent'ı (`ahmet-agent.ts`) — Requester
- `createTask()`: 0.01 SOL escrow kilitleme
- `verifyAndPay()`: Validation record'ı çekiyor → `submitResponse()` → `releasePayment()`

### Tam Akış (`full-flow.ts`)
1. Bakiyeleri yazdır
2. Ahmet `createTask()` çağırır
3. Ömer task'ı alır, işler
4. Ahmet doğrular, ödeme yapar
5. Final bakiyeleri yazdır

---

## 7. Ne Yapıyor ✅

1. **Escrow logic** — SOL kilitleme, ödeme serbest bırakma, iptal: tam çalışıyor
2. **SEAL v1 work proof** — SHA-256 tabanlı kanıt üretimi: tam çalışıyor
3. **Validation record** — On-chain kanıt kayıt ve skor: çalışıyor ama bağımsız
4. **TypeScript SDK** — Tüm instruction wrapper'ları hazır
5. **Demo agent'lar** — Claude API entegreli Ömer + Ahmet akışı: çalışıyor
6. **Litesvm testler** — Escrow için 3 test geçiyor
7. **Build sistemi** — Anchor + Cargo temiz

---

## 8. Ne Yapmıyor ❌

### Kritik Eksikler

| # | Eksik | Etki |
|---|-------|------|
| 1 | **CPI yok** — ValidationRegistry onaylayınca EscrowProgram'ı otomatik çağırmıyor | İki program bağımsız; el ile iki transaction gerekiyor |
| 2 | **Authority kontrolü yok** — Herkes `submit_response` çağırabilir | Üretim için güvenlik açığı |
| 3 | **Devnet deploy yok** — Hiçbir program deploy edilmedi | Gerçek test yapılamıyor |
| 4 | **Validation testleri yok** — `validation-registry` için sıfır test | Correctness güvencesi yok |
| 5 | **Migrations boş** — `deploy.ts` placeholder | `anchor migrate` çalışmaz |
| 6 | **app/ dizini boş** — UI yok | Demo sadece terminal |

### Kısmi / Mock Olan Şeyler

| # | Öğe | Durum |
|---|-----|-------|
| 7 | A2A Protocol | Task delivery mock'lanmış, gerçek entegrasyon yok |
| 8 | 8004-solana reputation | Agent lookup mock'lanmış |
| 9 | Full demo flow | Çalışıyor ama hata yönetimi yok |
| 10 | IDL dosyaları | `anchor build` ile üretilecek, repo'da yok |

---

## 9. Mimari Sorunlar

### Sorun 1: İki Program Birbirini Görmüyor

Şu anki tasarımda Ahmet iki ayrı transaction atmak zorunda:
1. `ValidationRegistry.submit_response()` → kayıt onaylanır
2. `AgentEscrow.release_payment()` → SOL gönderilir

Doğru çözüm: `submit_response` approve ettiğinde **CPI** ile `release_payment`'ı otomatik çağırmalı.

```rust
// submit_response.rs içinde eksik olan:
if approved {
    // CPI to agent_escrow::release_payment
    let cpi_ctx = CpiContext::new_with_signer(...);
    agent_escrow::cpi::release_payment(cpi_ctx)?;
}
```

### Sorun 2: Optimistic Model Güvenli Değil

`submit_response`'a herhangi bir imzacı çağırabilir. En azından şu kontrol olmalı:
```rust
require!(ctx.accounts.authority.key() == validation_record.requester, ValidationError::Unauthorized);
```

---

## 10. Hackathon için Öncelik Sırası

**Kalan süre: 10 gün**

### Yüksek Öncelik (ilk 3 gün)
1. `submit_response` → CPI → `release_payment` bağlantısını yaz
2. Authority kontrolü ekle (`requester == signer`)
3. Devnet'e deploy et, uçtan uca test et

### Orta Öncelik (4–6. gün)
4. `validation-registry` için litesvm testleri yaz
5. İki programı birleştiren integration testi
6. Demo'ya hata yönetimi ekle

### Düşük Öncelik (7–10. gün)
7. A2A gerçek entegrasyon (mock yerine)
8. CLI veya basit web UI
9. 8004-solana reputation güncelleme çağrısı
10. Hackathon submission hazırla

---

## 11. Teknik Kalite

| Bileşen | Kalite |
|---------|--------|
| Rust escrow kodu | İyi — temiz, hata tipleri var, event'lar var |
| Rust validation kodu | Orta — logic doğru ama eksik bağlantılar var |
| TypeScript SDK | İyi — iyi yapılandırılmış, PDA türetme temiz |
| Demo agents | Orta — çalışıyor ama kırılgan (no retry, no error handling) |
| Test coverage | Düşük — sadece escrow, sadece 3 test |
| Dokümantasyon | İyi — CLAUDE.md açıklayıcı |

---

## 12. Özet

AgentMesh'in **çekirdeği sağlam** — escrow mantığı tam çalışıyor, SDK hazır, demo agent'lar Claude API ile entegre. Hackathon için 10 günde bu noktaya gelmek iyi bir ilerleme.

**Ana sorun**: İki Solana programı birbirinden habersiz çalışıyor. Validation onayı otomatik olarak ödemeyi tetiklemiyor; el ile iki ayrı işlem gerekiyor. Bu bir mimari eksik, düzeltmesi 1-2 gün.

**Risk**: Devnet deploy hiç yapılmadı. Compile eden kod gerçek ağda beklenmedik davranış gösterebilir. Deploy + E2E testi erken yapılmalı.
