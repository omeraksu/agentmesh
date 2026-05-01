use anchor_lang::prelude::*;
use crate::state::*;
use crate::error::EscrowError;

#[derive(Accounts)]
pub struct ReleasePayment<'info> {
    #[account(
        mut,
        seeds = [b"task", requester.key().as_ref(), &task.task_hash],
        bump = task.bump,
        constraint = task.requester == requester.key() @ EscrowError::UnauthorizedCancellation,
        constraint = task.status == TaskStatus::Submitted @ EscrowError::InvalidTaskStatus,
    )]
    pub task: Account<'info, TaskAccount>,

    /// Ahmet onaylıyor — sadece requester release edebilir
    pub requester: Signer<'info>,

    /// CHECK: provider'a gönderilecek
    #[account(mut, address = task.provider)]
    pub provider: UncheckedAccount<'info>,
}

pub fn handler(ctx: Context<ReleasePayment>) -> Result<()> {
    let task = &mut ctx.accounts.task;

    let amount = task.amount_lamports;
    **task.to_account_info().try_borrow_mut_lamports()? -= amount;
    **ctx.accounts.provider.try_borrow_mut_lamports()? += amount;

    task.status = TaskStatus::Paid;

    emit!(PaymentReleased {
        task: task.key(),
        provider: task.provider,
        amount_lamports: amount,
    });

    Ok(())
}

#[event]
pub struct PaymentReleased {
    pub task: Pubkey,
    pub provider: Pubkey,
    pub amount_lamports: u64,
}
