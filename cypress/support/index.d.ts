declare namespace Cypress {
  interface Chainable<Subject = any> {
    /**
     * Custom command to wait for a transaction to be mined.
     */
    waitForTxSuccess(): void;
  }

  interface Chainer<Subject = any> {
    /**
     * Custom Chai assertion that checks if given subject is approximately equal to 
     * an expected value.
     *
     * @example
     ```
     expect(bn).to.be.approxEq(bn2)
     ```
     **/
    (chainer: "be.approxEq"): Chainable<Subject>;

    /**
     * Custom Chai assertion that checks if given subject is NOT approximately equal to 
     * an expected value.
     *
     * @example
     ```
     expect(bn).to.not.be.approxEq(bn2)
     ```
     **/
    (chainer: "not.be.approxEq"): Chainable<Subject>;
  }
}

declare namespace Chai {
  type BigNumber = import("bignumber.js").BigNumber;
  interface Assertion {
    approxEq(bn: BigNumber): void;
  }
}
