import { ACTIVE_SERIES, INIT_BLOCK } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork } from "../common/provider";
import { targetToTicker } from "@/lib/utils";

describe("Rates Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
  });

  it("should visit the rates page and see rates", function () {
    visitPage(`/rates`, null).then(() => {
      cy.findAllByRole("row").should("have.length.at.least", 2);
    });
  });

  it("should allow opening the mint dialog", function () {
    visitPage(`/rates`, null).then(() => {
      cy.findAllByRole("row")
        .should("have.length.at.least", 2)
        .contains(targetToTicker(ACTIVE_SERIES.TARGET_NAME))
        .closest("tr")
        .findByRole("button")
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
      cy.findByRole("dialog").should("be.visible").contains(/mint/i);
    });
  });

  it("should allow selecting a terms", function () {
    visitPage(`/rates`, null).then(() => {
      cy.findAllByRole("row")
        .should("have.length.at.least", 2)
        .contains(targetToTicker(ACTIVE_SERIES.TARGET_NAME))
        .closest("tr")
        .findByRole("button")
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /mint/i }).click();
      cy.findByRole("dialog").should("be.visible").contains(/term/i);

      cy.findByRole("combobox").click();
      cy.findAllByRole("option").should("have.length.at.least", 1);
    });
  });
});
