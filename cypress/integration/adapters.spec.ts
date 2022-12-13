import { ACCOUNTS, CDAI, CFACTORY, INIT_BLOCK } from "../common/constants";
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

  it.only("should deploy a new adapter", () => {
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
});
