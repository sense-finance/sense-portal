import { render, screen } from "@/test/test-utils";
import Home from "@/pages/[network]/index";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/",
      pathname: "/eth-goerli/",
      query: { network: "eth-goerli" },
      asPath: "",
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

jest.mock("@/stores/accounts", () => {
  return () => ({ connectAccount: jest.fn(), disconnectAccount: jest.fn(), address: "mock address" });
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
  };
});

describe("Home Page", () => {
  it("should render", async () => {
    render(<Home />);

    const heading = await screen.findByRole("heading", { name: /your positions/i });

    expect(heading).toBeInTheDocument();
  });
});
