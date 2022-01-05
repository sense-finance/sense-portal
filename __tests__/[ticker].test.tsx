import { render, screen } from "@/test/test-utils";
import Asset from "@/pages/[network]/rates/[ticker]";
import { mockRate } from "@/test/__fixtures__/ticker";
import { mockSenseSupported } from "@/test/__fixtures__/rates";

const TICKER = "cDAI";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/rates/[ticker]",
      pathname: "/eth-mainnet/rates/cDAI",
      query: { network: "eth-mainnet", ticker: TICKER },
      asPath: "",
      isReady: true,
    };
  },
}));

jest.mock("@/stores/accounts", () => {
  return () => ({ address: "mock address" });
});

jest.mock("@/lib/api", () => {
  const originalChainApi = jest.requireActual("@/lib/api");

  return {
    ...originalChainApi,
    chainApi: {
      ...originalChainApi.chainApi,
      getSenseSupportedTargets: () => Promise.resolve(new Set(mockSenseSupported)),
    },
  };
});

jest.mock("@/lib/hooks", () => {
  const originalHooks = jest.requireActual("@/lib/hooks");

  return {
    ...originalHooks,
    usePositions() {
      return {
        // For now this can be empty. This model is complex.
        positions: [],
      };
    },
    useRate() {
      return {
        rate: mockRate,
      };
    },
  };
});

describe("Target details page", () => {
  it("should render", async () => {
    render(<Asset />);

    const heading = await screen.findAllByRole("heading", { name: /compound/i });

    expect(heading).not.toHaveLength(0);
  });
});
