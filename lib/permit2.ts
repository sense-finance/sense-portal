import { ethers } from "ethers";
import type { Address } from "@/types/models";
import { getNetwork, getProvider, networkToIdMap } from "./network";
import { getContract } from "./contracts";
import { signTypedData } from "@/lib/provider";
import type { TypedDataDomain, TypedDataField } from "@ethersproject/abstract-signer";
import type { JsonRpcSigner } from "@ethersproject/providers";
import { SignatureTransfer } from "@uniswap/permit2-sdk";

interface PermitTransferFrom {
  permitted: {
    token: Address;
    amount: ethers.BigNumberish;
  };
  spender: Address;
  nonce: ethers.BigNumberish;
  deadline: ethers.BigNumberish;
}

type PermitTransferFromData = {
  domain: TypedDataDomain;
  types: Record<string, TypedDataField[]>;
  values: PermitTransferFrom;
};

const PERMIT2_DOMAIN_NAME = "Permit2";

function permit2Domain(permit2Address: string, chainId: number): TypedDataDomain {
  return {
    name: PERMIT2_DOMAIN_NAME,
    chainId,
    verifyingContract: permit2Address,
  };
}

const PERMIT_TRANSFER_FROM_TYPES = {
  PermitTransferFrom: [
    { name: "permitted", type: "TokenPermissions" },
    { name: "spender", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  TokenPermissions: [
    { name: "token", type: "address" },
    { name: "amount", type: "uint256" },
  ],
};

function getPermitData(permit: PermitTransferFrom, permit2Address: string): PermitTransferFromData {
  const domain = permit2Domain(permit2Address, networkToIdMap[getNetwork()]);
  return {
    domain,
    types: PERMIT_TRANSFER_FROM_TYPES,
    values: permit,
  };
}

interface GeneratePermit2Params {
  token: Address;
  amount: ethers.BigNumber;
  spender: Address;
  signer: JsonRpcSigner;
}

export async function generatePermit({
  token,
  amount,
  spender,
  signer,
}: GeneratePermit2Params): Promise<[string, PermitTransferFrom]> {
  const provider = getProvider(getNetwork());
  const block = await provider.getBlock("latest");
  const deadline = block.timestamp + 20; // 20 seconds from now
  const prevNonce = await signer.getTransactionCount(block.number);
  const message = {
    permitted: {
      token,
      amount,
    },
    nonce: prevNonce + 1,
    deadline,
  };

  const permit2Contract = await getContract("Permit2");

  // const { domain, types, values } = getPermitData({ ...message, spender }, permit2Contract.address);
  // const signature = await signTypedData(signer, domain, types, values);
  const { domain, types, values } = SignatureTransfer.getPermitData(
    { ...message, spender },
    permit2Contract.address,
    1
  );
  const signature = await signer._signTypedData(domain, types, values);
  return [signature, values as PermitTransferFrom];
}
