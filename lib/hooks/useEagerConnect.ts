import { useEffect, useState } from "react";
import { useWeb3React } from "@web3-react/core";
import { isMobile } from "react-device-detect";

import { injectedMetaMaskConnector, injectedTallyConnector } from "../connectors";

// https://github.com/NoahZinsmeister/web3-react/tree/v6/example
export default function useEagerConnect(): boolean {
  const { activate, active } = useWeb3React();
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (window.ethereum && !active && !tried) {
      if (window.ethereum.isTally) {
        void injectedTallyConnector.isAuthorized().then((isAuthorized) => {
          if (isAuthorized) {
            activate(injectedTallyConnector, undefined, true).catch(() => {
              setTried(true);
            });
          } else {
            if (isMobile) {
              activate(injectedTallyConnector, undefined, true).catch(() => {
                setTried(true);
              });
            } else {
              setTried(true);
            }
          }
        });
      } else if (window.ethereum.isMetaMask) {
        void injectedMetaMaskConnector.isAuthorized().then((isAuthorized) => {
          if (isAuthorized) {
            activate(injectedMetaMaskConnector, undefined, true).catch(() => {
              setTried(true);
            });
          } else {
            if (isMobile) {
              activate(injectedMetaMaskConnector, undefined, true).catch(() => {
                setTried(true);
              });
            } else {
              setTried(true);
            }
          }
        });
      }
    } else {
      setTried(true);
    }
  }, [activate, active, tried]); // intentionally only running on mount (make sure it's only mounted once :)

  // if the connection worked, wait until we get confirmation of that to flip the flag
  useEffect(() => {
    if (active) {
      setTried(true);
    }
  }, [active]);

  return tried;
}
