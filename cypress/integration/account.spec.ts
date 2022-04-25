/* eslint-disable */
// Disable ESLint to prevent failing linting inside the Next.js repo.
// If you're using ESLint on your project, we recommend installing the ESLint Cypress plugin instead:
// https://github.com/cypress-io/eslint-plugin-cypress

import { INIT_BLOCK } from "cypress/support/constants/blockNumbers";
import { getTestAccountByIndex } from "cypress/support/constants/testaccounts";
import { forkNetwork, setAccount, visitPage } from "../support/commons";

describe("Account Page", async () => {
  before(() => {
    forkNetwork(INIT_BLOCK);
  });

  it("should navigate to the landing page and open the account modal", () => {
    visitPage("/");

    cy.contains("Connect your wallet to view information about your account").should("be.visible");

    const newAccount = getTestAccountByIndex(0);

    setAccount(newAccount, async () => {});
  });
});
