import { ACCOUNTS, INIT_BLOCK, WETH } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";

describe("Adapters Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.mintTokens({
          tokenAddress: WETH,
          recipient: jeffAddress,
          amount: "1",
        });
      });
  });

  it("should see adapters", function () {
    visitPage("/adapters", null).then(() => {
      cy.findAllByText(/wstEth/i).should("be.visible");
    });
  });

  it("should be able to sponsor a series", function () {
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
