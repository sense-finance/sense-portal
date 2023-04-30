import { ACCOUNTS, ACTIVE_SERIES, INIT_BLOCK } from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { targetToTicker } from "@/lib/utils";
import BigNumber from "bignumber.js";

describe("Rates Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
  });

  it("should allow selecting terms", function () {
    visitPage(`/rates`, null).then(() => {
      cy.findAllByRole("row")
        .should("have.length.at.least", 2)
        .contains(targetToTicker(ACTIVE_SERIES.TARGET_NAME))
        .closest("tr")
        .findByRole("button")
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
      cy.findByRole("dialog").should("be.visible").contains(/term/i);

      cy.findByTestId("token-selector-trigger").should("be.visible").click();
      cy.findAllByRole("option").should("have.length.at.least", 1);
    });
  });

  it("should mint PTs & YTs", function () {
    cy.task("deployPeripheryV2").as("peripheryArtifacts");

    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then(() => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
          recipient: this.jeffAddress,
          amount: "1",
        });
      })
      .then(() => {
        visitPage(`/rates`, this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          const AMOUNT_IN = "1";
          const AMOUNT_IN_BN = new BigNumber(AMOUNT_IN);
          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.findAllByRole("row")
            .should("have.length.at.least", 2)
            .contains(new RegExp(`^${ACTIVE_SERIES.TARGET_NAME}$`, "g")) // Avoid matching e.g. BB_wstETH if the target is wstETH
            .closest("tr")
            .findByRole("button")
            .click();
          cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
          cy.findByRole("dialog").should("be.visible").contains(/term/i);

          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Mint PTs & YTs");
          cy.findByRole("dialog")
            .should("be.visible")
            .findByTestId("mint-input")
            .click()
            .clear()
            .type(AMOUNT_IN);
          cy.findByRole("button", { name: /mint/i }).click();
          cy.waitForTxSuccess();

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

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

          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Mint PTs & YTs");
          cy.findByRole("dialog")
            .should("be.visible")
            .findByTestId("mint-input")
            .click()
            .clear()
            .type(AMOUNT_IN);
          cy.findByRole("button", { name: /mint/i }).click();
          cy.waitForTxSuccess();
        });
      });
  });
});
