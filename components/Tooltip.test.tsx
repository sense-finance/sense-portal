import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Tooltip from "./Tooltip";

describe("Tooltip", () => {
  it("should render on hover", async () => {
    const tooltipText = "Sup, I am a Tooltip";
    const tooltipContent = <p>{tooltipText}</p>;
    const headingContent = "Tooltip test";

    render(
      <Tooltip content={tooltipContent}>
        <h1>{headingContent}</h1>
      </Tooltip>
    );

    const heading = await screen.findByRole("heading", {
      name: new RegExp(headingContent, "i"),
    });

    expect(heading).toBeInTheDocument();

    userEvent.hover(heading);
    expect(await screen.findByText(tooltipText)).toBeInTheDocument();

    userEvent.unhover(screen.getByText(tooltipText));
    expect(screen.queryByText(tooltipText)).not.toBeInTheDocument();
  });
});
