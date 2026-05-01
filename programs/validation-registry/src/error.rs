use anchor_lang::prelude::*;

#[error_code]
pub enum ValidationError {
    #[msg("Validation record already exists for this task")]
    AlreadyRequested,
    #[msg("Only provider can request validation")]
    UnauthorizedProvider,
    #[msg("Validation already completed")]
    AlreadyResponded,
    #[msg("Score must be between 0 and 100")]
    InvalidScore,
    #[msg("Result hash cannot be empty")]
    EmptyResultHash,
    #[msg("Only the requester can submit a response")]
    Unauthorized,
}
