/// <reference types="cypress" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../support/index.d.ts" />

import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner, getTestnetProvider } from "../common/provider";
import { ethersToBn } from "@/lib/bignumber";

describe("Rates Ticker Page", () => {
  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) =>
        cy
          .wrap(jeff.getAddress())
          .as("jeffAddress")
          .then(async (jeffAddress: string) => {
            const underlyingContract = new ethers.Contract(
              ACTIVE_SERIES.UNDERLYING_ADDRESS,
              ["function symbol() public view returns (string)"],
              jeff
            );
            const underlyingName = await underlyingContract.symbol();
            cy.wrap(underlyingName).as("underlyingName");
            cy.mintTokens({
              tokenName: underlyingName,
              recipient: jeffAddress,
              amount: "1000",
            });
          })
      );
  });

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", function () {
    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then(() => {
      cy.mintTokens({
        tokenName: this.underlyingName,
        recipient: this.jeffAddress,
        amount: "100",
      });

      cy.findByText("Balance: 100", { exact: false }).should("exist");
    });
  });

  it(`should preview YTs out from Underlying in correctly`, function () {
    const UNDERLYING_IN = "0.0021";
    const yt = new ethers.Contract(
      ACTIVE_SERIES.YT,
      ["function balanceOf(address) external view returns (uint256)"],
      this.jeff
    );

    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then((win) => {
      // Spy on transactions
      const txSpy = cy
        .spy(win.ethereum as NonNullable<typeof win.ethereum>, "send")
        .withArgs("eth_sendTransaction");

      cy.findByRole("radio", { name: /long/i }).click();

      cy.mintTokens({
        tokenName: this.underlyingName,
        recipient: this.jeffAddress,
        amount: UNDERLYING_IN,
      });

      cy.findByLabelText("amount token in").type(UNDERLYING_IN);
      // Approve the Periphery to spend Jeff's underlying
      cy.findByRole("button", { name: /approve/i }).click();
      // Once the Underlying has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy yield tokens/i })
        .should("not.be.disabled")
        .then(async (buyButton) => {
          // Check that once the buy button is enabled, a single approve tx has been sent
          expect(txSpy.args.length).to.eq(1);

          cy.findByLabelText("amount token out").invoke("val").as("expectedYTsOut");

          const ytBalPre = await yt.balanceOf(this.jeffAddress);

          // Click the buy button and wait until the next transaction is mined
          cy.wrap(buyButton).click();
          cy.waitUntil(
            () => txSpy.returnValues[1] && getTestnetProvider().getTransactionReceipt(txSpy.returnValues[1])
          ).then(async function (txReceipt) {
            // "function" used here so that we can access Cypress (this) context
            // @ts-ignore
            cy.log(`${txReceipt.gasUsed.toString()} gas used to buy YTs`);
            const ytBalPost = await yt.balanceOf(this.jeffAddress);
            expect(ytBalPost.toString()).not.to.be.equal(new BigNumber(0).toString());

            const diff = ethersToBn(ytBalPost.sub(ytBalPre), 18);
            // Check that we projected Jeff's YTs out correctly
            expect(diff).to.be.approxEq(new BigNumber(this.expectedYTsOut));
          });
        });
    });
  });
});
