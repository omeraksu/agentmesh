use anchor_lang::prelude::*;
use anchor_lang::system_program;
use crate::state::*;
use crate::error::EscrowError;

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct CreateTaskParams {
    pub task_hash: [u8; 32],
    pub provider: Pubkey,
    pub amount_lamports: u64,
    pub deadline: i64,
    pub dispute_window: i64,
}

#[derive(Accounts)]
#[instruction(params: CreateTaskParams)]
pub struct CreateTask<'info> {
    #[account(
        init,
        payer = requester,
        space = 8 + TaskAccount::INIT_SPACE,
        seeds = [b"task", requester.key().as_ref(), &params.task_hash],
        bump
    )]
    pub task: Account<'info, TaskAccount>,

    #[account(mut)]
    pub requester: Signer<'info>,

    /// CHECK: provider pubkey — sadece kayıt için
    pub provider: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<CreateTask>, params: CreateTaskParams) -> Result<()> {
    require!(params.amount_lamports > 0, EscrowError::ZeroAmount);

    let clock = Clock::get()?;
    require!(params.deadline > clock.unix_timestamp, EscrowError::DeadlineExpired);

    // SOL'u escrow'a kilitle — mutable borrow'dan önce yap
    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.key(),
            system_program::Transfer {
                from: ctx.accounts.requester.to_account_info(),
                to: ctx.accounts.task.to_account_info(),
            },
        ),
        params.amount_lamports,
    )?;

    let task = &mut ctx.accounts.task;
    task.requester = ctx.accounts.requester.key();
    task.provider = params.provider;
    task.amount_lamports = params.amount_lamports;
    task.task_hash = params.task_hash;
    task.result_hash = [0u8; 32];
    task.status = TaskStatus::Open;
    task.created_at = clock.unix_timestamp;
    task.deadline = params.deadline;
    task.dispute_window = params.dispute_window;
    task.bump = ctx.bumps.task;

    emit!(TaskCreated {
        task: task.key(),
        requester: task.requester,
        provider: task.provider,
        amount_lamports: task.amount_lamports,
        task_hash: task.task_hash,
    });

    Ok(())
}

#[event]
pub struct TaskCreated {
    pub task: Pubkey,
    pub requester: Pubkey,
    pub provider: Pubkey,
    pub amount_lamports: u64,
    pub task_hash: [u8; 32],
}
