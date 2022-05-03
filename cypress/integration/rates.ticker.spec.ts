import { INIT_BLOCK } from "cypress/support/constants/index";
import { ACCOUNTS } from "cypress/support/constants/index";
import { forkNetwork, getSigner, getTestnetProvider, visitPage } from "cypress/support/commons/index";
import { ethers } from "ethers";
import { mintTokens } from "../support/commons/token.helpers";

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
