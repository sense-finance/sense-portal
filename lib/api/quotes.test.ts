import { ethers } from "ethers";
import { SupportedNetworks } from "@/lib/constants";
import { getURLFromRequest, getZeroExApiURL } from "./quotes";

describe("Swap queries' logic", () => {
  it("should build valid URLs from requests", () => {
    const request = {
      sellToken: "ETH",
      buyToken: "DAI",
      slippagePercentage: 0.1,
      sellAmount: "1",
      enableSlippageProtection: true,
      affiliateAddress: ethers.constants.AddressZero,
    };

    const expected = `${getZeroExApiURL(
      SupportedNetworks.ETH_MAINNET
    )}/swap/v1/price?sellToken=ETH&buyToken=DAI&slippagePercentage=0.1&sellAmount=1&enableSlippageProtection=true&affiliateAddress=${
      ethers.constants.AddressZero
    }`;
    const actual = getURLFromRequest(request, "price");
    expect(actual).toBe(expected);
  });
});
