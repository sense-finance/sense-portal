// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../support/index.d.ts" />
/// <reference types="cypress" />

import { INIT_BLOCK, ACCOUNTS, MATURED_PT_HOLDER } from "../common/constants";
import { visitPage } from "../common";
import {
  forkNetwork,
  getSigner,
  getTestnetProvider,
  impersonateSigner,
  stopImpersonation,
} from "../common/provider";
import { modalAddressEquals } from "../common/account";

describe("Index Page", () => {
  beforeEach(() => forkNetwork(INIT_BLOCK));

  it("should visit the landing page with the set connected account", () => {
    const jeff = getSigner(ACCOUNTS.JEFF);
    const alice = getSigner(ACCOUNTS.ALICE);

    visitPage("/", jeff).then(async () => {
      modalAddressEquals(await jeff.getAddress());
    });

    visitPage("/", alice).then(async () => {
      modalAddressEquals(await alice.getAddress());
    });

    visitPage("/", null).then(() => {
      cy.findByLabelText("connect wallet").findByText("Connect", { exact: false }).should("exist");
    });
  });

  it("should enable PT redemptions post-maturity", function () {
    cy.wrap(impersonateSigner(MATURED_PT_HOLDER))
      .as("maturedPTHolder")
      .then(() => {
        visitPage(`/`, this.maturedPTHolder).then((win) => {
          // Spy on transactions
          const txSpy = cy
            .spy(win.ethereum as NonNullable<typeof win.ethereum>, "send")
            .withArgs("eth_sendTransaction");

          // Redeem the user's entire PT balance
          cy.findByRole("radio", { name: /principal tokens/i }).click();
          cy.findByRole("button", { name: /manage/i }).click();

          cy.findByRole("menu")
            .should("be.visible")
            .findByRole("menuitem", { name: /redeem$/i })
            .click();

          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.findByText("TX Pending").should("be.visible");
          cy.findByText("Localhost").should("be.visible");

          cy.findByRole("button", { name: /max/i }).click();
          cy.findByRole("button", { name: /redeem/i })
            .should("not.be.disabled")
            .then(async ($redeemButton) => {
              cy.wrap($redeemButton).click();
              const provider = getTestnetProvider();
              cy.waitUntil(
                () => txSpy.returnValues[1] && provider.getTransactionReceipt(txSpy.returnValues[1])
              ).then(async (txReceipt) => {
                // Confirm that the transaction was executed w/o reversion
                // @ts-ignore
                expect(txReceipt.status).to.eq(1);

                // Cleanup so that other tests don't accidently use hardhat's impersonated address
                await stopImpersonation(MATURED_PT_HOLDER);
              });
            });
        });
      });
  });
});
