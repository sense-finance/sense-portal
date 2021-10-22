import * as React from "react";
import { ethers } from "ethers";
import userEvent from "@testing-library/user-event";

import { render, screen } from "../../test/test-utils";
import AccountBox from "./AccountBox";

describe("Tooltip", () => {
  it("should render on hover and close when unhovered", async () => {
    const accountName = "metaMask";
    const address = ethers.constants.AddressZero;
    const changeCb = jest.fn();

    render(<AccountBox address={address} accountName={accountName} change={changeCb} />);

    expect(screen.getByText("View on Etherscan")).toBeInTheDocument();
    expect(screen.getByText("Copy Address")).toBeInTheDocument();
    expect(screen.getByText(address.slice(0, 6), { exact: false })).toBeInTheDocument();

    userEvent.click(screen.getByText("Change", { exact: false }));
    expect(changeCb.mock.calls.length).toBe(1);
  });
});
