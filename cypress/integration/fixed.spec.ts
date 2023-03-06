import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import { MATURITY_FORMAT } from "@/lib/constants";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";

describe("Fixed Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1",
        });
      });

    cy.task("setGuarded", { guarded: false });
    cy.task("setGuard", { adapter: ACTIVE_SERIES.ADAPTER_ADDRESS, cap: ethers.constants.MaxUint256 });
  });

  it("should fix a rate", function () {
    cy.task("deployPeripheryV2").as("peripheryArtifacts");
    visitPage("/fixed", this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("row")
        .contains(maturity)
        .closest("tr")
        .findByRole("button", { name: /fix rate/i })
        .click();

      cy.findByRole("button", { name: /approve/i }).click();
      cy.waitForTxSuccess();
      cy.findByRole("dialog").should("be.visible").findByLabelText("Enter Amount").click().type("0.5");
      cy.findByRole("button", { name: /buy/i }).click();
      cy.waitForTxSuccess();
    });
  });
});
