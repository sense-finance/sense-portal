import { render, screen } from "@/test/test-utils";
import Asset from "@/pages/[network]/rates/[ticker]";

const TICKER = "cDAI";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/rates/[ticker]",
      pathname: "/eth-mainnet/rates/cDAI",
      query: { network: "eth-mainnet", ticker: TICKER },
      asPath: "",
    };
  },
}));

jest.mock("@/stores/accounts", () => {
  return () => ({ address: "mock address" });
});

describe("Target details page", () => {
  it("should render", async () => {
    render(<Asset />);

    const heading = await screen.findByRole("heading", { name: /compound/i });

    expect(heading).toBeInTheDocument();
  });
});
