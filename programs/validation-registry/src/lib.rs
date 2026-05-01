pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use instructions::*;
pub use state::*;

declare_id!("F9FdyQgRxDMTu3xVidGbLrFfFRJ4P7jMSiKf5q6kRzKr");

#[program]
pub mod validation_registry {
    use super::*;

    /// Ömer iş tamamlandığında validation talep eder
    pub fn request_validation(ctx: Context<RequestValidation>, params: RequestValidationParams) -> Result<()> {
        instructions::request_validation::handler(ctx, params)
    }

    /// Validator (veya optimistic: requester) sonucu onaylar
    pub fn submit_response(ctx: Context<SubmitResponse>, params: SubmitResponseParams) -> Result<()> {
        instructions::submit_response::handler(ctx, params)
    }
}
