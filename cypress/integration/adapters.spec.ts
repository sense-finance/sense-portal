import { ACCOUNTS, INIT_BLOCK, WETH } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";

describe("Adapters Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
  });

  it("should see adapters", () => {
    visitPage("/adapters", null).then(() => {
      cy.findAllByText(/wstEth/i).should("be.visible");
    });
  });

  it.only("should be able to sponsor a series", async () => {
    const jeff = getSigner(ACCOUNTS.JEFF);

    cy.mintTokens({
      tokenAddress: WETH,
      recipient: await jeff.getAddress(),
      amount: "1",
    })
      .then(() => visitPage("/adapters", jeff))
      .then(() => {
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
});
