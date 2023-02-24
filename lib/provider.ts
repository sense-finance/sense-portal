// Mostly copied from https://github.com/Uniswap/conedison/tree/0d940416a06fb9c9b6a65b79d0dc8ea074378fed/src
// which implements a `signTypedData` funcion that properly handles some edge cases
// like wallets that do not support EIP-712 (Typed structured data hashing and signing).

import type { ExternalProvider, JsonRpcProvider, Web3Provider } from "@ethersproject/providers";
import WalletConnectProvider from "@walletconnect/ethereum-provider";
import type { TypedDataDomain, TypedDataField } from "@ethersproject/abstract-signer";
import { _TypedDataEncoder } from "@ethersproject/hash";
import type { JsonRpcSigner } from "@ethersproject/providers";
import globalLog from "@/lib/logger";

export const log = globalLog.getLogger("lib/provider.ts");

export type PeerMeta = NonNullable<WalletConnectProvider["connector"]["peerMeta"]>;

export function isWeb3Provider(provider: JsonRpcProvider): provider is Web3Provider {
  return "provider" in provider;
}

export function isWalletConnectProvider(provider: ExternalProvider): provider is WalletConnectProvider {
  return (provider as WalletConnectProvider).isWalletConnect;
}

// These are wallets which do not implement eth_signTypedData_v4, but *do* implement eth_signTypedData.
// They are special-cased so that signing will still use EIP-712 (which is safer for the user).
const WALLETS_LACKING_V4_SUPPORT = ["SafePal Wallet"];

export function getPeerMeta(provider: JsonRpcProvider): PeerMeta | undefined {
  if (isWeb3Provider(provider) && isWalletConnectProvider(provider.provider)) {
    return provider.provider.connector.peerMeta ?? undefined;
  } else {
    return;
  }
}

function supportsV4(provider: JsonRpcProvider): boolean {
  const name = getPeerMeta(provider)?.name;

  // By default, we assume v4 support.
  if (name && WALLETS_LACKING_V4_SUPPORT.includes(name)) {
    return false;
  }

  return true;
}

/**
 * Signs TypedData with EIP-712, if available, or else by falling back to eth_sign.
 * Calls eth_signTypedData_v4, or eth_signTypedData for wallets with incomplete EIP-712 support.
 *
 * @see https://github.com/ethers-io/ethers.js/blob/c80fcddf50a9023486e9f9acb1848aba4c19f7b6/packages/providers/src.ts/json-rpc-provider.ts#L334
 */
export async function signTypedData(
  signer: JsonRpcSigner,
  domain: TypedDataDomain,
  types: Record<string, TypedDataField[]>,
  // Use Record<string, any> for the value to match the JsonRpcSigner._signTypedData signature.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: Record<string, any>
): Promise<string> {
  // Populate any ENS names (in-place)
  const populated = await _TypedDataEncoder.resolveNames(domain, types, value, (name: string) => {
    return signer.provider.resolveName(name) as Promise<string>;
  });

  const method = supportsV4(signer.provider) ? "eth_signTypedData_v4" : "eth_signTypedData";
  const address = (await signer.getAddress()).toLowerCase();
  const message = JSON.stringify(_TypedDataEncoder.getPayload(populated.domain, types, populated.value));

  try {
    return await signer.provider.send(method, [address, message]);
  } catch (error) {
    // If eth_signTypedData is unimplemented, fall back to eth_sign.
    if (typeof error.message === "string" && error.message.match(/not (found|implemented)/i)) {
      log.warn("signTypedData: wallet does not implement EIP-712, falling back to eth_sign", error.message);
      const hash = _TypedDataEncoder.hash(populated.domain, types, populated.value);
      return await signer.provider.send("eth_sign", [address, hash]);
    }
    throw error;
  }
}
