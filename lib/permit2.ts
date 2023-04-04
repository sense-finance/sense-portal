import { ethers } from "ethers";
import { SignatureTransfer, TokenPermissions } from "@uniswap/permit2-sdk";
import type { PermitTransferFrom, PermitBatchTransferFrom } from "@uniswap/permit2-sdk";
import type { JsonRpcSigner } from "@ethersproject/providers";

import type { Address } from "@/types/models";
import { getNetwork, getProvider, networkToIdMap } from "./network";
import { getContract } from "./contracts";
import { signTypedData } from "@/lib/provider";
import { SupportedNetworks } from "./constants";

interface GeneratePermit2Params {
  tokens: Address[];
  amount: ethers.BigNumber;
  spender: Address;
  signer: JsonRpcSigner;
}

interface Permit {
  sig: string;
  msg: PermitTransferFrom | PermitBatchTransferFrom;
}

function getPermittedFromTokens(
  tokens: Address[],
  amount: ethers.BigNumber
): TokenPermissions | TokenPermissions[] {
  if (tokens.length === 1) {
    return {
      token: tokens[0],
      amount,
    };
  }

  return tokens.map((token) => ({
    token,
    amount,
  }));
}

export function getEmptyPermit(token: Address): Permit {
  return {
    sig: "0x",
    msg: {
      permitted: {
        token,
        amount: ethers.BigNumber.from(0),
      },
      nonce: 0,
      deadline: 0,
      spender: ethers.constants.AddressZero,
    },
  };
}

export async function generatePermit({
  tokens,
  amount,
  spender,
  signer,
}: GeneratePermit2Params): Promise<Permit> {
  const provider = getProvider(getNetwork());
  const block = await provider.getBlock("latest");
  // const deadline = block.timestamp + 20 * 10000; // 20 seconds from now
  const deadline = 1877969551; // FIXME: Only for testing purposes.
  const prevNonce = await signer.getTransactionCount(block.number);
  const message = {
    permitted: getPermittedFromTokens(tokens, amount),
    nonce: prevNonce + 1,
    deadline,
  };

  const permit2Contract = await getContract("Permit2");

  const network = getNetwork();
  const chainId =
    networkToIdMap[network === SupportedNetworks.ETH_LOCALHOST ? SupportedNetworks.ETH_MAINNET : network];
  const { domain, types, values } = SignatureTransfer.getPermitData(
    { ...message, spender } as PermitTransferFrom | PermitBatchTransferFrom,
    permit2Contract.address,
    chainId
  );
  const signature = await signTypedData(signer, domain, types, values);
  return { sig: signature, msg: values };
}
