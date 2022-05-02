/// <reference types="cypress" />

import { ethers } from "ethers";

export async function sendETH(signer: ethers.Signer, to: string, amount: number) {
  // Increase nonce
  const accountNonce = ethers.utils.hexlify(
    (await signer.getTransactionCount(await signer.getAddress())) + 1
  );
  await signer.sendTransaction({
    to,
    value: ethers.utils.parseEther(amount.toString()),
    nonce: accountNonce,
  });
}
