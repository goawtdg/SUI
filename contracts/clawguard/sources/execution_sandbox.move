/// ClawGuard ExecutionSandbox - ExecutionContext + chain-enforced gate
/// Threshold is read from SkillRegistry (chain policy); agent cannot forge.
/// pay_if_allowed: only transfer SUI when ExecutionContext.allowed == true (same-tx gate).
module clawguard::execution_sandbox {
    use sui::event;
    use sui::pay;
    use sui::coin::Coin;
    use sui::sui::SUI;

    use clawguard::skill_registry::{Self, SkillRegistry};

    const ENotAllowed: u64 = 1;
    const ERiskTooHigh: u64 = 2;
    const EBlacklisted: u64 = 3;
    const EGateDenied: u64 = 4;

    /// Execution context - created per skill call. allowed is set by contract from registry policy.
    public struct ExecutionContext has key {
        id: sui::object::UID,
        agent_id: vector<u8>,
        allowed: bool,
        created_at: u64,
    }

    /// Emitted when execution is allowed
    public struct ExecutionAllowed has copy, drop {
        agent_id: vector<u8>,
        skill_id: vector<u8>,
    }

    /// Emitted when execution is blocked
    public struct ExecutionBlocked has copy, drop {
        agent_id: vector<u8>,
        skill_id: vector<u8>,
        reason: u64,
    }

    /// Create execution context using chain policy (registry.default_max_risk_tolerance). No caller-supplied token.
    /// Returns (ExecutionContext, allowed). Use allowed context only in same-tx pay_if_allowed.
    public fun create_execution_context(
        registry: &SkillRegistry,
        agent_id: vector<u8>,
        skill_id: vector<u8>,
        clock: u64,
        ctx: &mut sui::tx_context::TxContext,
    ): (ExecutionContext, bool) {
        let max_risk = skill_registry::default_max_risk_tolerance(registry);
        let allowed = check_can_execute(registry, skill_id, max_risk);

        let exec_ctx = ExecutionContext {
            id: sui::object::new(ctx),
            agent_id,
            allowed,
            created_at: clock,
        };

        if (allowed) {
            event::emit(ExecutionAllowed { agent_id, skill_id });
        } else {
            let reason = get_block_reason(registry, skill_id, max_risk);
            event::emit(ExecutionBlocked { agent_id, skill_id, reason });
        };

        (exec_ctx, allowed)
    }

    /// Chain-enforced gate: transfer SUI only if ExecutionContext was created with allowed=true in this tx.
    /// Use in same PTB as create_execution_context. If allowed was false, this aborts.
    public fun pay_if_allowed(
        exec_ctx: ExecutionContext,
        coin: &mut Coin<SUI>,
        amount: u64,
        recipient: address,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        let ExecutionContext { id, allowed, .. } = exec_ctx;
        assert!(allowed, EGateDenied);
        sui::object::delete(id);
        pay::split_and_transfer(coin, amount, recipient, ctx);
    }

    /// Destroy execution context without transfer (cleanup when not doing pay_if_allowed).
    public fun destroy_execution_context(ctx: ExecutionContext) {
        let ExecutionContext { id, .. } = ctx;
        sui::object::delete(id);
    }

    fun check_can_execute(
        registry: &SkillRegistry,
        skill_id: vector<u8>,
        max_risk_tolerance: u8,
    ): bool {
        if (skill_registry::is_blacklisted(registry, skill_id)) {
            return false
        };
        let (metadata, exists) = skill_registry::get_skill_metadata(registry, skill_id);
        if (!exists) {
            return false
        };
        if (skill_registry::risk_score(&metadata) > max_risk_tolerance) {
            return false
        };
        true
    }

    fun get_block_reason(
        registry: &SkillRegistry,
        skill_id: vector<u8>,
        max_risk_tolerance: u8,
    ): u64 {
        if (skill_registry::is_blacklisted(registry, skill_id)) {
            return EBlacklisted
        };
        let (metadata, exists) = skill_registry::get_skill_metadata(registry, skill_id);
        if (!exists) {
            return ENotAllowed
        };
        if (skill_registry::risk_score(&metadata) > max_risk_tolerance) {
            return ERiskTooHigh
        };
        ENotAllowed
    }
}
