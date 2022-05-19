/// <reference types="Cypress" />
/// <reference path="../support/index.d.ts" />import { ethers } from "ethers";
import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";
import { ethersToBn } from "@/lib/bignumber";

describe("Rates Ticker Page", () => {
  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.ALICE))
      .as("alice")
      .then((alice) => alice.getAddress())
      .as("aliceAddress");
  });

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", function () {
    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.alice).then(() => {
      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.aliceAddress,
        amount: "100",
      });

      cy.findByText("Balance: 100", { exact: false }).should("exist");
    });
  });

  it(`should preview YTs out from Underlying in correctly`, function () {
    const UNDERLYING_IN = "0.032";
    const yt = new ethers.Contract(
      ACTIVE_SERIES.YT,
      ["function balanceOf(address) external view returns (uint256)"],
      this.alice
    );

    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.alice).then((win) => {
      // Spy on transactions
      const ethTXSpy = cy.spy(win.ethereum, "send").withArgs("eth_sendTransaction");

      cy.findByRole("radio", { name: /long/i }).click();

      // NOTE: this is sensitive to the INIT_BLOCK in constants
      cy.findByRole("button", { name: /jun/i }).click();
      cy.findByRole("option", { name: /jul/i }).click();

      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.aliceAddress,
        amount: UNDERLYING_IN,
      });

      cy.findByLabelText("amount token in").type(UNDERLYING_IN);
      // Approve the Periphery to spend Alice's WETH
      cy.findByRole("button", { name: /approve/i }).click();
      // Once the Underlying has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy yield tokens/i })
        .should("not.be.disabled")
        .then(async (buyButton) => {
          // Check that once the buy button is enabled, a single approve tx has been sent
          expect(ethTXSpy.args.length).to.eq(1);

          cy.findByLabelText("amount token out").invoke("val").as("expectedYTsOut");

          const ytBalPre = await yt.balanceOf(this.aliceAddress);

          // Click the buy button and wait until the next transaction is mined
          buyButton.click();
          cy.waitUntil(
            () =>
              ethTXSpy.returnValues[1] && getTestnetProvider().getTransactionReceipt(ethTXSpy.returnValues[1])
          ).then(async function (txReceipt) {
            // "function" used here so that we can access Cypress (this) context
            cy.log(`${txReceipt.gasUsed.toString()} gas used to buy YTs`);
            const ytBalPost = await yt.balanceOf(this.aliceAddress);
            const diff = ethersToBn(ytBalPost.sub(ytBalPre), 18);
            // Check that we projected Alice's YTs out correctly
            expect(diff).to.be.approxEq(new BigNumber(this.expectedYTsOut));
          });
        });
    });
  });
});
