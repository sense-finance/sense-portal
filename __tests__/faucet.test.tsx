import { render, screen } from "@/test/test-utils";
import Faucet from "@/pages/[network]/faucet";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/[network]/faucet",
      pathname: "/eth-goerli/faucet",
      query: { network: "eth-goerli" },
      isReady: true,
      asPath: "",
    };
  },
}));

describe("Faucet Page", () => {
  it("should render", async () => {
    render(<Faucet />);

    const heading = await screen.findByRole("heading", { name: /Faucet/i });
    expect(heading).toBeInTheDocument();
  });
});
