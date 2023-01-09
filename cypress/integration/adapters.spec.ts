import {
  ACCOUNTS,
  ACTIVE_SERIES,
  CDAI,
  CFACTORY,
  INIT_BLOCK,
  OWNABLE_WSTETH_ADAPTER,
} from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { SupportedNetworks, WETH_ADDR } from "@/lib/constants";
import { findAddress } from "@/lib/contracts";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";

describe("Adapters Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress");
  });

  it("should see adapters", function () {
    visitPage("/adapters", null).then(() => {
      cy.findAllByText(/wstEth/i).should("be.visible");
    });
  });

  it("should deploy a new adapter", () => {
    const jeff = getSigner(ACCOUNTS.JEFF);
    visitPage("/adapters", jeff).then(() => {
      cy.findByRole("button", { name: /add new adapter/i }).click();

      cy.findByRole("dialog")
        .should("be.visible")
        .findByRole("button", { name: /deploy adapter/i })
        .should("be.disabled");
      cy.findByRole("textbox", { name: /factory/i })
        .click()
        .type(CFACTORY);
      cy.findByRole("textbox", { name: /target/i })
        .click()
        .type(CDAI);
      cy.findByRole("button", { name: /deploy adapter/i }).click();
      cy.waitForTxSuccess();
    });
  });

  it("should be able to sponsor a series", function () {
    cy.mintTokens({
      tokenAddress: WETH_ADDR,
      recipient: this.jeffAddress,
      amount: "1",
    });

    visitPage("/adapters", this.jeff);

    cy.findAllByRole("row")
      .contains(/#11/i)
      .closest("tr")
      .findByRole("button", { name: /sponsor series/i })
      .click();

    cy.findByRole("dialog")
      .should("be.visible")
      .findByRole("button", { name: /approve/i })
      .should("not.be.disabled")
      .click();

    cy.waitForTxSuccess();

    cy.findByRole("button", { name: /sponsor series/i })
      .should("not.be.disabled")
      .click();

    cy.waitForTxSuccess();

    cy.findByRole("dialog")
      .findByRole("button", { name: /already exists/i })
      .should("be.disabled");
  });

  it("should be able to roll a series", function () {
    cy.fixture("graph/adapters.json").then((adaptersData) => {
      const adapter = adaptersData.data.adapterMetas.find((a) => a.id === OWNABLE_WSTETH_ADAPTER);

      cy.mintTokens({
        tokenAddress: adapter.stake,
        recipient: this.jeffAddress,
        amount: "1",
      });

      cy.mintTokens({
        tokenAddress: adapter.target,
        recipient: this.jeffAddress,
        amount: "0.1",
      });

      cy.task("deployAutoRoller", OWNABLE_WSTETH_ADAPTER).then((autoRollerData: any) => {
        adapter.autoRollers = [autoRollerData.autoRoller];
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, adaptersData);
      });

      visitPage("/adapters", this.jeff);

      cy.findAllByRole("row")
        .contains(new RegExp(`#${adapter.number}`))
        .closest("tr")
        .findByRole("button", { name: /roll series/i })
        .click();
    });

    // approve stake
    cy.findByRole("dialog")
      .should("be.visible")
      .findByRole("button", { name: /approve/i })
      .should("not.be.disabled")
      .click();

    cy.waitForTxSuccess();

    // approve target for first deposit
    cy.findByRole("dialog")
      .should("be.visible")
      .findByRole("button", { name: /approve/i })
      .should("not.be.disabled")
      .click();

    cy.waitForTxSuccess();

    cy.findByRole("button", { name: /roll series/i })
      .should("not.be.disabled")
      .click();

    cy.waitForTxSuccess();
  });
});
