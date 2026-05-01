use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct ValidationRecord {
    pub task_pubkey: Pubkey,       // AgentEscrow'daki TaskAccount
    pub provider: Pubkey,          // Ömer'in cüzdanı
    pub requester: Pubkey,         // Ahmet'in cüzdanı
    pub task_hash: [u8; 32],       // Görev tanımının hash'i
    pub result_hash: [u8; 32],     // SEAL v1: teslim edilen sonucun hash'i
    pub score: u8,                 // 0-100 kalite skoru
    pub status: ValidationStatus,
    pub created_at: i64,
    pub responded_at: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace)]
pub enum ValidationStatus {
    Pending,   // Talep edildi, yanıt bekleniyor
    Approved,  // Onaylandı — escrow açılabilir
    Rejected,  // Reddedildi
    Disputed,  // Anlaşmazlık
}
