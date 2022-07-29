/// <reference types="Cypress" />

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";

describe("Pool Page", () => {
  type DialogName = "Add" | "Remove" | "Migrate";

  function openDialog(name: DialogName): void {
    cy.log(`Open the ${name} Liquidity popup`);
    cy.findAllByRole("button", { name: /manage/i })
      .should("have.lengthOf.at.least", 1)
      .first()
      .click();
    cy.findByRole("menu")
      .should("be.visible")
      .findByRole("menuitem", { name: new RegExp(name, "i") })
      .click();
  }

  function addLiquidity(amount: string): void {
    openDialog("Add");

    cy.log("Approve spending of WETH");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByTestId(/toast/i).contains(/authorize/i);

    cy.log("Add liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(amount);
    cy.findByRole("button", { name: /add liquidity/i }).click();
    cy.findByTestId(/toast/i).contains(/mined/i);
    cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();
  }

  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.mintTokens({
          tokenName: "WETH",
          recipient: jeffAddress,
          amount: "10",
        });
      });
  });

  it("should maintain settings toggle state", function () {
    cy.task("setGuarded", { guarded: false });
    visitPage("/pool", this.jeff).then(() => {
      openDialog("Add");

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

      openDialog("Remove");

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
      addLiquidity("0.1");
      openDialog("Remove");

      cy.log("Approve spending LP Shares");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByTestId(/toast/i).contains(/authorize/i);

      cy.log("Remove Liquidity");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
      cy.findByRole("button", { name: /remove liquidity/i }).click();
      cy.findByTestId(/toast/i).contains(/mined/i);

      cy.log("Assert PT Balance increases");
      cy.findByRole("dialog").should("be.visible").contains(`sP-${ACTIVE_SERIES.TARGET_NAME}`);
    });
  });

  it("should reflect the divider's guarded state", function () {
    visitPage("/pool", this.jeff).then(() => {
      openDialog("Add");

      cy.log("Approve spending of WETH");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByTestId(/toast/i).contains(/authorize/i);

      cy.log("Assert the divider is guarded");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("10");
      cy.findByRole("button", { name: /add liquidity/i }).should("be.disabled");

      cy.task("setGuarded", { guarded: false });
      cy.findByRole("button", { name: /add liquidity/i }).should("be.not.disabled");
    });
  });

  it.only("should show price impact warning", function () {
    cy.task("setGuarded", { guarded: false });
    visitPage("/pool", this.jeff).then(() => {
      addLiquidity("10");
      openDialog("Remove");

      cy.log("Approve spending LP Shares");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findAllByTestId(/toast/i)
        .first()
        .contains(/authorize/i);

      cy.log("Set PT selling toggle in the settings menu");
      cy.findByTestId("settings-menu-icon").should("be.visible").click();
      cy.findByRole("checkbox").check({ force: true }).should("be.checked");
      cy.get("body").type("{esc}");

      cy.log("Assert the a high price impact warning is shown");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("1");
      cy.findAllByRole("alert")
        .should("have.lengthOf", 2)
        .first()
        .findByRole("heading", { name: /price impact/i })
        .should("be.visible");
    });
  });
});
