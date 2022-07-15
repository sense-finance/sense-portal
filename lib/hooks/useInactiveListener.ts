import { useEffect } from "react";
import { useWeb3React } from "@web3-react/core";

import { injectedMetaMaskConnector, injectedTallyConnector } from "../connectors";

//  https://github.com/Uniswap/uniswap-interface/blob/main/src/hooks/index.ts
/**
 * Use for network and injected - logs user in
 * and out after checking what network theyre on
 * @param {boolean} suppress Suppress useEffect behaviour
 */
export default function useInactiveListener(suppress = false): void {
  const { active, error, activate } = useWeb3React();

  useEffect(() => {
    const { ethereum } = window;

    if (ethereum && ethereum.on && !active && !error && !suppress) {
      const handleChainChanged = (): void => {
        if (ethereum.isTally) {
          // eat errors
          activate(injectedTallyConnector, undefined, true).catch((error) => {
            console.error("Failed to activate after chain changed", error);
          });
        } else if (ethereum.isMetaMask) {
          // eat errors
          activate(injectedMetaMaskConnector, undefined, true).catch((error) => {
            console.error("Failed to activate after chain changed", error);
          });
        }
      };

      const handleAccountsChanged = (accounts: string[]): void => {
        if (accounts.length > 0) {
          if (ethereum.isTally) {
            // eat errors
            activate(injectedTallyConnector, undefined, true).catch((error) => {
              console.error("Failed to activate after accounts changed", error);
            });
          } else if (ethereum.isMetaMask) {
            // eat errors
            activate(injectedMetaMaskConnector, undefined, true).catch((error) => {
              console.error("Failed to activate after accounts changed", error);
            });
          }
        }
      };

      ethereum.on("chainChanged", handleChainChanged);
      ethereum.on("accountsChanged", handleAccountsChanged);

      return (): void => {
        if (ethereum.removeListener) {
          ethereum.removeListener("chainChanged", handleChainChanged);
          ethereum.removeListener("accountsChanged", handleAccountsChanged);
        }
      };
    }

    return undefined;
  }, [active, error, suppress, activate]);
}
