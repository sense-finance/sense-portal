import { ethers } from "ethers";
import { Eip1193Bridge } from "@ethersproject/experimental";

import { ChainIDs } from "@/lib/constants";

export default class CustomizedEIP1193Bridge extends Eip1193Bridge {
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
      // NOTE: the following is a workaround for a gas bug that arises when using the EIP1193 Bridge with
      // cypress. See more here: https://github.com/ethers-io/ethers.js/issues/1683

      // If from is present on eth_call it errors, removing it makes the library set
      // from as the connected wallet which works fine
      if (params && params.length && params[0].from && method === "eth_call") delete params[0].from;
      let result;
      // For sending a transaction if we call send it will error
      // as it wants gasLimit in sendTransaction but hexlify sets the property gas
      // to gasLimit which makes sensd transaction error.
      // This have taken the code from the super method for sendTransaction and altered
      // it slightly to make it work with the gas limit issues.
      if (params && params.length && params[0].from && method === "eth_sendTransaction") {
        // Hexlify will not take gas, must be gasLimit, set this property to be gasLimit
        params[0].gasLimit = params[0].gas;
        delete params[0].gas;
        // If from is present on eth_sendTransaction it errors, removing it makes the library set
        // from as the connected wallet which works fine
        delete params[0].from;
        const req = ethers.providers.JsonRpcProvider.hexlifyTransaction(params[0]);
        // Hexlify sets the gasLimit property to be gas again and send transaction requires gasLimit
        req.gasLimit = req.gas;
        delete req.gas;
        // Send the transaction
        const tx = await this.signer.sendTransaction(req);
        result = tx.hash;
      } else {
        // All other transactions the base class works for
        result = await super.send(method, params);
      }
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
