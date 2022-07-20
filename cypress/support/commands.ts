/// <reference path="../support/index.d.ts" />

import { ethers } from "ethers";

import "@testing-library/cypress/add-commands";
import "cypress-wait-until";

import { SENSE_FIXED_PRECISION } from "@/lib/constants";

import CustomizedEIP1193Bridge from "../common/support/eip1193";

// Sets injected provider up to be a mock ethereum provider with the given signer
Cypress.Commands.overwrite("visit", (original, url, { signer, ...options }) => {
  // @ts-ignore
  return original(url, {
    ...options,
    onBeforeLoad(win) {
      if (options && options.onBeforeLoad) options.onBeforeLoad(win);
      // The way injected browser wallets (e.g. MetaMask) communicate with apps is via
      // an Eip 1193 Bridge `ethereum` object they set on the window. So, to simulate a
      // browser wallet, we set our own custom Bridge backed by a local ethers signer.
      if (signer) {
        win.ethereum = new CustomizedEIP1193Bridge(signer, signer.provider);
        win.ethereum.isMetaMask = true;
      }
    },
  });
});

interface MintTokensParams {
  tokenName: string;
  recipient: string;
  amount: string;
  decimals?: number;
}

Cypress.Commands.add(
  "mintTokens",
  ({ tokenName, recipient, amount, decimals = SENSE_FIXED_PRECISION }: MintTokensParams) => {
    return cy.task("mintTokens", {
      tokenName,
      recipient,
      amount: ethers.utils.parseUnits(amount, decimals),
    });
  }
);

export {};
