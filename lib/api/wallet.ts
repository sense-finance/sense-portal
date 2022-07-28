import { ethers } from "ethers";

import { findAddress, getContractByAddressAndAbi } from "@/lib/contracts";
import { formatNetworkName, getNetwork, networkToRpc } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("wallet.ts");

export async function addTokenToWallet(ticker: string): Promise<void> {
  const tokenAddress = await findAddress(ticker, getNetwork());
  const targetContract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const symbol = await targetContract.symbol();
  const decimals = await targetContract.decimals();

  try {
    // @ts-ignore
    const wasAdded = await window.ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: tokenAddress,
          symbol,
          decimals,
        },
      },
    });
    if (!wasAdded) {
      log.error(`Failed to add token ${ticker} to user's wallet`);
    }
  } catch (error) {
    log.error(`Failed to add token ${ticker} to user's wallet`);
  }
}

export async function switchWalletNetwork(network: SupportedNetworks): Promise<void> {
  const rpcUrl = networkToRpc(network);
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
        log.error(`Failed to add network`);
      }
    }
  }
}
