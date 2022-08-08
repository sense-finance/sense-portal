// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../support/index.d.ts" />
/// <reference types="cypress" />
import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { GRAPH_API_MAINNET, MATURITY_FORMAT } from "@/lib/constants";

describe("Pool Page", () => {
  type DialogName = "Add" | "Remove" | "Migrate";

  function openDialog(name: DialogName): void {
    cy.log(`Open the ${name} Liquidity popup`);
    cy.contains(ACTIVE_SERIES.TARGET_NAME);
    const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).utc().format(MATURITY_FORMAT);
    cy.findAllByRole("row")
      .contains(maturity)
      .closest("tr")
      .findByRole("button", { name: /manage/i })
      .click();
    cy.findByRole("menu")
      .should("be.visible")
      .findByRole("menuitem", { name: new RegExp(name, "i") })
      .click();
  }

  function addLiquidity(amount: string): void {
    openDialog("Add");

    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.log("Add liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(amount);
    cy.findByRole("button", { name: /add liquidity/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");
    cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();
  }

  function removeLiquidity(amount: string): void {
    openDialog("Remove");

    cy.log("Approve spending LP Shares");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.log("Remove Liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(amount);
    cy.findByRole("button", { name: /remove liquidity/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.log("Assert PT Balance increases");
    cy.findByRole("dialog").should("be.visible").contains(`sP-${ACTIVE_SERIES.TARGET_NAME}`);
  }

  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then(async (jeffAddress: string) => {
        const underlyingContract = new ethers.Contract(
          ACTIVE_SERIES.UNDERLYING_ADDRESS,
          ["function symbol() public view returns (string)"],
          this.jeff
        );
        const underlyingName = await underlyingContract.symbol();
        cy.wrap(underlyingName).as("underlyingName");
        cy.mintTokens({
          tokenName: underlyingName,
          recipient: jeffAddress,
          amount: "1000",
        });
      });

    cy.task("setGuarded", { guarded: false });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: ethers.constants.MaxUint256 });
  });

  it("should be able to add and remove liqudity from a series", function () {
    visitPage("/pool", this.jeff);
    addLiquidity("1");
    removeLiquidity("0.5");
  });

  it("should maintain settings toggle state", function () {
    visitPage("/pool", this.jeff);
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
    cy.findByRole("checkbox").should("not.exist");
    cy.findByTitle(/close/i).click();

    openDialog("Remove");

    cy.log("Open the settings menu and check the toggle");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByRole("checkbox").check({ force: true }).should("be.checked");

    cy.log("Reopen the settings menu and make sure the toggle is still checked");
    cy.get("body").type("{esc}");
    cy.findByRole("checkbox").should("not.exist");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findAllByRole("checkbox").first().should("be.checked");
  });

  it("should not show guarded launch info when divider is not guarded and cap is MaxUint256", function () {
    visitPage("/pool", this.jeff);
    openDialog("Add");

    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
    cy.findByRole("button", { name: /add liquidity/i }).should("be.not.disabled");
  });

  it("should show guarded launch info when divider is guarded and cap is set", function () {
    cy.mintTokens({
      tokenName: this.underlyingName,
      recipient: ACTIVE_SERIES.ADAPTER_ADDRESS,
      amount: "100",
    });
    cy.task("setGuarded", { guarded: true });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: "10" });
    visitPage("/pool", this.jeff);
    openDialog("Add");

    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.findByRole("heading", { name: /guarded launch cap/i }).should("be.visible");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
    cy.findByRole("button", { name: /add liquidity/i }).should("be.disabled");
  });

  it("should show price impact warning", function () {
    visitPage("/pool", this.jeff);
    addLiquidity("100");
    openDialog("Remove");

    cy.log("Approve spending LP Shares");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.log("Set PT selling toggle in the settings menu");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByRole("checkbox").check({ force: true }).should("be.checked");
    cy.get("body").type("{esc}");
    cy.findByRole("checkbox").should("not.exist");

    cy.log("Assert that a high price impact warning is shown");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("40");
    cy.findByRole("heading", { name: /price impact/i }).should("be.visible");
  });

  it("should allow combining PTs and YTs after adding and removing liquidity", function () {
    visitPage("/pool", this.jeff);
    addLiquidity("10");
    removeLiquidity("8");

    cy.log("Navigate to the portfolio and check positions");
    cy.intercept("POST", `${GRAPH_API_MAINNET}*`, { fixture: "graph/positions.json" }).as("positions");
    visitPage("/", this.jeff);
    cy.wait("@positions").its("request.body").should("contain", "ytpositions");

    cy.findByRole("radio", { name: /principal tokens/i }).click();
    cy.findAllByRole("button", { name: /manage/i })
      .should("have.lengthOf.at.least", 1)
      .first()
      .click();
    cy.findByRole("menu")
      .should("be.visible")
      .findByRole("menuitem", { name: /exit now/i })
      .click();

    cy.findByRole("dialog")
      .should("be.visible")
      .findByRole("heading", { name: /exit now/i });

    cy.log("Open the settings menu and check the combine toggle");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByRole("checkbox").check({ force: true }).should("be.checked");
    cy.get("body").type("{esc}");
    cy.findByRole("checkbox").should("not.exist");

    cy.log("Combine PTs and YTs");
    cy.findByRole("dialog").should("be.visible").findByRole("button", { name: /max/i }).click();
    cy.findByRole("button", { name: /combine/i }).click();
    cy.findByText("TX Pending").should("be.visible");
    cy.findByText("Localhost").should("be.visible");

    cy.log("Assert PT Balance is zero");
    cy.findByRole("dialog")
      .should("be.visible")
      .contains(/balance: 0.0/i);
  });
});
