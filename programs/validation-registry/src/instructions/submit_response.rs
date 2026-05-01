use anchor_lang::prelude::*;
use crate::state::*;
use crate::error::ValidationError;

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct SubmitResponseParams {
    pub score: u8,
    pub approved: bool,
}

#[derive(Accounts)]
pub struct SubmitResponse<'info> {
    #[account(
        mut,
        seeds = [b"validation", validation.task_hash.as_ref()],
        bump = validation.bump,
        constraint = validation.status == ValidationStatus::Pending @ ValidationError::AlreadyResponded,
        constraint = validation.requester == authority.key() @ ValidationError::Unauthorized,
    )]
    pub validation: Account<'info, ValidationRecord>,

    pub authority: Signer<'info>,
}

pub fn handler(ctx: Context<SubmitResponse>, params: SubmitResponseParams) -> Result<()> {
    require!(params.score <= 100, ValidationError::InvalidScore);

    let clock = Clock::get()?;
    let v = &mut ctx.accounts.validation;

    v.score = params.score;
    v.responded_at = clock.unix_timestamp;
    v.status = if params.approved {
        ValidationStatus::Approved
    } else {
        ValidationStatus::Rejected
    };

    emit!(ValidationResponded {
        validation: v.key(),
        score: v.score,
        approved: params.approved,
        responded_at: v.responded_at,
    });

    Ok(())
}

#[event]
pub struct ValidationResponded {
    pub validation: Pubkey,
    pub score: u8,
    pub approved: bool,
    pub responded_at: i64,
}
