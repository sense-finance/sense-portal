import { ethers } from "ethers";
import { Address } from "@/types/models";
import { getNetwork, getProvider, networkToIdMap } from "./network";
import { getContract } from "./contracts";
import { TypedDataDomain, TypedDataField } from "@ethersproject/abstract-signer";

interface PermitTransferFrom {
  permitted: {
    token: string;
    amount: ethers.BigNumberish;
  };
  spender: string;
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
  signer: ethers.Signer;
}

interface Permit2Message {
  permitted: {
    token: Address;
    amount: ethers.BigNumber;
  };
  nonce: number;
  deadline: number;
}

export async function generatePermit({
  token,
  amount,
  spender,
  signer,
}: GeneratePermit2Params): Promise<[string, Permit2Message]> {
  const provider = getProvider(getNetwork());
  const block = await provider.getBlock("latest");
  const deadline = block.timestamp + 20; // 20 seconds from now
  const prevNonce = await signer.getTransactionCount(await signer.getAddress());
  const message = {
    permitted: {
      token,
      amount,
    },
    nonce: prevNonce + 1,
    deadline,
  };

  const permit2Contract = await getContract("Permit2");

  const { domain, types, values } = getPermitData({ ...message, spender }, permit2Contract.address);
  // We ignore this error because we know the function exists even though
  // it is experimental.
  // @ts-ignore
  const signature: string = await signer?._signTypedData(domain, types, values);
  return [signature, message];
}
