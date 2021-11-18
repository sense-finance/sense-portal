import { render, screen } from "@/test/test-utils";
import FAQ from "@/pages/faq";

jest.mock("next/router", () => ({
  useRouter() {
    return {
      route: "/faq",
      pathname: "/faq",
      query: {},
      asPath: "",
    };
  },
}));

describe("FAQ page", () => {
  it("should render", async () => {
    render(<FAQ />);

    const heading = await screen.findByRole("heading", { name: /frequently asked questions/i });

    expect(heading).toBeInTheDocument();
  });
});
