import { render, screen } from "@/test/test-utils";
import Rates from "@/pages/[network]/rates";
import { mockOverview } from "@/test/__fixtures__/rates";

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

describe("Rates Page", () => {
  it("should render", async () => {
    render(<Rates overview={{}} />);

    const heading = await screen.findByRole("heading", { name: /explore defi yields/i });
    expect(heading).toBeInTheDocument();

    const rows = await screen.findAllByRole("row");
    expect(rows).not.toHaveLength(0);
  });

  it("should render at least one asset", async () => {
    render(<Rates overview={mockOverview} />);

    const heading = await screen.findByRole("heading", { name: /explore defi yields/i });
    expect(heading).toBeInTheDocument();

    // First row is the header
    const [, ...rows] = await screen.findAllByRole("row");

    expect(rows).not.toHaveLength(0);
  });
});
