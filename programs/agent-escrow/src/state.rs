use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct TaskAccount {
    pub requester: Pubkey,       // Ahmet'in cüzdanı
    pub provider: Pubkey,        // Ömer'in cüzdanı
    pub amount_lamports: u64,    // Kilitli ödeme
    pub task_hash: [u8; 32],     // SHA-256: görev tanımı
    pub result_hash: [u8; 32],   // SHA-256: teslim edilen sonuç
    pub status: TaskStatus,
    pub created_at: i64,
    pub deadline: i64,
    pub dispute_window: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace)]
pub enum TaskStatus {
    Open,
    Active,
    Submitted,
    Validated,
    Paid,
    Cancelled,
    Disputed,
}
