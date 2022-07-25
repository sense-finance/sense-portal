/// <reference types="Cypress" />
import { ethers } from "ethers";

import { INIT_BLOCK, ACCOUNTS } from "../common/constants";
import { visitPage } from "../common";
import { forkNetwork, getSigner } from "../common/provider";
import * as poolApi from "@/lib/api/chain/pool";

describe("Pool Page", () => {
  beforeEach(() => {
    forkNetwork(INIT_BLOCK);
    cy.wrap(getSigner(ACCOUNTS.ALICE))
      .as("alice")
      .then((alice) => alice.getAddress())
      .as("aliceAddress");
  });

  it("should visit the pools page", function () {
    // cy.stub(poolApi, "getTokenBalances").returns({
    //   targetBalance: ethers.BigNumber.from("10"),
    //   ptBalance: ethers.BigNumber.from("0"),
    // });

    cy.task("setGuarded", { guarded: false });
    // cy.log(cy.task("findAddress", { name: "Periphery" }) as string);
    // const data = "0x7ff36ab50000000000000000000000000000000000000000000000bc18ba4144048bbab00000000000000000000000000000000000000000000000000000000000000080000000000000000000000000c0c5eb43e2df059e3be6e4fb0284c283caa5991900000000000000000000000000000000000000000000000000000000614d87a80000000000000000000000000000000000000000000000000000000000000002000000000000000000000000bb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c00000000000000000000000008ba0619b1e7a582e0bce5bbe9843322c954c340";
    // cy.log(
    //   ethers.utils.defaultAbiCoder.decode(
    //     ["address", "uint256", "uint256", "uint8", "uint256"],
    //     ethers.utils.hexDataSlice(data, 4)
    //   ) as unknown as string
    // );
    visitPage("/pool", this.alice).then(() => {
      cy.mintTokens({
        tokenName: "WETH",
        recipient: this.aliceAddress,
        amount: "10",
      });

      cy.mintTokens({
        tokenName: "wstETH",
        recipient: this.aliceAddress,
        amount: "10",
      });

      cy.log(this.aliceAddress);
      cy.task("findAddress", { name: "Periphery" }).then((address) => {
        cy.log(address);
      });
      // cy.task("transferFromPeriphery", { address: this.aliceAddress, amount: "0.1" });
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /add/i }).click();

      cy.log("Approve spending of WETH");
      cy.findByRole("button", { name: /approve/i }).click();
      cy.findByTestId(/toast/i).should("exist");

      cy.log("Add liquidity");
      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.01");
      cy.findByRole("button", { name: /add liquidity/i }).click();
      cy.findByTestId(/toast/i).should("exist");
      cy.findByTitle(/close/i).click();

      cy.log("Open the Remove Liquidity popup");
      cy.findAllByRole("button", { name: /manage/i })
        .should("have.lengthOf.at.least", 1)
        .first()
        .click();
      cy.findByRole("menu")
        .should("be.visible")
        .findByRole("menuitem", { name: /remove/i })
        .click();

      cy.log("Approve spending LP Shares");
      cy.findByRole("button", { name: /approve/i }).click();

      cy.findByTestId(/toast/i).should("exist");

      cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.1");

      // .then(() => {
      //   const provider = getTestnetProvider();
      //   cy.waitUntil(async () => {
      //     cy.log("Waiting for transaction to be mined...");
      //     cy.log(JSON.stringify(txSpy.returnValues));
      //     if (txSpy.returnValues[1]) {
      //       const r = await provider.getTransactionReceipt(txSpy.returnValues[1]);
      //       cy.log(JSON.stringify(r));
      //     }

      //     return txSpy.returnValues[1] && provider.getTransactionReceipt(txSpy.returnValues[1]);
      //   }).then((txReceipt) => {
      //     cy.log("Confirm that the transaction was executed w/o reversion");
      //     cy.log("txReceipt:", txReceipt);
      //     expect(txReceipt.status).to.eq(1);
      //   });
      // });
    });
  });
});
