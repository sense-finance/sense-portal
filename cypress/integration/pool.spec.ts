/// <reference types="Cypress" />
/// <reference path="../support/index.d.ts" />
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
    cy.stub(poolApi, "getTokenBalances").returns({
      targetBalance: ethers.BigNumber.from("10"),
      ptBalance: ethers.BigNumber.from("0"),
    });
    visitPage("/pool", this.alice).then(() => {
      // cy.contains("0%");
    });
  });
});