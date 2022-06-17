import * as React from "react";
import { render, screen, waitForElementToBeRemoved } from "@/test/test-utils";
import userEvent from "@testing-library/user-event";
import Popover from "./Popover";

describe("Popover", () => {
  it("should render on click and close when clicked again", async () => {
    const popoverText = "Sup, I am a Popover";
    const popoverContent = <p>{popoverText}</p>;
    const headingContent = "Popover test";

    render(
      <Popover content={popoverContent}>
        <h1>{headingContent}</h1>
      </Popover>
    );

    const heading = await screen.findByRole("heading", {
      name: new RegExp(headingContent, "i"),
    });

    expect(heading).toBeInTheDocument();

    userEvent.click(heading);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    userEvent.click(heading);
    await waitForElementToBeRemoved(() => screen.getByRole("dialog"));
  });
});
