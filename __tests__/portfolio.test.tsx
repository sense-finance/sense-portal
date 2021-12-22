import { render, screen } from "@/test/test-utils";
import Portfolio from "@/pages/[network]/portfolio";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/portfolio",
      pathname: "/eth-mainnet/portfolio",
      query: { network: "eth-mainnet" },
      asPath: "",
    };
  },
}));

jest.mock("@/stores/accounts", () => {
  return () => ({ address: "mock address" });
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
    usePoolPositions() {
      return {
        // For now this can be empty. This model is complex.
        positions: [],
      };
    },
  };
});

describe("Portfolio Page", () => {
  it("should render", async () => {
    render(<Portfolio />);

    const heading = await screen.findByRole("heading", { name: /your positions/i });

    expect(heading).toBeInTheDocument();
  });
});
