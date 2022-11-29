import Decimal from "decimal.js";
import optimjs from "optimization-js";

// Factor for the optimization algo – a higher number means a more precise result, but too high a number can result in indeterminability.
const DOWNSCALE_FACTOR = 1_000_000;

export class SpaceFluxer {
  constructor({ ttm, ts, g2, scale, initScale, ifee, ptReserves, targetReserves, supply }) {
    this.ttm = new Decimal(ttm);
    this.ts = new Decimal(ts);
    this.g2 = new Decimal(g2);
    this.scale = new Decimal(scale);
    this.initScale = new Decimal(initScale);
    this.ifee = new Decimal(ifee);
    this.ptReserves = new Decimal(ptReserves);
    this.targetReserves = new Decimal(targetReserves);
    this.supply = new Decimal(supply);
  }

  getTargetToBorrow(initialTarget, optimalTargetReturned = new Decimal("0"), initialVector = [0.5]) {
    const result = optimjs.minimize_Powell(
      this._getYTBuyer(initialTarget, optimalTargetReturned),
      initialVector
    ).argument[0];
    return result < 0 ? null : result / DOWNSCALE_FACTOR;
  }

  _getYTBuyer(initialTarget, optimalTargetReturned) {
    const exponent = parseInt(Number.parseFloat(initialTarget).toExponential(0).split("e")[1]);
    // Set multiplier on the minimization function so that we get precise results, even with small target in values
    const multiplier = exponent >= 0 ? 1 : exponent * -1;
    // Function to optimize, takes normal JS numbers
    return ([targetToBorrow]) => {
      targetToBorrow = new Decimal(targetToBorrow).div(DOWNSCALE_FACTOR);
      const totalTargetBal = initialTarget.add(targetToBorrow);
      const ptsFromIssuance = totalTargetBal.times(new Decimal("1").minus(this.ifee)).times(this.scale);
      const targetOut = this._swapPTsForTarget(ptsFromIssuance);
      if (targetOut.isNaN()) {
        return targetToBorrow.toNumber();
      }
      return Math.abs(targetOut.sub(optimalTargetReturned).sub(targetToBorrow).toNumber()) * 10 ** multiplier;
    };
  }

  // Swap PTs for target, dont update reserves
  _swapPTsForTarget(amountIn) {
    const t = this.ts.times(this.ttm);
    const a = new Decimal(1).minus(this.g2.times(t));

    const _ptReserves = new Decimal(this.ptReserves).add(this.supply);
    const _underlyingReserves = new Decimal(this.targetReserves).times(this.initScale);

    const x1 = _ptReserves.pow(a);
    const y1 = _underlyingReserves.pow(a);
    const x2 = _ptReserves.add(amountIn).pow(a);

    const yPost = x1.add(y1).sub(x2).pow(new Decimal(1).div(a));
    const targetOut = _underlyingReserves.sub(yPost).div(this.scale);
    return targetOut;
  }
}
