import * as React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen } from "@/test/test-utils";
import AccountSelect from "./AccountSelect";

describe("AccountSelect", () => {
  it("should render with an openable wallet list", () => {
    render(<AccountSelect />);

    expect(screen.queryByText("MetaMask")).not.toBeInTheDocument();
    userEvent.click(screen.getByText("Connect", { exact: false }));
    expect(screen.queryByText("MetaMask")).toBeInTheDocument();
  });
});
