import { ethers } from "ethers";

import { INIT_BLOCK, ACCOUNTS } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { mintTokens } from "@/cypress/common/token";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";

describe("Rates Ticker Page", () => {
  before(() => forkNetwork(INIT_BLOCK));

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", async () => {
    const alice = getSigner(ACCOUNTS.ALICE);
    visitPage("rates/cUSDC", alice).then(() => {
      cy.task("findAddress", "USDC").then(async (usdcAddress: string) => {
        mintTokens(
          getTestnetProvider(),
          usdcAddress,
          await alice.getAddress(),
          ethers.utils.parseUnits("100", 6)
        );
        cy.findByText("Balance: 100", { exact: false }).should("exist");
      });
    });
  });
});
