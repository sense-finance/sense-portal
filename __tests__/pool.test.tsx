import userEvent from "@testing-library/user-event";

import { render, screen, within, mockBN } from "@/test/test-utils";
import Pool from "@/pages/[network]/pool";
import { mockPools } from "@/test/__fixtures__/pools";
import { mockBalances } from "@/test/__fixtures__/balances";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/pool",
      pathname: "/eth-goerli/pool",
      query: { network: "eth-goerli" },
      asPath: "",
    };
  },
}));

jest.mock("@/lib/hooks/chain", () => {
  const originalChainQueries = jest.requireActual("@/lib/hooks/chain");

  return {
    ...originalChainQueries,
    useAllowance() {
      return {
        allowance: mockBN(0),
      };
    },
    useBalances() {
      return { balances: mockBalances };
    },
    useAddLiquidityPreview() {
      return {
        targetAmount: mockBN(0),
        underlyingAmount: mockBN(0),
        issuedYTsAmount: mockBN(0),
        lpShareAmount: mockBN(0),
      };
    },
    useRemoveLiquidityPreview() {
      return {
        targetAmount: mockBN(0),
        underlyingAmount: mockBN(0),
      };
    },
    usePools() {
      return { pools: mockPools };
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

    // Wait for the pools to load.
    expect(await screen.findAllByRole("button", { name: /manage/i })).not.toHaveLength(0);

    const targetName = mockPools[0].series.targetName;
    expect(within(rows[0]).getByText(new RegExp(`sp-${targetName}`, "gi"))).toBeInTheDocument();
  });

  it("should show the relevant pool dialog for the selected row", async () => {
    render(<Pool />);

    // First row is the header.
    const [, firstRow] = await screen.findAllByRole("row");
    const targetName = mockPools[0].series.targetName;
    const nameRegExp = new RegExp(`sp-${targetName}`, "gi");

    expect(within(firstRow).getByText(nameRegExp)).toBeInTheDocument();

    const provideLiquidityButton = within(firstRow).getByRole("button", { name: /manage liquidity/i });
    expect(provideLiquidityButton).toBeInTheDocument();

    userEvent.click(provideLiquidityButton);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/In a single transaction/)).toBeInTheDocument();
    expect(within(dialog).getAllByText(nameRegExp)).not.toHaveLength(0);
  });
});
