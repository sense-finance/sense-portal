import { ACCOUNTS, ACTIVE_SERIES, INIT_BLOCK } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { targetToTicker } from "@/lib/utils";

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
          // @ts-ignore
          win.__testAddressOverrides = { Periphery: this.peripheryArtifacts.address };
          // @ts-ignore
          win.__testAbiOverrides = { Periphery: this.peripheryArtifacts.abi };

          cy.log(this.peripheryArtifacts);
          cy.findAllByRole("row")
            .should("have.length.at.least", 2)
            .contains(new RegExp(`^${ACTIVE_SERIES.TARGET_NAME}$`, "g")) // Avoid matching e.g. BB_wstETH if the target is wstETH
            .closest("tr")
            .findByRole("button")
            .click();
          cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
          cy.findByRole("dialog").should("be.visible").contains(/term/i);

          cy.log("Approve spending of target");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Mint PTs & YTs");
          cy.findByRole("dialog").should("be.visible").findByTestId("mint-input").click().type("0.5");
          cy.findByRole("button", { name: /mint/i }).click();
          cy.waitForTxSuccess();
        });
      });
  });

  it("should mint PTs & YTs from underlying", function () {
    cy.task("deployPeripheryV2").as("peripheryArtifacts");

    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then(() => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: this.jeffAddress,
          amount: "1",
        });
      })
      .then(() => {
        visitPage(`/rates`, this.jeff).then((win) => {
          // @ts-ignore
          win.__testAddressOverrides = { Periphery: this.peripheryArtifacts.address };
          // @ts-ignore
          win.__testAbiOverrides = { Periphery: this.peripheryArtifacts.abi };

          cy.log(this.peripheryArtifacts);
          cy.findAllByRole("row")
            .should("have.length.at.least", 2)
            .contains(new RegExp(`^${ACTIVE_SERIES.TARGET_NAME}$`)) // Avoid matching e.g. BB_wstETH if the target is wstETH
            .closest("tr")
            .findByRole("button")
            .click();
          cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
          cy.findByRole("dialog").should("be.visible");
          cy.findByTestId("token-selector-trigger").should("be.visible").click();
          cy.findAllByRole("option").last().click();

          cy.log("Approve spending of underlying");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Mint PTs & YTs");
          cy.findByRole("dialog").should("be.visible").findByTestId("mint-input").click().type("0.5");
          cy.findByRole("button", { name: /mint/i }).click();
          cy.waitForTxSuccess();
        });
      });
  });
});
