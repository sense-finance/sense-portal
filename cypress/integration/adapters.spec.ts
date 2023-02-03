import {
  ACCOUNTS,
  CDAI,
  CFACTORY,
  INIT_BLOCK,
  OWNABLE_WSTETH_ADAPTER,
  OWNABLE_ERC4626_FACTORY,
} from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { WETH_ADDR } from "@/lib/constants";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";

describe("Adapters Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress");
  });

  it("should deploy a new adapter", () => {
    const jeff = getSigner(ACCOUNTS.JEFF);
    visitPage("/adapters", jeff).then(() => {
      cy.findByRole("button", { name: /deploy new adapter/i }).click();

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

      cy.findByRole("button", { name: /advanced/i }).click();
      cy.findByRole("textbox", { name: /data/i }).click().clear().type("0xTotallyInvalid");

      cy.findByRole("button", { name: /deploy adapter/i }).should("be.disabled");

      cy.findByRole("textbox", { name: /data/i }).click().clear().type(CDAI);

      cy.findByRole("button", { name: /deploy adapter/i }).click();

      cy.waitForTxSuccess();
    });
  });

  it("should deploy a new adapter and roller for ownable factories", () => {
    cy.task("supportMockERC4626", OWNABLE_ERC4626_FACTORY).then((targetAddress) => {
      cy.wrap(targetAddress).as("targetAddress");
    });

    const jeff = getSigner(ACCOUNTS.JEFF);
    visitPage("/adapters", jeff).then(function () {
      cy.findByRole("button", { name: /Deploy new adapter/i }).click();

      cy.findByRole("dialog")
        .should("be.visible")
        .findByRole("button", { name: /deploy adapter/i })
        .should("be.disabled");

      cy.findByRole("textbox", { name: /factory/i })
        .click()
        .type(OWNABLE_ERC4626_FACTORY);

      cy.findByRole("textbox", { name: /target/i })
        .click()
        .type(this.targetAddress);

      cy.findByRole("textbox", { name: /reward/i })
        .click()
        .type(this.jeffAddress);

      cy.findByLabelText(/rolling duration/i)
        .click()
        .clear()
        .type("10000");
      cy.findByRole("button", { name: /deploy adapter/i }).should("be.disabled");

      cy.findByLabelText(/rolling duration/i)
        .click()
        .clear()
        .type("0");
      cy.findByRole("button", { name: /deploy adapter/i }).should("be.disabled");

      cy.findByLabelText(/rolling duration/i)
        .click()
        .clear()
        .type("3");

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

      cy.task("deployRLV", OWNABLE_WSTETH_ADAPTER).then((deploymentData: any) => {
        adapter.rlvs = [deploymentData.rlv];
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
