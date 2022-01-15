import globalLog from "@/lib/logger";
import { findAddress, getContractByAddressAndAbi } from "@/lib/contracts";
import { formatNetworkName, getNetwork, networkToRpc } from "@/lib/network";
import { ethers } from "ethers";
import { Account } from "@/types/models";

const log = globalLog.getLogger("wallet.ts");

export async function addTargetToWallet(target: string) {
  const targetAddress = await findAddress(target, getNetwork());
  const targetContract = await getContractByAddressAndAbi(targetAddress, "Token");
  const symbol = await targetContract.symbol();
  const decimals = await targetContract.decimals();

  try {
    // @ts-ignore
    const wasAdded = await window.ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: targetAddress,
          symbol,
          decimals,
        },
      },
    });
    if (!wasAdded) {
      log.debug(`Failed to add Target token ${target} to user's wallet`);
    }
  } catch (error) {
    log.debug(`Failed to add Target token ${target} to user's wallet`);
  }
}

export async function switchWalletNetwork(account: Account) {
  const rpcUrl = networkToRpc(getNetwork());
  const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
  const { chainId } = await provider.getNetwork();

  try {
    // @ts-ignore
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x" + chainId.toString(16) }],
    });
  } catch (switchError) {
    // This error code indicates that the chain has not been added to MetaMask
    if (switchError.code === 4902) {
      try {
        // @ts-ignore
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0x" + chainId.toString(16),
              rpcUrls: [rpcUrl],
              chainName: formatNetworkName(getNetwork()),
            },
          ],
        });
      } catch (addError) {
        log.debug(`Failed to add network to ${account.name}`);
      }
    }
  }
}
