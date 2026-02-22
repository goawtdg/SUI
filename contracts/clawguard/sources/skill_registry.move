/// ClawGuard SkillRegistry - Global registry for OpenClaw Skill security verification
/// MVP: skills table, blacklist, admin, events
module clawguard::skill_registry {
    use sui::table::{Self, Table};
    use sui::event;

    /// Verification status: 0=unverified, 1=verified, 2=failed
    const STATUS_UNVERIFIED: u8 = 0;
    #[allow(unused_const)] const STATUS_VERIFIED: u8 = 1;
    #[allow(unused_const)] const STATUS_FAILED: u8 = 2;

    const MAX_RISK_SCORE: u8 = 100;
    const MAX_SUPPLY_CHAIN_DEPTH: u8 = 3;

    const ENotAdmin: u64 = 1;
    const EAlreadyRegistered: u64 = 2;
    const ENotRegistered: u64 = 3;
    const EInvalidRiskScore: u64 = 4;
    const EInvalidSupplyChainDepth: u64 = 5;

    const DEFAULT_MAX_RISK: u8 = 80;

    /// Skill metadata stored in registry
    public struct SkillMetadata has store, drop, copy {
        code_hash: vector<u8>,
        risk_score: u8,
        verification_status: u8,
        supply_chain_depth: u8,
    }

    /// Shared SkillRegistry - one per network. default_max_risk_tolerance is chain-enforced policy (agent cannot override).
    public struct SkillRegistry has key {
        id: sui::object::UID,
        skills: Table<vector<u8>, SkillMetadata>,
        blacklist: Table<vector<u8>, bool>,
        admin: address,
        default_max_risk_tolerance: u8,
    }

    /// Emitted when a skill is registered
    public struct SkillRegistered has copy, drop {
        skill_id: vector<u8>,
        risk_score: u8,
        publisher: address,
    }

    /// Emitted when a skill is blacklisted
    public struct SkillBlacklisted has copy, drop {
        skill_id: vector<u8>,
        admin: address,
    }

    /// Get risk_score for cross-module checks (e.g. execution_sandbox)
    public fun risk_score(metadata: &SkillMetadata): u8 {
        metadata.risk_score
    }

    /// Chain-enforced policy: max risk allowed (agent cannot forge this).
    public fun default_max_risk_tolerance(registry: &SkillRegistry): u8 {
        registry.default_max_risk_tolerance
    }

    /// One-time setup after package publish: create and share SkillRegistry. Call once per network.
    public fun create_skill_registry(ctx: &mut sui::tx_context::TxContext) {
        let sender = sui::tx_context::sender(ctx);
        let skills = table::new<vector<u8>, SkillMetadata>(ctx);
        let blacklist = table::new<vector<u8>, bool>(ctx);
        let registry = SkillRegistry {
            id: sui::object::new(ctx),
            skills,
            blacklist,
            admin: sender,
            default_max_risk_tolerance: DEFAULT_MAX_RISK,
        };
        transfer::share_object(registry);
    }

    /// Admin: set default max risk tolerance (chain policy).
    public fun set_default_max_risk_tolerance(
        registry: &mut SkillRegistry,
        value: u8,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        assert!(sui::tx_context::sender(ctx) == registry.admin, ENotAdmin);
        assert!(value <= MAX_RISK_SCORE, EInvalidRiskScore);
        registry.default_max_risk_tolerance = value;
    }

    /// Init: create and share the SkillRegistry (if package init is used)
    fun init(ctx: &mut sui::tx_context::TxContext) {
        create_skill_registry(ctx);
    }

    /// Register a new skill (admin only for MVP; can add auto_verifier later)
    public fun register_skill(
        registry: &mut SkillRegistry,
        skill_id: vector<u8>,
        code_hash: vector<u8>,
        risk_score: u8,
        supply_chain_depth: u8,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        assert!(sui::tx_context::sender(ctx) == registry.admin, ENotAdmin);
        assert!(risk_score <= MAX_RISK_SCORE, EInvalidRiskScore);
        assert!(supply_chain_depth <= MAX_SUPPLY_CHAIN_DEPTH, EInvalidSupplyChainDepth);
        assert!(!table::contains(&registry.skills, skill_id), EAlreadyRegistered);

        let metadata = SkillMetadata {
            code_hash,
            risk_score,
            verification_status: STATUS_UNVERIFIED,
            supply_chain_depth,
        };
        table::add(&mut registry.skills, skill_id, metadata);

        event::emit(SkillRegistered {
            skill_id,
            risk_score,
            publisher: sui::tx_context::sender(ctx),
        });
    }

    /// Blacklist a skill (admin only)
    public fun blacklist_skill(
        registry: &mut SkillRegistry,
        skill_id: vector<u8>,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        assert!(sui::tx_context::sender(ctx) == registry.admin, ENotAdmin);
        assert!(table::contains(&registry.skills, skill_id), ENotRegistered);

        table::add(&mut registry.blacklist, skill_id, true);

        event::emit(SkillBlacklisted {
            skill_id,
            admin: sui::tx_context::sender(ctx),
        });
    }

    /// Check if skill is blacklisted (public for read)
    public fun is_blacklisted(registry: &SkillRegistry, skill_id: vector<u8>): bool {
        table::contains(&registry.blacklist, skill_id)
    }

    /// Get skill metadata (public for read)
    public fun get_skill_metadata(registry: &SkillRegistry, skill_id: vector<u8>): (SkillMetadata, bool) {
        if (table::contains(&registry.skills, skill_id)) {
            (*table::borrow(&registry.skills, skill_id), true)
        } else {
            (SkillMetadata {
                code_hash: vector::empty<u8>(),
                risk_score: 0,
                verification_status: STATUS_UNVERIFIED,
                supply_chain_depth: 0,
            }, false)
        }
    }

    /// Entry wrapper for CLI / SDK: register skill (skill_id as bytes; use "malicious" or "benign" for demo)
    public fun register_skill_entry(
        registry: &mut SkillRegistry,
        skill_id: vector<u8>,
        code_hash: vector<u8>,
        risk_score: u8,
        supply_chain_depth: u8,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        register_skill(registry, skill_id, code_hash, risk_score, supply_chain_depth, ctx);
    }

    /// Update risk score (admin only, for auto_verifier integration)
    public fun update_risk_score(
        registry: &mut SkillRegistry,
        skill_id: vector<u8>,
        new_risk_score: u8,
        ctx: &mut sui::tx_context::TxContext,
    ) {
        assert!(sui::tx_context::sender(ctx) == registry.admin, ENotAdmin);
        assert!(new_risk_score <= MAX_RISK_SCORE, EInvalidRiskScore);
        assert!(table::contains(&registry.skills, skill_id), ENotRegistered);

        let metadata = table::borrow_mut(&mut registry.skills, skill_id);
        metadata.risk_score = new_risk_score;
    }
}
