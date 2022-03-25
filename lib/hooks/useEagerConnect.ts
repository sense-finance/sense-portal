import { useEffect, useState } from "react";
import { useWeb3React } from "@web3-react/core";
import { isMobile } from "react-device-detect";

import { injectedConnector } from "../connectors";

// https://github.com/NoahZinsmeister/web3-react/tree/v6/example
export default function useEagerConnect(): boolean {
  const { activate, active } = useWeb3React();
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!active && !tried) {
      injectedConnector.isAuthorized().then((isAuthorized: boolean) => {
        if (isAuthorized) {
          setTimeout(() =>
            activate(injectedConnector, undefined, true).catch((err) => {
              setTried(true);
            })
          );
        } else {
          if (isMobile && window.ethereum) {
            activate(injectedConnector, undefined, true).catch(() => {
              setTried(true);
            });
          } else {
            setTried(true);
          }
        }
      });
    }
  }, [activate, active]); // intentionally only running on mount (make sure it's only mounted once :)

  // if the connection worked, wait until we get confirmation of that to flip the flag
  useEffect(() => {
    if (active) {
      setTried(true);
    }
  }, [active]);

  return tried;
}
