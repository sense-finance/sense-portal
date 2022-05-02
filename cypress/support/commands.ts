import "@testing-library/cypress/add-commands";

import { Eip1193Bridge } from "@ethersproject/experimental";
import { ethers } from "ethers";

import { ChainIDs } from "@/lib/constants";

class CustomizedBridge extends Eip1193Bridge {
  async sendAsync(...args) {
    console.debug("sendAsync called", ...args);
    return this.send(...args);
  }

  async send(...args) {
    console.debug("send called", ...args);
    const isCallbackForm = typeof args[0] === "object" && typeof args[1] === "function";
    let callback;
    let method;
    let params;
    if (isCallbackForm) {
      callback = args[1];
      // eslint-disable-next-line prefer-destructuring
      method = args[0].method;
      // eslint-disable-next-line prefer-destructuring
      params = args[0].params;
    } else {
      method = args[0];
      params = args[1];
    }
    if (method === "eth_requestAccounts" || method === "eth_accounts") {
      const address = await this.signer.getAddress();
      if (isCallbackForm) {
        return callback({ result: [address] });
      }
      return Promise.resolve([address]);
    }
    if (method === "eth_chainId") {
      if (isCallbackForm) {
        return callback(null, { result: ethers.utils.hexlify(ChainIDs.ETH_LOCALHOST) });
      }
      return Promise.resolve(ethers.utils.hexlify(ChainIDs.ETH_LOCALHOST));
    }
    try {
      const result = await super.send(method, params);
      console.debug("result received", method, params, result);
      if (isCallbackForm) {
        return callback(null, { result });
      }
      return result;
    } catch (error) {
      if (isCallbackForm) {
        return callback(error, null);
      }
      throw error;
    }
  }
}

// Sets up the injected provider to be a mock ethereum provider with the given mnemonic/index
Cypress.Commands.overwrite("visit", (original, url, { signer, ...options }) => {
  // @ts-ignore
  return original(url, {
    ...options,
    onBeforeLoad(win) {
      if (options && options.onBeforeLoad) options.onBeforeLoad(win);
      if (signer) win.ethereum = new CustomizedBridge(signer, signer.provider);
    },
  });
});

export {};
