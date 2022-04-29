import Decimal from "decimal.js";
import optimjs from "optimization-js";

export class SpaceFluxer {
  constructor({ now, maturity, ts, g2, scale, ifee, ptReserves, targetReserves, supply }) {
    this.now = now;
    this.maturity = maturity;
    this.ts = new Decimal(ts);
    this.g2 = new Decimal(g2);
    this.scale = new Decimal(scale);
    this.ifee = new Decimal(ifee);
    this.ptReserves = new Decimal(ptReserves);
    this.targetReserves = new Decimal(targetReserves);
    this.supply = new Decimal(supply);
  }

  getTargetToBorrow(initialTarget, optimalTargetReturned = new Decimal("0"), initialVector = [0.5]) {
    return optimjs.minimize_Powell(this._getYTBuyer(initialTarget, optimalTargetReturned), initialVector)
      .argument[0];
  }

  _getYTBuyer(initialTarget, optimalTargetReturned) {
    // Function to optimize, takes normal JS numbers
    return ([targetToBorrow]) => {
      targetToBorrow = new Decimal(targetToBorrow);
      const totalTargetBal = initialTarget.add(targetToBorrow);
      const ptsFromIssuance = totalTargetBal.times(new Decimal("1").minus(this.ifee)).times(this.scale);
      const targetOut = this._swapPTsForTarget(ptsFromIssuance);
      return Math.abs(targetOut.sub(optimalTargetReturned).sub(targetToBorrow).toNumber());
    };
  }

  // Swap PTs for target, dont update reserves
  _swapPTsForTarget(amountIn) {
    const ttm = new Decimal(this.maturity - this.now);
    const t = this.ts.times(ttm);
    const a = new Decimal(1).minus(this.g2.times(t));

    const _ptReserves = new Decimal(this.ptReserves).add(this.supply);
    const _underlyingReserves = new Decimal(this.targetReserves).times(this.scale);

    const x1 = _ptReserves.pow(a);
    const y1 = _underlyingReserves.pow(a);
    const x2 = _ptReserves.add(amountIn).pow(a);

    const yPost = x1.add(y1).sub(x2).pow(new Decimal(1).div(a));
    const targetOut = _underlyingReserves.sub(yPost).div(this.scale);
    return targetOut;
  }
}
