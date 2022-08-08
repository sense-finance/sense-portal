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

Cypress.Commands.add("waitForTxSuccess", () => {
  cy.findByTestId("tx-pending-indicator").should("be.visible");
  cy.findByTestId("active-network-name").should("be.visible");
});

export interface MintTokensParams {
  tokenAddress: string;
  recipient: string;
  amount: string;
  decimals?: number;
}

Cypress.Commands.add(
  "mintTokens",
  ({ tokenAddress, recipient, amount, decimals = SENSE_FIXED_PRECISION }: MintTokensParams) => {
    return cy.task("mintTokens", {
      tokenAddress,
      recipient,
      amount: ethers.utils.parseUnits(amount, decimals),
    });
  }
);

// Disables logging of the `fetch` command since it mostly pollutes the logs.
// https://gist.github.com/simenbrekken/3d2248f9e50c1143bf9dbe02e67f5399?permalink_comment_id=4162440#gistcomment-4162440
const origLog = Cypress.log;
// @ts-ignore
Cypress.log = (opts, ...other) => {
  if (opts.displayName === "fetch") return;

  return origLog(opts, ...other);
};

export {};
