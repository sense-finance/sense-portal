import { ACCOUNTS, CDAI, CFACTORY, INIT_BLOCK } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { WETH_ADDR } from "@/lib/constants";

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
});
