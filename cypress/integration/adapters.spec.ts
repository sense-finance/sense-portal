import { INIT_BLOCK } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork } from "../common/provider";

describe("Adapters Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
  });

  it("should see adapters", () => {
    visitPage("/adapters", null).then(() => {
      cy.findAllByText(/wstEth/i).should("be.visible");
    });
  });
});
