import { useEffect } from "react";
import { useWeb3React } from "@web3-react/core";

import { injectedConnector } from "../connectors";

//  https://github.com/Uniswap/uniswap-interface/blob/main/src/hooks/index.ts
/**
 * Use for network and injected - logs user in
 * and out after checking what network theyre on
 */
export default function useInactiveListener(suppress = false): void {
  const { active, error, activate } = useWeb3React(); // specifically using useWeb3React because of what this hook does

  useEffect(() => {
    // @ts-ignore
    const { ethereum } = window;

    if (ethereum && ethereum.on && !active && !error && !suppress) {
      const handleChainChanged = () => {
        console.log("handleChainChanged");
        // eat errors
        activate(injectedConnector, undefined, true).catch((error) => {
          console.error("Failed to activate after chain changed", error);
        });
      };

      const handleAccountsChanged = (accounts: string[]) => {
        console.log("handleAccountsChanged");
        if (accounts.length > 0) {
          // eat errors
          activate(injectedConnector, undefined, true).catch((error) => {
            console.error("Failed to activate after accounts changed", error);
          });
        }
      };

      ethereum.on("chainChanged", handleChainChanged);
      ethereum.on("accountsChanged", handleAccountsChanged);

      return () => {
        if (ethereum.removeListener) {
          ethereum.removeListener("chainChanged", handleChainChanged);
          ethereum.removeListener("accountsChanged", handleAccountsChanged);
        }
      };
    }
    return undefined;
  }, [active, error, suppress, activate]);
}
