import { render, screen } from "@/test/test-utils";
import Asset from "@/pages/[network]/rates/[ticker]";
import { mockRate } from "@/test/__fixtures__/ticker";
import { mockSeries } from "@/test/__fixtures__/series";
import { mockPortfolio } from "@/test/__fixtures__/portfolio";
import { mockPools } from "@/test/__fixtures__/pools";

const TICKER = "cUSDC";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/rates/[ticker]",
      pathname: `/eth-goerli/rates/${TICKER}`,
      query: { network: "eth-goerli", ticker: TICKER },
      asPath: "",
      isReady: true,
    };
  },
}));

jest.mock("@/stores/accounts", () => {
  return (selector) =>
    selector({
      connectAccount: jest.fn(),
      disconnectAccount: jest.fn(),
      currentAccount: {
        address: "0x0000000000000000000000000000000000000000",
      },
    });
});

jest.mock("@theme-ui/match-media", () => {
  return {
    useBreakpointIndex: () => 4,
  };
});

jest.mock("@/lib/api", () => {
  const originalChainApi = jest.requireActual("@/lib/api");

  return {
    ...originalChainApi,
    chainApi: {
      ...originalChainApi.chainApi,
      getActiveSeries: () => Promise.resolve(mockSeries.map((s) => ({ ...s, pool: mockPools[0] }))),
    },
  };
});

jest.mock("@/lib/hooks", () => {
  const originalHooks = jest.requireActual("@/lib/hooks");

  return {
    ...originalHooks,
    usePortfolio() {
      return {
        portfolio: mockPortfolio,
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

  it("should show position tables", async () => {
    render(<Asset />);

    const heading = await screen.findByRole("heading", { name: /positions/i });
    expect(heading).toBeInTheDocument();

    const row = await screen.findAllByRole("row");
    expect(row).not.toHaveLength(0);
  });
});
