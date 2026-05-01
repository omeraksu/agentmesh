use anchor_lang::prelude::*;
use crate::state::*;
use crate::error::EscrowError;

#[derive(Accounts)]
pub struct CancelTask<'info> {
    #[account(
        mut,
        seeds = [b"task", requester.key().as_ref(), &task.task_hash],
        bump = task.bump,
        constraint = task.requester == requester.key() @ EscrowError::UnauthorizedCancellation,
        constraint = task.status == TaskStatus::Open @ EscrowError::InvalidTaskStatus,
    )]
    pub task: Account<'info, TaskAccount>,

    #[account(mut)]
    pub requester: Signer<'info>,
}

pub fn handler(ctx: Context<CancelTask>) -> Result<()> {
    let task = &mut ctx.accounts.task;
    let clock = Clock::get()?;

    // Dispute window aktifse iptal engellenir
    let dispute_cutoff = task.created_at + task.dispute_window;
    require!(clock.unix_timestamp > dispute_cutoff, EscrowError::DisputeWindowActive);

    // SOL'u requester'a geri gönder
    let amount = task.amount_lamports;
    **task.to_account_info().try_borrow_mut_lamports()? -= amount;
    **ctx.accounts.requester.to_account_info().try_borrow_mut_lamports()? += amount;

    task.status = TaskStatus::Cancelled;
    Ok(())
}
