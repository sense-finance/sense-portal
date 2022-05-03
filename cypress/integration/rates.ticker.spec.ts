import { ethers } from "ethers";

import { INIT_BLOCK, ACCOUNTS } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { mintTokens } from "@/cypress/common/token";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";

describe("Rates Ticker Page", () => {
  before(() => forkNetwork(INIT_BLOCK));

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", () => {
    const alice = getSigner(ACCOUNTS.ALICE);
    visitPage("/rates/stETH", alice).then(() => {
      cy.task("findAddress", "WETH").then(async (wethAddress: string) => {
        mintTokens(
          getTestnetProvider(),
          wethAddress,
          await alice.getAddress(),
          ethers.utils.parseUnits("100", 18)
        );

        cy.findByText("Balance: 100", { exact: false }).should("exist");
      });
    });
  });
});
