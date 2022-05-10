import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";
import { ethersToBn } from "@/lib/bignumber";

describe("Rates Ticker Page", () => {
  beforeEach(() => forkNetwork(INIT_BLOCK));

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", () => {
    const alice = getSigner(ACCOUNTS.ALICE);
    visitPage("/rates/stETH", alice).then(async () => {
      cy.task("mintTokens", {
        tokenName: "WETH",
        recipient: await alice.getAddress(),
        amount: ethers.utils.parseEther("100").toString(),
      });

      cy.findByText("Balance: 100", { exact: false }).should("exist");
    });
  });

  it(`should preview YTs out from Underlying in correctly`, () => {
    const UNDERLYING_IN = "0.032";
    const alice = getSigner(ACCOUNTS.ALICE);
    const yt = new ethers.Contract(
      ACTIVE_SERIES.YT,
      ["function balanceOf(address) external view returns (uint256)"],
      alice
    );

    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, alice).then(async (win) => {
      // Spy on transactions
      const ethTXSpy = cy.spy(win.ethereum, "send").withArgs("eth_sendTransaction");

      cy.findByRole("radio", { name: /long/i }).click();

      const aliceAddress = await alice.getAddress();

      cy.task("mintTokens", {
        tokenName: "WETH",
        recipient: aliceAddress,
        amount: ethers.utils.parseEther(UNDERLYING_IN).toString(),
      });

      cy.findByLabelText("amount token in").type(UNDERLYING_IN);
      // Approve the Periphery to spend Alice's WETH
      cy.findByRole("button", { name: /approve/i }).click();
      // Once the Underlying has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy yield tokens/i })
        .should("not.be.disabled")
        .then(async (buyButton) => {
          // Check that once the buy button is enabled, a single approve tx has been sent
          expect(ethTXSpy.args.length).to.eq(1);

          cy.findByLabelText("amount token out").invoke("val").as("expectedYTsOut");

          const ytBalPre = await yt.balanceOf(aliceAddress);

          // Click the buy button and wait until the next transaction is mined
          buyButton.click();
          cy.waitUntil(
            () =>
              ethTXSpy.returnValues[1] && getTestnetProvider().getTransactionReceipt(ethTXSpy.returnValues[1])
          ).then(async function (txReceipt) {
            // "function" used here so that we can access Cypress (this) context
            cy.log(`${txReceipt.gasUsed.toString()} gas used to buy YTs`);
            const ytBalPost = await yt.balanceOf(aliceAddress);
            const diff = ethersToBn(ytBalPost.sub(ytBalPre), 18);
            // Check that we projected Alice's YTs out correctly up to 3 decimal places
            expect(diff.toFormat(3)).to.eq(new BigNumber(this.expectedYTsOut).toFormat(3));
          });
        });
    });
  });
});
