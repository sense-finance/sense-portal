import { render, screen } from "@/test/test-utils";
import Custom404 from "@/pages/404";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/error",
      pathname: "/error",
      query: {},
      asPath: "",
    };
  },
}));

describe("Target details page", () => {
  it("should render", async () => {
    render(<Custom404 />);

    const heading = await screen.findByRole("heading", { name: /404/i });

    expect(heading).toBeInTheDocument();
  });
});
