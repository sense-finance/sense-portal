import userEvent from "@testing-library/user-event";

import { render, screen, within } from "@/test/test-utils";
import Pool from "@/pages/[network]/pool";
import { mockPools } from "@/test/__fixtures__/pools";
import BigNumber from "bignumber.js";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/pool",
      pathname: "/eth-mainnet/pool",
      query: { network: "eth-mainnet" },
      asPath: "",
    };
  },
}));

function mockBN(value: number): BigNumber {
  return new BigNumber(value);
}

jest.mock("@/lib/api", () => {
  const originalChainApi = jest.requireActual("@/lib/api");

  return {
    ...originalChainApi,
    chainApi: {
      ...originalChainApi.chainApi,
      getIssuanceFee: () => Promise.resolve(mockBN(0)),
      getAddingLiquidityResult: () =>
        Promise.resolve({
          targetAmount: mockBN(0),
          underlyingAmount: mockBN(0),
          issuedClaimsAmount: mockBN(0),
          lpShareAmount: mockBN(0),
        }),
      getRemovingLiquidityResult: () =>
        Promise.resolve({
          targetAmount: mockBN(0),
          underlyingAmount: mockBN(0),
        }),
    },
  };
});

jest.mock("@/lib/hooks/chainQueries", () => {
  const originalChainQueries = jest.requireActual("@/lib/hooks/chainQueries");

  return {
    ...originalChainQueries,
    usePools() {
      return { pools: mockPools };
    },
    useBalance() {
      return {
        balance: mockBN(0),
        decimals: mockBN(18),
      };
    },
    useTotalSupply() {
      return {
        totalSupply: mockBN(0),
      };
    },
  };
});

describe("Pool Page", () => {
  it("should render", async () => {
    render(<Pool />);

    const heading = await screen.findByRole("heading", { name: /overview of active spaces/i });
    expect(heading).toBeInTheDocument();
  });

  it("should render at least one pool", async () => {
    render(<Pool />);

    // First row is the header.
    const [, ...rows] = await screen.findAllByRole("row");
    expect(rows).not.toHaveLength(0);

    const targetName = mockPools[0].target.name;
    // Expect the rows to be loading.
    expect(screen.queryByText(targetName)).not.toBeInTheDocument();

    // Expect the rows to stop loading.
    expect(within(rows[0]).getByText(new RegExp(targetName, "gi"))).toBeInTheDocument();
  });

  it("should show the relevant pool dialog for the selected row", async () => {
    render(<Pool />);

    // First row is the header.
    const [, firstRow] = await screen.findAllByRole("row");
    const targetName = mockPools[0].target.name;
    const nameRegExp = new RegExp(targetName, "gi");

    expect(within(firstRow).getByText(nameRegExp)).toBeInTheDocument();

    const openPositionButton = within(firstRow).getByRole("button", { name: /open position/i });
    expect(openPositionButton).toBeInTheDocument();

    userEvent.click(openPositionButton);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/enter the pool/i)).toBeInTheDocument();
    expect(within(dialog).getAllByText(nameRegExp)).not.toHaveLength(0);
  });
});
