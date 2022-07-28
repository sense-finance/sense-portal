import { useEffect } from "react";
import { useWeb3React } from "@web3-react/core";

import { getInjectedConnector } from "../connectors";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("lib/hooks/useInactiveListener.ts");

const handleErrorWithMsg = (message: string) => (error: unknown) => log.error(message, error);

type ActivateFn = ReturnType<typeof useWeb3React>["activate"];
const handleChainChanged = (activate: ActivateFn) => (): void => {
  const injectedConnector = getInjectedConnector();
  if (injectedConnector) {
    activate(injectedConnector, undefined, true).catch(
      handleErrorWithMsg("Failed to activate after chain changed")
    );
  }
};

const handleAccountsChanged =
  (activate: ActivateFn) =>
  (accounts: string[]): void => {
    if (accounts.length === 0) return;

    const injectedConnector = getInjectedConnector();
    if (injectedConnector) {
      activate(injectedConnector, undefined, true).catch(
        handleErrorWithMsg("Failed to activate after accounts changed")
      );
    }
  };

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
      ethereum.on("chainChanged", handleChainChanged(activate));
      ethereum.on("accountsChanged", handleAccountsChanged(activate));

      return (): void => {
        if (ethereum.removeListener) {
          ethereum.removeListener("chainChanged", handleChainChanged(activate));
          ethereum.removeListener("accountsChanged", handleAccountsChanged(activate));
        }
      };
    }

    return undefined;
  }, [active, error, suppress, activate]);
}
