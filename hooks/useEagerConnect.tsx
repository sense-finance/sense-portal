import { useEffect, useState } from "react";
import { useWeb3React } from "@web3-react/core";
import { isMobile } from "react-device-detect";

import { injectedConnector } from "../lib/connectors";

// https://github.com/NoahZinsmeister/web3-react/tree/v6/example
export default function useEagerConnect() {
  const { activate, active } = useWeb3React();

  const [tried, setTried] = useState(false);

  useEffect(() => {
    injectedConnector.isAuthorized().then((isAuthorized: boolean) => {
      if (isAuthorized) {
        activate(injectedConnector, undefined, true).catch(() => {
          setTried(true);
        });
      } else {
        if (isMobile && (window as any).ethereum) {
          activate(injectedConnector, undefined, true).catch(() => {
            setTried(true);
          });
        } else {
          setTried(true);
        }
      }
    });
  }, [activate]); // intentionally only running on mount (make sure it's only mounted once :)

  // if the connection worked, wait until we get confirmation of that to flip the flag
  useEffect(() => {
    if (!tried && active) {
      setTried(true);
    }
  }, [tried, active]);

  return tried;
}
