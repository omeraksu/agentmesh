use anchor_lang::prelude::*;

#[error_code]
pub enum EscrowError {
    #[msg("Task already active or completed")]
    InvalidTaskStatus,
    #[msg("Deadline expired")]
    DeadlineExpired,
    #[msg("Dispute window still active")]
    DisputeWindowActive,
    #[msg("Only requester can cancel")]
    UnauthorizedCancellation,
    #[msg("Only ValidationRegistry can approve")]
    UnauthorizedValidation,
    #[msg("Payment amount cannot be zero")]
    ZeroAmount,
}
