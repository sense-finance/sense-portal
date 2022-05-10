/* global chai */
// because this file is imported from cypress/support/index.js
// that means all other spec files will have this assertion plugin
// available to them because the supportFile is bundled and served
// prior to any spec files loading
import BigNumber from "bignumber.js";

const MAXIMUM_RELATIVE_DIFF = new BigNumber(1e-4);

/**
 * Custom Chain assertion to assert that two `BigNumber`s are
 * approximately equal.
 * Takes inspiration from https://floating-point-gui.de/errors/comparison/
 *
 * @example
 ```
  expect(bn).to.be.approxEq(bn2)
  expect(bn).to.not.be.approxEq(bn2)
```
 **/
const isApproxEq = (_chai, utils) => {
  function assertApproxEq(expectedBN) {
    const expected = expectedBN;
    const actual = this._obj;

    const diff = actual.minus(expected).abs();
    const relativeDiff = diff.div(actual.abs().plus(expected.abs()));
    const isWithinRange = relativeDiff.lt(MAXIMUM_RELATIVE_DIFF);

    this.assert(
      actual.eq(expected) || isWithinRange,
      "expected #{act} to have approximately the same value as #{exp}",
      "expected #{act} to not have approximately the same value than #{exp}",
      expected.toString(),
      actual.toString()
    );
  }

  _chai.Assertion.addMethod("approxEq", assertApproxEq);
};

chai.use(isApproxEq);
