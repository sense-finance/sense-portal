import { useEffect } from "react";
import { useWeb3React } from "@web3-react/core";

import { injectedMetaMaskConnector, injectedTallyConnector } from "../connectors";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("lib/hooks/useInactiveListener.ts");

const handleErrorWithMsg = (message: string) => (error: unknown) => log.error(message, error);

//  https://github.com/Uniswap/uniswap-interface/blob/main/src/hooks/index.ts
/**
 * Use for network and injected - logs user in
 * and out after checking what network they're on
 * @param suppress Suppress useEffect behaviour
 */
export default function useInactiveListener(suppress = false): void {
  const { active, error, activate } = useWeb3React();

  useEffect(() => {
    const { ethereum } = window;

    if (ethereum && ethereum.on && !active && !error && !suppress) {
      const handleChainChanged = (): void => {
        if (ethereum.isTally) {
          activate(injectedTallyConnector, undefined, true).catch(
            handleErrorWithMsg("Failed to activate after chain changed")
          );
        } else if (ethereum.isMetaMask) {
          activate(injectedMetaMaskConnector, undefined, true).catch(
            handleErrorWithMsg("Failed to activate after chain changed")
          );
        }
      };

      const handleAccountsChanged = (accounts: string[]): void => {
        if (accounts.length > 0) {
          if (ethereum.isTally) {
            activate(injectedTallyConnector, undefined, true).catch(
              handleErrorWithMsg("Failed to activate after accounts changed")
            );
          } else if (ethereum.isMetaMask) {
            activate(injectedMetaMaskConnector, undefined, true).catch(
              handleErrorWithMsg("Failed to activate after accounts changed")
            );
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
