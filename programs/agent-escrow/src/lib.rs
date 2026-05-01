pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use instructions::*;
pub use state::*;

declare_id!("GJw1j2Cw9KHNdquLRCEEnkPmvVvKJVThBV3cD5yGmrAB");

#[program]
pub mod agent_escrow {
    use super::*;

    /// Ahmet bir görev oluşturur ve SOL'u escrow'a kilitler
    pub fn create_task(ctx: Context<CreateTask>, params: CreateTaskParams) -> Result<()> {
        instructions::create_task::handler(ctx, params)
    }

    /// Ömer işi bitince result_hash'i escrow'a yazar
    pub fn submit_result(ctx: Context<SubmitResult>, params: SubmitResultParams) -> Result<()> {
        instructions::submit_result::handler(ctx, params)
    }

    /// Ahmet sonucu onaylayınca SOL provider'a geçer
    pub fn release_payment(ctx: Context<ReleasePayment>) -> Result<()> {
        instructions::release_payment::handler(ctx)
    }

    /// Dispute window dolmadan önce Ahmet iptal edebilir
    pub fn cancel_task(ctx: Context<CancelTask>) -> Result<()> {
        instructions::cancel_task::handler(ctx)
    }
}
