import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";

import { ACCOUNTS, ACTIVE_SERIES, OWNABLE_WSTETH_ADAPTER, USDC, USDC_DECIMALS } from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { MATURITY_FORMAT, SupportedNetworks } from "@/lib/constants";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";
import { getProvider } from "../../lib/network";
import { getAddress } from "ethers/lib/utils";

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
    cy.log("Approve spending of underlying");
    cy.findByRole("button", { name: /approve/i }).click();
    cy.waitForTxSuccess();
    cy.log("Add liquidity");
    cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().clear().type(amount);
    cy.findByRole("button", { name: /add liquidity/i }).click();
    cy.waitForTxSuccess();
  }

  function removeLiquidity(amount: string): void {
    cy.log("Remove Liquidity");
    cy.findByRole("dialog")
      .should("be.visible")
      .findAllByRole("textbox")
      .first()
      .click()
      .clear()
      .type(amount);
    cy.findByRole("button", { name: /remove liquidity/i }).click();
    cy.waitForTxSuccess();
    cy.log("Assert PT Balance increases");
    cy.findByRole("dialog").should("be.visible").contains(`sP-${ACTIVE_SERIES.TARGET_NAME}`);
  }

  beforeEach(function () {
    cy.wrap(getProvider(SupportedNetworks.ETH_MAINNET))
      .as("provider")
      .then(async (provider) => {
        const block = await provider.getBlock("latest");
        forkNetwork(block.number - 20);
      })
      .then(() => {
        cy.wrap(getSigner(ACCOUNTS.JEFF))
          .as("jeff")
          .then((jeff) => jeff.getAddress())
          .as("jeffAddress")
          .then((jeffAddress) => {
            cy.task("mintTokens", {
              tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
              recipient: jeffAddress,
              amount: "10",
            });
          });
      });

    cy.task("setGuarded", { guarded: false });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: ethers.constants.MaxUint256 });
  });

  it("should add liquidity", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          const AMOUNT_IN = "0.1";
          const AMOUNT_IN_BN = new BigNumber(AMOUNT_IN);

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");
          openDialog("Add");
          addLiquidity(AMOUNT_IN);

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
            .click({ force: true });

          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().clear();
          addLiquidity(AMOUNT_IN);

          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().clear();
          addLiquidity(AMOUNT_IN);
        });
      });
  });

  it("should be able to add and remove liqudity from a series", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );
          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");
          openDialog("Add");
          addLiquidity("5");
          cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();

          const AMOUNT_OUT = "1";
          const AMOUNT_OUT_BN = new BigNumber(AMOUNT_OUT);

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_OUT_BN.plus(AMOUNT_OUT_BN.times(0.000000001)).toString(),
          });

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");
          openDialog("Remove");

          cy.log("Approve spending LP Shares");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          removeLiquidity(AMOUNT_OUT);

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_OUT_BN.plus(AMOUNT_OUT_BN.times(0.000000001)).toString(),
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
            .click({ force: true });

          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().clear();
          removeLiquidity(AMOUNT_OUT);

          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_OUT_BN.plus(AMOUNT_OUT_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().clear();
          removeLiquidity(AMOUNT_OUT);
        });
      });
  });

  it("should maintain settings toggle state", function () {
    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff);
        cy.findByTestId("only-rlvs-checkbox")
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
  });

  it("should not show guarded launch info when divider is not guarded and cap is MaxUint256", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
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
      });
  });

  it("should show guarded launch info when divider is guarded and cap is set", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );

    cy.task("mintTokens", {
      tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
      recipient: ACTIVE_SERIES.ADAPTER_ADDRESS,
      amount: "100",
    });
    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        cy.task("setGuarded", { guarded: true });
        cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: "10" });
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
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
      });
  });

  it("should show price impact warning", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");
          openDialog("Add");
          addLiquidity("9");
          cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();
          openDialog("Remove");

          cy.log("Approve spending LP Shares");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          cy.log("Set PT selling toggle in the settings menu");
          cy.findByTestId("settings-menu-icon").should("be.visible").click();
          cy.findByTestId("get-liquidity-in-target-checkbox").check({ force: true }).should("be.checked");
          cy.findByTestId("sell-pts").check({ force: true }).should("be.checked");
          cy.get("body").type("{esc}");
          cy.findByTestId("get-liquidity-in-target-checkbox").should("not.exist");

          cy.log("Assert that a high price impact warning is shown");
          cy.findByRole("dialog")
            .should("be.visible")
            .findAllByRole("button", { name: /max/i })
            .first()
            .click();
          cy.findByRole("heading", { name: /price impact/i }).should("be.visible");
        });
      });
  });

  it("should combine PTs and YTs after adding and removing liquidity", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools.filter(
          (pool) => pool.series.maturity === ACTIVE_SERIES.MATURITY_SECONDS
        );
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .uncheck({ force: true })
            .should("not.be.checked");
          openDialog("Add");
          addLiquidity("9");
          cy.findByRole("dialog").should("be.visible").findByTitle(/close/i).click();
          openDialog("Remove");

          cy.log("Approve spending LP Shares");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          removeLiquidity("8");

          cy.log("Navigate to the portfolio and check positions");
          cy.fixture("graph/positions.json")
            .then((positions) => {
              positions.data.rlvPositions = [];
              positions.data.lpsharePositions = [];
              const activeSeriesData = {
                target: ACTIVE_SERIES.TARGET_ADDRESS,
                underlying: ACTIVE_SERIES.UNDERLYING_ADDRESS,
                yt: ACTIVE_SERIES.YT,
                pt: ACTIVE_SERIES.PT,
                maturity: ACTIVE_SERIES.MATURITY_SECONDS,
                adapter: ACTIVE_SERIES.ADAPTER_ADDRESS,
              };
              positions.data.ytpositions[0].series = {
                ...positions.data.ytpositions[0].series,
                ...activeSeriesData,
              };
              positions.data.ptpositions[0].series = {
                ...positions.data.ptpositions[0].series,
                ...activeSeriesData,
              };
              cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positions).as("positions");
            })
            .then(() => {
              cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
                "peripheryArtifacts"
              );
              visitPage("/", this.jeff).then((win) => {
                augmentWindow(
                  win,
                  { Periphery: this.peripheryArtifacts.address },
                  { Periphery: this.peripheryArtifacts.abi }
                );
                cy.wait("@positions").its("request.body").should("contain", "ytpositions");

                cy.log("Assert that the portfolio balance is visible");
                cy.findAllByTestId("portfolio-summary-text").first().should("not.equal", "$0");
                cy.findAllByTestId("portfolio-summary-text").first().should("not.contain", "Not available");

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

                // Approve PTs
                cy.findByRole("dialog")
                  .should("be.visible")
                  .findByRole("button", { name: /approve/i })
                  .click();
                cy.waitForTxSuccess();

                // Approve YTs
                cy.findByRole("dialog")
                  .should("be.visible")
                  .findByRole("button", { name: /approve/i })
                  .click();
                cy.waitForTxSuccess();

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
        });
      });
  });

  it("should deposit to RLVs", function () {
    cy.task("deployRollerPeripheryV2").as("peripheryArtifacts");

    cy.task("mintTokens", {
      tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1",
    });

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools
          .filter((pool) => pool.rlv)
          .filter((pool) => pool.series.target === ACTIVE_SERIES.TARGET_ADDRESS);
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
        cy.task("setupRPApprovals", {
          rollerPeriphery: this.peripheryArtifacts,
          pool: responsePools[0],
        });
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { RollerPeriphery: this.peripheryArtifacts.address },
            { RollerPeriphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .check({ force: true })
            .should("be.checked");

          cy.findAllByTestId("rlv-icon").should("be.visible");
          cy.findAllByRole("row").should("have.lengthOf.at.least", 2); // 1 for the header, 1 for the AR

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

          const AMOUNT_IN = "1";
          const AMOUNT_IN_BN = new BigNumber(AMOUNT_IN);
          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.log("Approve spending of underlying");
          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();

          cy.log("Deposit underlying into rlv");
          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(AMOUNT_IN);
          cy.findByRole("button", { name: /add liquidity/i }).click();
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
            .click({ force: true });

          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().clear();
          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(AMOUNT_IN);
          cy.findByRole("button", { name: /add liquidity/i }).click();
          cy.waitForTxSuccess();

          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          cy.findByRole("button", { name: /approve/i }).click();
          cy.waitForTxSuccess();
          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().clear();
          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type(AMOUNT_IN);
          cy.findByRole("button", { name: /add liquidity/i }).click();
          cy.waitForTxSuccess();
        });
      });
  });

  it.only("should deposit, redeem and eject in recently deployed RLV pools", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    cy.task("deployRollerPeripheryV2").as("rollerPeripheryArtifacts");

    cy.task("mintTokens", {
      tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1",
    });

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools
          .filter((pool) => pool.rlv?.id === "0xeb9e7e1f892bb2931e8c319d6f10fdf147090818")
          .filter((pool) => pool.series.target === ACTIVE_SERIES.TARGET_ADDRESS);
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
        cy.task("setupRPApprovals", {
          rollerPeriphery: this.rollerPeripheryArtifacts,
          pool: responsePools[0],
        });
        cy.task("setRLVParam", {
          rlv: responsePools[0].rlv,
          param: "PERIPHERY",
          address: this.peripheryArtifacts.address,
        });
      })
      .then(() => {
        cy.task("roll", {
          rlvAddress: getAddress("0xeb9e7e1f892bb2931e8c319d6f10fdf147090818"),
          userAddress: this.jeffAddress,
        }).then(() => {
          visitPage("/pool", this.jeff).then((win) => {
            augmentWindow(
              win,
              {
                RollerPeriphery: this.rollerPeripheryArtifacts.address,
                Periphery: this.peripheryArtifacts.address,
              },
              {
                RollerPeriphery: this.rollerPeripheryArtifacts.abi,
                Periphery: this.peripheryArtifacts.abi,
              }
            );

            cy.findByTestId("only-rlvs-checkbox")
              .should("not.be.disabled")
              .check({ force: true })
              .should("be.checked");

            cy.findAllByTestId("rlv-icon").should("be.visible");
            cy.findAllByRole("row").should("have.lengthOf.at.least", 2); // 1 for the header, 1 for the AR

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

            cy.log("Deposit target into rlv");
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
            cy.findByRole("dialog")
              .should("be.visible")
              .findAllByRole("textbox")
              .first()
              .click()
              .clear()
              .type("0.05");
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

            cy.findByRole("dialog")
              .should("be.visible")
              .findAllByRole("textbox")
              .first()
              .click()
              .clear()
              .type("0.02");
            cy.findByRole("button", { name: /eject liquidity/i }).click();
            cy.waitForTxSuccess();
            cy.log("Assert Balance decreases");
            cy.findByRole("dialog")
              .should("be.visible")
              .contains(/balance: 0.03/i);
          });
        });
      });
  });

  it.skip("should allow to deposit, redeem and eject in RLV pools", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    cy.task("deployRollerPeripheryV2").as("rollerPeripheryArtifacts");

    cy.task("mintTokens", {
      tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1",
    });

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const responsePools = graphResponse.data.pools
          .filter((pool) => pool.rlv)
          .filter((pool) => pool.series.target === ACTIVE_SERIES.TARGET_ADDRESS);
        const pools = { data: { pools: responsePools } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
        cy.task("setupRPApprovals", {
          rollerPeriphery: this.rollerPeripheryArtifacts,
          pool: responsePools[0],
        });
        cy.task("setRLVParam", {
          rlv: responsePools[0].rlv,
          param: "PERIPHERY",
          address: this.peripheryArtifacts.address,
        });
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            {
              RollerPeriphery: this.rollerPeripheryArtifacts.address,
              Periphery: this.peripheryArtifacts.address,
            },
            { RollerPeriphery: this.rollerPeripheryArtifacts.abi, Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .check({ force: true })
            .should("be.checked");

          cy.findAllByTestId("rlv-icon").should("be.visible");
          cy.findAllByRole("row").should("have.lengthOf.at.least", 2); // 1 for the header, 1 for the AR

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

          cy.log("Deposit target into rlv");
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
          cy.findByRole("dialog")
            .should("be.visible")
            .findAllByRole("textbox")
            .first()
            .click()
            .clear()
            .type("0.05");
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

          cy.findByRole("dialog")
            .should("be.visible")
            .findAllByRole("textbox")
            .first()
            .click()
            .clear()
            .type("0.02");
          cy.findByRole("button", { name: /eject liquidity/i }).click();
          cy.waitForTxSuccess();
          cy.log("Assert Balance decreases");
          cy.findByRole("dialog")
            .should("be.visible")
            .contains(/balance: 0.03/i);
        });
      });
  });

  it("should deposit and redeem when on cooldown", function () {
    cy.task("deployRollerPeripheryV2").as("peripheryArtifacts");

    cy.task("mintTokens", {
      tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
      recipient: this.jeffAddress,
      amount: "1",
    });

    cy.fixture("graph/pools.json")
      .then((graphResponse) => {
        const wstETHRLVs = graphResponse.data.pools
          .filter((pool) => !!pool.rlv && pool.series.targetName === "wstETH")
          .map((pool) => ({ ...pool, rlv: { ...pool.rlv, isOnCooldown: true } }));
        const pools = { data: { pools: wstETHRLVs } };
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, pools).as("pools");
        cy.task("setupRPApprovals", {
          rollerPeriphery: this.peripheryArtifacts,
          pool: wstETHRLVs[0],
        });

        cy.task("settleRLV", pools.data.pools[0].rlv.id);
      })
      .then(() => {
        visitPage("/pool", this.jeff).then((win) => {
          augmentWindow(
            win,
            { RollerPeriphery: this.peripheryArtifacts.address },
            { RollerPeriphery: this.peripheryArtifacts.abi }
          );
          cy.findByTestId("only-rlvs-checkbox")
            .should("not.be.disabled")
            .check({ force: true })
            .should("be.checked");

          cy.findAllByTestId("rlv-icon").should("be.visible");
          cy.findAllByRole("row").should("have.lengthOf.at.least", 2); // 1 for the header, 1 for the AR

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

          cy.log("Deposit target into rlv");
          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().type("0.1");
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
          cy.findByRole("dialog").should("be.visible").findAllByRole("textbox").first().click().type("0.05");
          cy.findByRole("button", { name: /remove liquidity/i }).click();
          cy.waitForTxSuccess();
        });
      });
  });
});
