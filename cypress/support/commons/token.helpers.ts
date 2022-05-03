/// <reference types="cypress" />

import { ethers } from "ethers";

export async function mintTokens(
  provider: ethers.providers.JsonRpcProvider,
  tokenAddress: string,
  recipient: string,
  amount: ethers.BigNumber
) {
  const encodedAmount = ethers.utils.hexlify(ethers.utils.zeroPad(amount.toHexString(), 32));
  for (let i = 0; i < 500; i++) {
    // Try storage slot index
    const index = ethers.utils.solidityKeccak256(
      ["uint256", "uint256"],
      [recipient, i] // key, slot
    );

    const prevStorage = await provider.send("eth_getStorageAt", [tokenAddress, index]);

    await provider.send("hardhat_setStorageAt", [tokenAddress, index, encodedAmount]);
    await provider.send("evm_mine", []);

    const token = new ethers.Contract(
      tokenAddress,
      ["function balanceOf(address) external view returns (uint256)"],
      provider
    );
    const balance = await token.balanceOf(recipient);
    console.log(balance.toString());
    if (balance.eq(amount)) {
      return;
    }

    // This wasn't the right slot, keep searching
    await provider.send("hardhat_setStorageAt", [tokenAddress, index, prevStorage]);
  }
}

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
