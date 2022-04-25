/// <reference types="cypress" />

import { ethers } from "ethers";
import { TEST_ACCOUNTS } from "../constants/testaccounts";
import { getProvider, getNetwork } from "lib/network";

export async function sendToken(tokenAddress: string, to: string, amount: number) {
  console.log(getNetwork());
  const provider = getProvider(getNetwork());

  // @ts-ignore
  const signer = new ethers.Wallet(TEST_ACCOUNTS.normal.key, provider);
  const token = new ethers.Contract(tokenAddress, ["function transfer(address,uint256) external"], signer);
  await token.transfer(to, ethers.utils.parseEther(amount.toString()));
}

export async function sendETH(to: string, amount: number) {
  const provider = getProvider(getNetwork());

  // Increase nonce
  const accountNonce =
    "0x" + ((await provider.getTransactionCount(TEST_ACCOUNTS.normal.address)) + 1).toString(16);
  // @ts-ignore
  const signer = new ethers.Wallet(TEST_ACCOUNTS.normal.key, provider);
  await signer.sendTransaction({
    to,
    value: ethers.utils.parseEther(amount.toString()),
    nonce: accountNonce,
  });
}
