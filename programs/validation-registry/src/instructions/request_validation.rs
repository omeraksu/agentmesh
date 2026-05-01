use anchor_lang::prelude::*;
use crate::state::*;
use crate::error::ValidationError;

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct RequestValidationParams {
    pub task_hash: [u8; 32],
    pub result_hash: [u8; 32],   // SEAL v1: SHA-256(output + timestamp + provider)
    pub requester: Pubkey,
}

#[derive(Accounts)]
#[instruction(params: RequestValidationParams)]
pub struct RequestValidation<'info> {
    #[account(
        init,
        payer = provider,
        space = 8 + ValidationRecord::INIT_SPACE,
        seeds = [b"validation", params.task_hash.as_ref()],
        bump
    )]
    pub validation: Account<'info, ValidationRecord>,

    #[account(mut)]
    pub provider: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<RequestValidation>, params: RequestValidationParams) -> Result<()> {
    require!(params.result_hash != [0u8; 32], ValidationError::EmptyResultHash);

    let clock = Clock::get()?;
    let v = &mut ctx.accounts.validation;

    v.task_pubkey = Pubkey::default();
    v.provider = ctx.accounts.provider.key();
    v.requester = params.requester;
    v.task_hash = params.task_hash;
    v.result_hash = params.result_hash;
    v.score = 0;
    v.status = ValidationStatus::Pending;
    v.created_at = clock.unix_timestamp;
    v.responded_at = 0;
    v.bump = ctx.bumps.validation;

    emit!(ValidationRequested {
        validation: v.key(),
        provider: v.provider,
        task_hash: v.task_hash,
        result_hash: v.result_hash,
    });

    Ok(())
}

#[event]
pub struct ValidationRequested {
    pub validation: Pubkey,
    pub provider: Pubkey,
    pub task_hash: [u8; 32],
    pub result_hash: [u8; 32],
}
