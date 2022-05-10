/// <reference types="cypress" />

declare namespace Cypress {
  interface Chainable<Subject = any> {
    /**
     * Custom command to mint tokens for a given address.
     *
     * @example
     * cy.mintTokens({
     *   tokenName: "WETH",
     *   recipient: this.aliceAddress,
     *   amount: "100",
     * });
     */
    mintTokens(args: { tokenName: string; recipient: string; amount: string }): Chainable<Subject>;
  }
}
