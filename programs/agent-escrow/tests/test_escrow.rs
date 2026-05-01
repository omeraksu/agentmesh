use anchor_lang::{prelude::Pubkey, InstructionData, ToAccountMetas};
use litesvm::LiteSVM;
use litesvm::types::FailedTransactionMetadata;
use solana_instruction::Instruction;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;
use solana_sdk_ids::system_program;

use agent_escrow::{
    instruction as ix,
    accounts as accs,
    CreateTaskParams, SubmitResultParams,
    ID as ESCROW_ID,
};

fn task_pda(requester: &Pubkey, task_hash: &[u8; 32]) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[b"task", requester.as_ref(), task_hash],
        &ESCROW_ID,
    )
}

fn send(
    svm: &mut LiteSVM,
    instruction: Instruction,
    signers: &[&Keypair],
) -> Result<(), FailedTransactionMetadata> {
    let hash = svm.latest_blockhash();
    let payer = signers[0].pubkey();
    let msg = Message::new(&[instruction], Some(&payer));
    let tx = Transaction::new(&signers.iter().collect::<Vec<_>>(), msg, hash);
    svm.send_transaction(tx).map(|_| ())
}

fn mock_hash(data: &[u8]) -> [u8; 32] {
    let mut h = [0u8; 32];
    for (i, b) in data.iter().enumerate().take(32) {
        h[i % 32] ^= *b;
    }
    h
}

fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64
}

// ─────────────────────────────────────────────────────────────────────────────

#[test]
fn test_create_task_locks_sol() {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(ESCROW_ID, "../../target/deploy/agent_escrow.so")
        .expect("agent_escrow.so bulunamadı — önce `anchor build` çalıştır");

    let ahmet = Keypair::new();
    let omer  = Keypair::new();
    svm.airdrop(&ahmet.pubkey(), 5_000_000_000).unwrap();

    let task_hash = mock_hash(b"defi analysis task");
    let (task_pda, _) = task_pda(&ahmet.pubkey(), &task_hash);
    let amount = 10_000_000u64;

    let create_ix = Instruction {
        program_id: ESCROW_ID,
        accounts: accs::CreateTask {
            task: task_pda,
            requester: ahmet.pubkey(),
            provider:  omer.pubkey(),
            system_program: system_program::ID,
        }.to_account_metas(None),
        data: ix::CreateTask {
            params: CreateTaskParams {
                task_hash,
                provider: omer.pubkey(),
                amount_lamports: amount,
                deadline: now() + 3600,
                dispute_window: 300,
            },
        }.data(),
    };

    let before = svm.get_account(&ahmet.pubkey()).unwrap().lamports;
    send(&mut svm, create_ix, &[&ahmet]).expect("create_task başarısız");
    let after = svm.get_account(&ahmet.pubkey()).unwrap().lamports;

    assert!(before - after >= amount, "SOL escrow'a geçmedi");
    let task_acc = svm.get_account(&task_pda).unwrap();
    assert!(task_acc.lamports >= amount, "task account SOL tutmuyor");
    println!("✅ create_task: {:.6} SOL kilitlendi", amount as f64 / 1e9);
}

#[test]
fn test_full_flow() {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(ESCROW_ID, "../../target/deploy/agent_escrow.so")
        .expect("agent_escrow.so bulunamadı");

    let ahmet = Keypair::new();
    let omer  = Keypair::new();
    svm.airdrop(&ahmet.pubkey(), 5_000_000_000).unwrap();
    svm.airdrop(&omer.pubkey(),  1_000_000_000).unwrap();

    let task_hash   = mock_hash(b"solana tvl analysis");
    let result_hash = mock_hash(b"Kamino 2.1B, Drift 800M, Raydium 600M");
    let (task_pda, _) = task_pda(&ahmet.pubkey(), &task_hash);
    let amount = 10_000_000u64;

    // 1. Ahmet create_task
    send(&mut svm, Instruction {
        program_id: ESCROW_ID,
        accounts: accs::CreateTask {
            task: task_pda,
            requester: ahmet.pubkey(),
            provider:  omer.pubkey(),
            system_program: system_program::ID,
        }.to_account_metas(None),
        data: ix::CreateTask { params: CreateTaskParams {
            task_hash,
            provider: omer.pubkey(),
            amount_lamports: amount,
            deadline: now() + 3600,
            dispute_window: 300,
        }}.data(),
    }, &[&ahmet]).expect("create_task başarısız");

    // 2. Ömer submit_result
    send(&mut svm, Instruction {
        program_id: ESCROW_ID,
        accounts: accs::SubmitResult {
            task: task_pda,
            provider: omer.pubkey(),
        }.to_account_metas(None),
        data: ix::SubmitResult { params: SubmitResultParams { result_hash }}.data(),
    }, &[&omer]).expect("submit_result başarısız");

    // 3. Ahmet release_payment
    let omer_before = svm.get_account(&omer.pubkey()).unwrap().lamports;
    send(&mut svm, Instruction {
        program_id: ESCROW_ID,
        accounts: accs::ReleasePayment {
            task: task_pda,
            requester: ahmet.pubkey(),
            provider:  omer.pubkey(),
        }.to_account_metas(None),
        data: ix::ReleasePayment {}.data(),
    }, &[&ahmet]).expect("release_payment başarısız");

    let omer_after = svm.get_account(&omer.pubkey()).unwrap().lamports;
    assert!(omer_after > omer_before, "Ömer ödeme almadı");
    println!("✅ full flow: create→submit_result→release_payment");
    println!("   Ömer kazandı: +{:.6} SOL", (omer_after - omer_before) as f64 / 1e9);
}

#[test]
fn test_wrong_provider_blocked() {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(ESCROW_ID, "../../target/deploy/agent_escrow.so")
        .expect("agent_escrow.so bulunamadı");

    let ahmet = Keypair::new();
    let omer  = Keypair::new();
    let evil  = Keypair::new();
    svm.airdrop(&ahmet.pubkey(), 5_000_000_000).unwrap();
    svm.airdrop(&evil.pubkey(),  1_000_000_000).unwrap();

    let task_hash = mock_hash(b"secret task");
    let (task_pda, _) = task_pda(&ahmet.pubkey(), &task_hash);

    send(&mut svm, Instruction {
        program_id: ESCROW_ID,
        accounts: accs::CreateTask {
            task: task_pda,
            requester: ahmet.pubkey(),
            provider:  omer.pubkey(),
            system_program: system_program::ID,
        }.to_account_metas(None),
        data: ix::CreateTask { params: CreateTaskParams {
            task_hash,
            provider: omer.pubkey(),
            amount_lamports: 10_000_000,
            deadline: now() + 3600,
            dispute_window: 300,
        }}.data(),
    }, &[&ahmet]).unwrap();

    let result = send(&mut svm, Instruction {
        program_id: ESCROW_ID,
        accounts: accs::SubmitResult {
            task: task_pda,
            provider: evil.pubkey(),
        }.to_account_metas(None),
        data: ix::SubmitResult { params: SubmitResultParams { result_hash: mock_hash(b"fake") }}.data(),
    }, &[&evil]);

    assert!(result.is_err(), "Evil provider submit edebildi — güvenlik açığı!");
    println!("✅ yetkisiz provider engellendi");
}
