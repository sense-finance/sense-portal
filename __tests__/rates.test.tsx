import userEvent from "@testing-library/user-event";

import Rates from "@/pages/[network]/rates";
import useUIStore from "@/stores/ui";

import { render, screen, within, waitFor } from "@/test/test-utils";
import { mockOverview } from "@/test/__fixtures__/rates";
import { mockSeries } from "@/test/__fixtures__/series";
import { mockBalances } from "@/test/__fixtures__/balances";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/rates",
      pathname: "/eth-mainnet/rates",
      query: { network: "eth-mainnet" },
      asPath: "",
    };
  },
}));

jest.mock("@/lib/api", () => {
  const originalChainApi = jest.requireActual("@/lib/api");

  return {
    ...originalChainApi,
    chainApi: {
      ...originalChainApi.chainApi,
      getActiveSeries: () => Promise.resolve(mockSeries),
    },
  };
});

jest.mock("@/lib/hooks", () => {
  const originalHooks = jest.requireActual("@/lib/hooks");

  return {
    ...originalHooks,
    useWalletBalances() {
      return {
        balances: mockBalances,
      };
    },
  };
});

const initialUIStoreState = useUIStore.getState();

describe("Rates Page", () => {
  beforeEach(() => {
    useUIStore.setState(initialUIStoreState, true);
  });

  it("should render", async () => {
    render(<Rates overview={{}} />);

    const heading = await screen.findByRole("heading", { name: /explore/i });
    expect(heading).toBeInTheDocument();
  });

  it("should render at least one asset", async () => {
    render(<Rates overview={mockOverview} />);

    // First row is the header.
    const [, ...rows] = await screen.findAllByRole("row");
    expect(rows).not.toHaveLength(0);

    const assetName = Object.keys(mockOverview)[0];
    expect(await screen.findByText(assetName)).toBeInTheDocument();
  });

  it("should only show supported assets when toggling the sense-supported filter", async () => {
    render(<Rates overview={mockOverview} />);

    const toggle = await screen.findByLabelText(/sense-supported/i);
    expect(toggle).toBeInTheDocument();

    await waitFor(() => expect(toggle).toBeEnabled());
    userEvent.click(toggle);

    // First row is the header.
    const [, ...rows] = await screen.findAllByRole("row");
    expect(rows).toHaveLength(2);

    rows.forEach((row) => {
      expect(within(row).getByRole("button")).toBeInTheDocument();
    });
  });

  it("should render a dropdown when clicking the extra yield button", async () => {
    render(<Rates overview={mockOverview} />);

    const toggle = await screen.findByLabelText(/sense-supported/i);
    expect(toggle).toBeInTheDocument();

    await waitFor(() => expect(toggle).toBeEnabled());
    userEvent.click(toggle);

    const listItems = screen.queryByRole("menuitem");
    expect(listItems).not.toBeInTheDocument();

    const [, ...rows] = await screen.findAllByRole("row");

    const extraYieldButton = within(rows[0]).getByRole("button");
    userEvent.click(extraYieldButton);

    const dropdowns = await screen.findAllByRole("menu");
    expect(dropdowns[0]).toBeInTheDocument();

    const listItemsAfterClick = screen.queryAllByRole("menuitem");
    expect(listItemsAfterClick).not.toHaveLength(0);
  });
});
