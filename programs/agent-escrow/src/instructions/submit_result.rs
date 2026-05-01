use anchor_lang::prelude::*;
use crate::state::*;
use crate::error::EscrowError;

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct SubmitResultParams {
    pub result_hash: [u8; 32],
}

#[derive(Accounts)]
pub struct SubmitResult<'info> {
    #[account(
        mut,
        seeds = [b"task", task.requester.as_ref(), &task.task_hash],
        bump = task.bump,
        constraint = task.provider == provider.key() @ EscrowError::UnauthorizedValidation,
        constraint = task.status == TaskStatus::Open @ EscrowError::InvalidTaskStatus,
    )]
    pub task: Account<'info, TaskAccount>,

    pub provider: Signer<'info>,
}

pub fn handler(ctx: Context<SubmitResult>, params: SubmitResultParams) -> Result<()> {
    let clock = Clock::get()?;
    require!(clock.unix_timestamp < ctx.accounts.task.deadline, EscrowError::DeadlineExpired);

    let task = &mut ctx.accounts.task;
    task.result_hash = params.result_hash;
    task.status = TaskStatus::Submitted;

    emit!(ResultSubmitted {
        task: task.key(),
        provider: task.provider,
        result_hash: task.result_hash,
    });

    Ok(())
}

#[event]
pub struct ResultSubmitted {
    pub task: Pubkey,
    pub provider: Pubkey,
    pub result_hash: [u8; 32],
}
