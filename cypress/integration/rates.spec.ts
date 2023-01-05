import { INIT_BLOCK } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork } from "../common/provider";

describe("Rates Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
  });

  it("should visit the rates and see rates", function () {
    visitPage(`/rates`, null).then(() => {
      cy.findAllByRole("row").should("have.length.at.least", 2);
    });
  });
});
