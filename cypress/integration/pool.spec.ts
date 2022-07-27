/// <reference types="Cypress" />

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";

describe("Pool Page", () => {
  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress");
  });

  it.only("should maintain settings toggle state", function () {
    cy.task("setGuarded", { guarded: false });
    visitPage("/pool", this.jeff).then(() => {
      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.jeffAddress,
        amount: "10",
      });

      cy.log("Open the Add Liquidity popup");
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /add/i }).click();

      cy.log("Open the settings menu and check the toggle");
      cy.findByTestId("settings-menu-icon").should("be.visible").click();
      cy.findByRole("checkbox").check({ force: true }).should("be.checked");

      cy.log("Reopen the settings menu and make sure the toggle is still checked");
      cy.get("body").type("{esc}");
      cy.findByRole("checkbox").should("not.exist");
      cy.findByTestId("settings-menu-icon").should("be.visible").click();
      cy.findByRole("checkbox").should("be.checked");

      cy.get("body").type("{esc}");
      cy.findByTitle(/close/i).click();

      cy.log("Open the Remove Liquidity popup");
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu")
        .should("be.visible")
        .findByRole("menuitem", { name: /remove/i })
        .click();

      cy.log("Open the settings menu and check the toggle");
      cy.findByTestId("settings-menu-icon").should("be.visible").click();
      cy.findByRole("checkbox").check({ force: true }).should("be.checked");

      cy.log("Reopen the settings menu and make sure the toggle is still checked");
      cy.get("body").type("{esc}");
      cy.findByRole("checkbox").should("not.exist");
      cy.findByTestId("settings-menu-icon").should("be.visible").click();
      cy.findByRole("checkbox").should("be.checked");
    });
  });

  it("should be able to add and remove liqudity from a series", function () {
    cy.task("setGuarded", { guarded: false });
    visitPage("/pool", this.jeff).then(() => {
      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.jeffAddress,
        amount: "10",
      });

      cy.log("Open the Add Liquidity popup");
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /add/i }).click();

      cy.log("Approve spending of WETH");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByTestId(/toast/i).contains(/authorize/i);

      cy.log("Add liquidity");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.1");
      cy.findByRole("button", { name: /add liquidity/i }).click();
      cy.findByTestId(/toast/i).contains(/mined/i);
      cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();

      cy.log("Open the Remove Liquidity popup");
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu")
        .should("be.visible")
        .findByRole("menuitem", { name: /remove/i })
        .click();

      cy.log("Approve spending LP Shares");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByTestId(/toast/i).contains(/authorize/i);

      cy.log("Remove Liquidity");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
      cy.findByRole("button", { name: /remove liquidity/i }).click();
      cy.findByTestId(/toast/i).contains(/mined/i);

      cy.log("Assert PT Balance increases");
      cy.findByRole("dialog").should("be.visible").contains(`pt-${ACTIVE_SERIES.TARGET_NAME}`);
    });
  });
});
