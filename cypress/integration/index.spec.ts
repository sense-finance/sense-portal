import { INIT_BLOCK, ACCOUNTS } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";
import { modalAddressEquals } from "@/cypress/common/account";
import { ethers } from "ethers";

describe("Index Page", () => {
  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.ALICE))
      .as("alice")
      .then((alice) => alice.getAddress())
      .as("aliceAddress");
  });

  it("should visit the landing page with the set connected account", () => {
    const jeff = getSigner(ACCOUNTS.JEFF);
    const alice = getSigner(ACCOUNTS.ALICE);

    visitPage("/", jeff).then(async () => {
      modalAddressEquals(await jeff.getAddress());
    });

    visitPage("/", alice).then(async () => {
      modalAddressEquals(await alice.getAddress());
    });

    visitPage("/", null).then(() => {
      cy.findByLabelText("connect wallet").within(() => {
        cy.findByText("Connect", { exact: false }).should("exist");
      });
    });
  });

  it.only("should enable PT redemptions post-maturity", function () {
    const jeff = getSigner(ACCOUNTS.JEFF);
    const alice = getSigner(ACCOUNTS.ALICE);

    visitPage(`/fixed`, this.alice).then((win) => {
      // Spy on transactions
      const txSpy = cy.spy(win.ethereum, "send").withArgs("eth_sendTransaction");

      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.aliceAddress,
        amount: "100",
      });

      // Buy PTs for whichever Series is in the top row of the fixed rates table
      cy.findAllByRole("button", { name: /fix rate/i })
        .first()
        .click();

      cy.findByLabelText("amount token in").type("0.1");

      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByRole("button", { name: /buy/i }).should("not.be.disabled").click();
      cy.waitUntil(
        () => txSpy.returnValues[1] && getTestnetProvider().getTransactionReceipt(txSpy.returnValues[1])
      ).then(() => {
        visitPage(`/`, this.alice).then(() => {
          cy.log("here!");
        });
      });
    });
  });
});
