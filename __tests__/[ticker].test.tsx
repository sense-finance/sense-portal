import { render, screen } from "@/test/test-utils";
import Asset from "@/pages/[network]/rates/[ticker]";
import { mockRate } from "@/test/__fixtures__/ticker";
import { mockSenseSupported } from "@/test/__fixtures__/rates";
import { mockPositions } from "@/test/__fixtures__/positions";
import userEvent from "@testing-library/user-event";

const TICKER = "f6-DAI";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/rates/[ticker]",
      pathname: `/eth-mainnet/rates/${TICKER}`,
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
        positions: mockPositions,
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

  it("should show a layout toggler and properly change between tables", async () => {
    render(<Asset />);

    const heading = await screen.findByRole("heading", { name: /positions/i });
    expect(heading).toBeInTheDocument();

    const toggle = await screen.findByRole("radio", { name: /table/i });
    expect(toggle).toBeInTheDocument();

    const noRow = screen.queryByRole("row");
    expect(noRow).not.toBeInTheDocument();

    userEvent.click(toggle);

    const row = await screen.findAllByRole("row");
    expect(row).not.toHaveLength(0);
  });
});
