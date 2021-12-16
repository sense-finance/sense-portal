import { render, screen } from "@/test/test-utils";
import Pool from "@/pages/[network]/pool";
import { mockPools } from "@/test/__fixtures__/pools";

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

jest.mock("@/lib/hooks/chainQueries", () => ({
  usePools() {
    return { pools: mockPools };
  },
}));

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
    expect(await screen.findAllByText(new RegExp(targetName, "gi"))).not.toHaveLength(0);
  });
});
