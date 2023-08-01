import {
  ACCOUNTS,
  CDAI,
  CFACTORY,
  INIT_BLOCK,
  OWNABLE_WSTETH_ADAPTER,
  OWNABLE_ERC4626_FACTORY,
  VERY_HIGH_BLOCK,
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

      cy.findByRole("combobox", { name: /factory/i })
        .click()
        .type(CFACTORY + "{enter}");

      cy.findByRole("combobox", { name: /target/i })
        .click()
        .type(CDAI + "{enter}");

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
      const jeff = getSigner(ACCOUNTS.JEFF);
      visitPage("/adapters", jeff).then(function () {
        cy.findByRole("button", { name: /Deploy new adapter/i }).click();

        cy.findByRole("dialog")
          .should("be.visible")
          .findByRole("button", { name: /deploy adapter/i })
          .should("be.disabled");

        cy.findByRole("combobox", { name: /factory/i })
          .click()
          .type(OWNABLE_ERC4626_FACTORY + "{enter}");

        cy.findByRole("combobox", { name: /target/i })
          .click()
          .type(targetAddress + "{enter}");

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

        cy.findByRole("combobox", { name: /target/i })
          .click()
          .type("{downArrow}{enter}");

        cy.findByRole("button", { name: /deploy adapter/i }).click();
        cy.waitForTxSuccess();
      });
    });
  });

  // we no longer show non-rlv adapters
  it.skip("should be able to sponsor a series", function () {
    cy.task("mintTokens", {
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

      cy.task("deployRLV", OWNABLE_WSTETH_ADAPTER).then((deploymentData: any) => {
        cy.intercept("POST", `${GRAPH_API_MAINNET}*`, (req) => {
          if (req.body.includes("CurrentBlock")) {
            req.reply({ data: { _meta: { block: { number: VERY_HIGH_BLOCK } } } });
          } else {
            adapter.rlvs = [deploymentData.rlv];
            req.reply(adaptersData);
          }
        });
      });

      visitPage("/adapters", this.jeff);

      cy.findAllByRole("row")
        .contains(new RegExp(`#${adapter.number}`))
        .closest("tr")
        .findByRole("button", { name: /roll series/i })
        .click();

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

      // check that button is disabled because we don't have enough for stake
      // or for the first deposit.
      cy.findByRole("button", { name: /not enough/i }).should("be.disabled");

      cy.task("mintTokens", {
        tokenAddress: adapter.target,
        recipient: this.jeffAddress,
        amount: "0.01",
      });

      cy.findByText(new RegExp(`have 0.010 ${adapter.targetName}`, "i")).should("exist");

      // check that button is still disabled because we don't have enough for stake.
      cy.findByRole("button", { name: /not enough/i }).should("be.disabled");

      cy.task("burnTokens", {
        tokenAddress: adapter.target,
        owner: this.jeffAddress,
        amount: "0.01",
      });

      cy.task("mintTokens", {
        tokenAddress: adapter.stake,
        recipient: this.jeffAddress,
        amount: adapter.stakeSize,
      });

      cy.findByText(new RegExp(`Balance: ${adapter.stakeSize}`, "i")).should("exist");
      cy.findByText(new RegExp(`have 0.000 ${adapter.targetName}`, "i")).should("exist");

      // check that button is disabled because we don't have enough for initial deposit.
      cy.findByRole("button", { name: /not enough/i }).should("be.disabled");

      cy.task("mintTokens", {
        tokenAddress: adapter.target,
        recipient: this.jeffAddress,
        amount: "0.01",
      });

      cy.findByText(new RegExp(`have 0.010 ${adapter.targetName}`, "i")).should("exist");

      // finally!
      cy.findByRole("button", { name: /roll series/i })
        .should("not.be.disabled")
        .click();

      cy.waitForTxSuccess();

      cy.findByRole("button", { name: /already exists/i }).should("be.disabled");
      cy.findByText(/Balance: 0.000/i).should("exist");
    });
  });
});
