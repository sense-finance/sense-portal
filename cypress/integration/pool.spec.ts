/// <reference types="Cypress" />
/// <reference path="../support/index.d.ts" />
import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { forkNetwork, getSigner, getTestnetProvider } from "@/cypress/common/provider";
import { ethersToBn } from "@/lib/bignumber";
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
      cy.contains("0%");
    });
  });
});
