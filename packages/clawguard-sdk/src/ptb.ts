import { Transaction } from "@mysten/sui/transactions";
import { normalizeSuiAddress } from "@mysten/sui/utils";

/**
 * Options for building the protected transfer PTB (Programmable Transaction Block).
 * This PTB atomically: 1) creates ExecutionContext (chain checks skill), 2) pays only if allowed.
 */
export interface BuildProtectedTransferPtbOptions {
  /** ClawGuard package ID (published contract) */
  packageId: string;
  /** SkillRegistry shared object ID */
  registryId: string;
  /** Agent identifier (UTF-8 string, serialized as vector<u8> on chain) */
  agentId: string;
  /** Skill identifier (UTF-8 string, serialized as vector<u8> on chain) */
  skillId: string;
  /** Amount in MIST (1 SUI = 1e9 MIST) */
  amountMist: number | string | bigint;
  /** Recipient Sui address */
  recipient: string;
  /**
   * Sender address (required for building the PTB; must be the address that will sign).
   * Set via plugin config or CLAWGUARD_SENDER env.
   */
  sender?: string;
  /**
   * Clock value for execution context (e.g. current timestamp in seconds).
   * Default: Math.floor(Date.now() / 1000)
   */
  clock?: number | bigint;
  /** Gas budget (optional). Default leaves SDK default. */
  gasBudget?: number | string | bigint;
}

const MODULE = "execution_sandbox";

/**
 * Encodes a string as vector<u8> for Move (UTF-8 bytes as number[]).
 */
function toVectorU8(s: string): number[] {
  return Array.from(new TextEncoder().encode(s));
}

/**
 * Builds a PTB that enforces ClawGuard gate: transfer happens only if
 * create_execution_context(registry, agent_id, skill_id, clock) returns allowed=true.
 * Same transaction: [splitCoins, create_execution_context, pay_if_allowed].
 * This achieves mathematical immutability: the chain will abort the entire tx if not allowed.
 *
 * @returns Transaction ready for signing (e.g. wallet.signAndExecuteTransaction)
 */
export function buildProtectedTransferPtb(options: BuildProtectedTransferPtbOptions): Transaction {
  const {
    packageId,
    registryId,
    agentId,
    skillId,
    amountMist,
    recipient,
    sender,
    clock = Math.floor(Date.now() / 1000),
    gasBudget,
  } = options;

  const normalizedPackageId = normalizeSuiAddress(packageId);
  const normalizedRegistryId = normalizeSuiAddress(registryId);
  const normalizedRecipient = normalizeSuiAddress(recipient);
  const normalizedSender = sender ? normalizeSuiAddress(sender) : undefined;

  const tx = new Transaction();

  if (normalizedSender) {
    tx.setSender(normalizedSender);
  }
  if (gasBudget != null) {
    tx.setGasBudget(gasBudget);
  }

  // 1) Split one coin of the requested amount from gas (to be transferred by pay_if_allowed)
  const amount = typeof amountMist === "bigint" ? amountMist : BigInt(amountMist);
  const [coin] = tx.splitCoins(tx.gas, [amount]);

  // 2) Create execution context; chain computes allowed from Registry policy
  const execResult = tx.moveCall({
    target: `${normalizedPackageId}::${MODULE}::create_execution_context`,
    arguments: [
      tx.object(normalizedRegistryId),
      tx.pure.vector("u8", toVectorU8(agentId)),
      tx.pure.vector("u8", toVectorU8(skillId)),
      tx.pure.u64(clock),
    ],
  });
  const execCtx = execResult[0];

  // 3) Gate: only transfer if allowed; otherwise Move aborts (entire PTB fails)
  tx.moveCall({
    target: `${normalizedPackageId}::${MODULE}::pay_if_allowed`,
    arguments: [execCtx, coin, tx.pure.u64(amount), tx.pure.address(normalizedRecipient)],
  });

  return tx;
}
