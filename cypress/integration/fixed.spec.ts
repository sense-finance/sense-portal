import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES, USDC, USDC_DECIMALS } from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { MATURITY_FORMAT } from "@/lib/constants";

describe("Fixed Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1",
        });
      });

    cy.task("setGuarded", { guarded: false });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: ethers.constants.MaxUint256 });
  });

  it("should fix a rate", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    visitPage("/fixed", this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("row")
        .contains(maturity)
        .closest("tr")
        .findByRole("button", { name: /fix rate/i })
        .click();

      cy.findByRole("button", { name: /approve/i }).click();
      cy.waitForTxSuccess();
      cy.findByRole("dialog").should("be.visible").findByLabelText("Enter Amount").click().type("0.5");
      cy.findByRole("button", { name: /buy/i }).click();
      cy.waitForTxSuccess();
    });
  });

  it("should change currency & fix a rate", function () {
    function buyPTs(amount: string): void {
      cy.log(`Buying PTs with ${amount} tokens`);
      cy.findByLabelText("Enter Amount").clear().type(amount);
      // Approve the Periphery to spend Jeff's token
      cy.findByRole("button", { name: /approve/i }).click();
      cy.waitForTxSuccess();

      // Once the Token has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy/i }).should("not.be.disabled").click();
      cy.waitForTxSuccess();
    }

    const TOKEN_AMOUNT_IN = "0.1";
    const TOKEN_AMOUNT_IN_BN = new BigNumber(TOKEN_AMOUNT_IN);

    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage("/fixed", this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("row")
        .contains(maturity)
        .closest("tr")
        .findByRole("button", { name: /fix rate/i })
        .click();
      cy.findByText("Balance: 1", { exact: false }).should("exist");

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change to target & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByTestId("currency-selector-dialog")
        .should("be.visible")
        .findByRole("textbox")
        .click()
        .type(ACTIVE_SERIES.TARGET_NAME);
      cy.findByTestId("currency-selector-dialog")
        .should("be.visible")
        .findByRole("option", { name: new RegExp(ACTIVE_SERIES.TARGET_NAME, "i") })
        .click();

      buyPTs(TOKEN_AMOUNT_IN);

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change back to underlying & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByTestId("currency-selector-dialog")
        .should("be.visible")
        .findByRole("textbox")
        .click()
        .type(ACTIVE_SERIES.UNDERLYING_NAME);
      cy.findByTestId("currency-selector-dialog")
        .should("be.visible")
        .findAllByRole("option", { name: new RegExp(ACTIVE_SERIES.UNDERLYING_NAME, "i") })
        .should("have.length.gt", 1)
        .eq(1)
        .click({ force: true });

      buyPTs(TOKEN_AMOUNT_IN);

      cy.task("mintTokens", {
        tokenAddress: USDC,
        decimals: USDC_DECIMALS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change to a preselected currency & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByTestId("currency-selector-dialog")
        .should("be.visible")
        .findByRole("button", { name: /usdc/i })
        .click();

      buyPTs(TOKEN_AMOUNT_IN);
    });
  });
});
