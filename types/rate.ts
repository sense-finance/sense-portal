type Rate = {
  timestamp: string;
  ticker: string;
  protocol: string;
  chain: string;
  underlying: string;
  block: number;
  mktCap: number;
  earn: null | number;
  borrow: null | number;
};

export default Rate;
