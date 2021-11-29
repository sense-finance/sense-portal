import { render, screen } from "@/test/test-utils";
import Pool from "@/pages/[network]/pool";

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

describe("Pool Page", () => {
  it("should render", async () => {
    render(<Pool />);

    const heading = await screen.findByRole("heading", { name: /overview of active spaces/i });

    expect(heading).toBeInTheDocument();
  });
});
