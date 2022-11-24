import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { MATURITY_FORMAT } from "@/lib/constants";
import { setAddressOverride } from "@/lib/contracts";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";

describe("Pool Page", () => {
  type DialogName = "Add" | "Remove" | "Migrate";

  function openDialog(name: DialogName): void {
    cy.log(`Open the ${name} Liquidity popup`);
    cy.contains(ACTIVE_SERIES.TARGET_NAME);
    const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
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
    cy.waitForTxSuccess();
    cy.log("Add liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(amount);
    cy.findByRole("button", { name: /add liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();
  }

  function removeLiquidity(amount: string): void {
    openDialog("Remove");

    cy.log("Approve spending LP Shares");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();
    cy.log("Remove Liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(amount);
    cy.findByRole("button", { name: /remove liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.log("Assert PT Balance increases");
    cy.findByRole("dialog").should("be.visible").contains(`sP-${ACTIVE_SERIES.TARGET_NAME}`);
  }

  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.mintTokens({
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1000",
        });
      });

    cy.task("setGuarded", { guarded: false });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: ethers.constants.MaxUint256 });
  });

  it("should be able to add and remove liqudity from a series", function () {
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    addLiquidity("1");
    removeLiquidity("0.5");
  });

  it("should maintain settings toggle state", function () {
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    openDialog("Add");

    cy.log("Open the settings menu and check the toggle");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("sell-yts-checkbox").check({ force: true }).should("be.checked");

    cy.log("Reopen the settings menu and make sure the toggle is still checked");
    cy.get("body").type("{esc}");
    cy.findByTestId("sell-yts-checkbox").should("not.exist");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("sell-yts-checkbox").should("be.checked");

    cy.get("body").type("{esc}");
    cy.findByTestId("sell-yts-checkbox").should("not.exist");
    cy.findByTitle(/close/i).click();

    openDialog("Remove");

    cy.log("Open the settings menu and check the toggle");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("get-liquidity-in-target-checkbox").check({ force: true }).should("be.checked");

    cy.log("Reopen the settings menu and make sure the toggle is still checked");
    cy.get("body").type("{esc}");
    cy.findByTestId("get-liquidity-in-target-checkbox").should("not.exist");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("get-liquidity-in-target-checkbox").should("be.checked");
  });

  it("should not show guarded launch info when divider is not guarded and cap is MaxUint256", function () {
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    openDialog("Add");

    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();

    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
    cy.findByRole("button", { name: /add liquidity/i }).should("not.be.disabled");
  });

  it("should show guarded launch info when divider is guarded and cap is set", function () {
    cy.mintTokens({
      tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
      recipient: ACTIVE_SERIES.ADAPTER_ADDRESS,
      amount: "100",
    });
    cy.task("setGuarded", { guarded: true });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: "10" });
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    openDialog("Add");

    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();
    cy.findByTestId("issuance-cap").should("be.visible");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
    cy.findByRole("button", { name: /add liquidity/i }).should("be.disabled");
  });

  it("should show price impact warning", function () {
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    addLiquidity("100");
    openDialog("Remove");

    cy.log("Approve spending LP Shares");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();
    cy.log("Set PT selling toggle in the settings menu");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("get-liquidity-in-target-checkbox").check({ force: true }).should("be.checked");
    cy.get("body").type("{esc}");
    cy.findByTestId("get-liquidity-in-target-checkbox").should("not.exist");

    cy.log("Assert that a high price impact warning is shown");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("40");
    cy.findByRole("heading", { name: /price impact/i }).should("be.visible");
  });

  it("should allow combining PTs and YTs after adding and removing liquidity", function () {
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox")
      .should("not.be.disabled")
      .uncheck({ force: true })
      .should("not.be.checked");
    addLiquidity("10");
    removeLiquidity("8");

    cy.log("Navigate to the portfolio and check positions");
    cy.fixture("graph/positions.json")
      .then((positions) => {
        positions.data.autoRollerPositions = [];
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positions).as("positions");
      })
      .then(() => {
        visitPage("/", this.jeff);
        cy.wait("@positions").its("request.body").should("contain", "ytpositions");

        cy.log("Assert that the portfolio balance is visible");
        cy.findAllByTestId("portfolio-summary-text").should("not.contain", "$0");
        cy.findAllByTestId("portfolio-summary-text").should("not.contain", "Not available");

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
        cy.findByRole("dialog")
          .should("be.visible")
          .findAllByRole("button", { name: /max/i })
          .first()
          .click();
        cy.findByRole("button", { name: /combine/i }).click();
        cy.waitForTxSuccess();
        cy.log("Assert PT Balance is zero");
        cy.findByRole("dialog")
          .should("be.visible")
          .contains(/balance: 0.0/i);
      });
  });

  // FIXME: After deploying a mainnet auto-roller, this test needs some tweaks
  // because some addresses are off.
  it.skip("should allow the user to deposit and redeem in auto-roller pools", function () {
    cy.mintTokens({
      tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1000",
    });
    cy.task("deployAutoRoller", {
      target: ACTIVE_SERIES.TARGET_ADDRESS,
      underlying: ACTIVE_SERIES.UNDERLYING_ADDRESS,
    }).then((deploymentData: any) => {
      setAddressOverride("AutoRoller", deploymentData.autoRoller.id);
      cy.fixture("graph/auto-rollers.js")
        .then((autoRollerData) => {
          // Set the address of the auto-roller we just deployed.
          autoRollerData.data.pools[1].autoRoller.id = deploymentData.autoRoller.id;
          // Set `lastSettle` such that the auto-roller is always on cooldown.
          autoRollerData.data.pools[1].autoRoller.lastSettle = dayjs().unix();
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, autoRollerData).as("pools");
          cy.wrap(autoRollerData.data.pools[0]).as("notAR");
          cy.wrap(autoRollerData.data.pools[1]).as("cooldownAR");
        })
        .then(() => {
          visitPage("/pool", this.jeff);
          cy.wait("@pools").its("request.body").should("contain", "poolId");
          cy.findByTestId("only-auto-rollers-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");

          cy.findByTestId("auto-roller-icon").should("be.visible");
          cy.findAllByRole("row").should("have.lengthOf", 3); // 1 for the header, 2 for the pools
          cy.findByTestId("only-auto-rollers-checkbox").check({ force: true }).should("be.checked");
          cy.findAllByRole("row").should("have.lengthOf", 2); // 1 for the header, 1 for the AR

          const cooldownEndTime = dayjs
            .unix(this.cooldownAR.autoRoller.lastSettle + this.cooldownAR.autoRoller.cooldown)
            .utc()
            .format(MATURITY_FORMAT);

          cy.log("Open Deposit liquidity dialog");
          cy.findAllByRole("row")
            .contains(cooldownEndTime)
            .closest("tr")
            .findByRole("button", { name: /manage/i })
            .click();
          cy.findByRole("menu")
            .should("be.visible")
            .findByRole("menuitem", { name: /add liquidity/i })
            .click();

          cy.log("Approve spending of target");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Deposit target into auto-roller");
          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.1");
          cy.findByRole("button", { name: /add liquidity/i }).click();
          cy.waitForTxSuccess();
          cy.get("body").type("{esc}");

          cy.log("Open Redeem liquidity dialog");
          cy.findAllByRole("row")
            .contains(cooldownEndTime)
            .closest("tr")
            .findByRole("button", { name: /manage/i })
            .click();
          cy.findByRole("menu")
            .should("be.visible")
            .findByRole("menuitem", { name: /remove liquidity/i })
            .click();

          cy.log("Approve spending LP Shares");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          cy.log("Remove Liquidity");
          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.05");
          cy.findByRole("button", { name: /remove liquidity/i }).click();
          cy.waitForTxSuccess();
          cy.log("Assert Balance decreases");
          cy.findByRole("dialog")
            .should("be.visible")
            .contains(/balance: 0.05/i);
        });
    });
  });

  it("should allow to deposit, redeem and eject in auto-roller pools", function () {
    cy.mintTokens({
      tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1000",
    });
    visitPage("/pool", this.jeff);
    cy.findByTestId("only-auto-rollers-checkbox").should("not.be.disabled");

    cy.findByTestId("auto-roller-icon").should("be.visible");
    cy.findAllByRole("row").should("have.lengthOf", 2); // 1 for the header, 1 for the AR

    cy.log("Open Deposit liquidity dialog");
    cy.findAllByRole("row")
      .contains("wstETH")
      .closest("tr")
      .findByRole("button", { name: /manage/i })
      .click();
    cy.findByRole("menu")
      .should("be.visible")
      .findByRole("menuitem", { name: /add liquidity/i })
      .click();

    cy.log("Approve spending of target");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();

    cy.log("Deposit target into auto-roller");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.1");
    cy.findByRole("button", { name: /add liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.get("body").type("{esc}");

    cy.log("Open Redeem liquidity dialog");
    cy.findAllByRole("row")
      .contains("wstETH")
      .closest("tr")
      .findByRole("button", { name: /manage/i })
      .click();
    cy.findByRole("menu")
      .should("be.visible")
      .findByRole("menuitem", { name: /remove liquidity/i })
      .click();

    cy.log("Approve spending LP Shares");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();
    cy.log("Redeem Liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.05");
    cy.findByRole("button", { name: /remove liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.log("Assert Balance decreases");
    cy.findByRole("dialog")
      .should("be.visible")
      .contains(/balance: 0.05/i);

    cy.log("Eject Liquidity");
    cy.log("Open the settings menu and check the eject toggle");
    cy.findByTestId("settings-menu-icon").should("be.visible").click();
    cy.findByTestId("eject-toggle-checkbox").check({ force: true }).should("be.checked");
    cy.get("body").type("{esc}");
    cy.findByRole("checkbox").should("not.exist");

    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().clear().type("0.02");
    cy.findByRole("button", { name: /eject liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.log("Assert Balance decreases");
    cy.findByRole("dialog")
      .should("be.visible")
      .contains(/balance: 0.03/i);
  });
});
