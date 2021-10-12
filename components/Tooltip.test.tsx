import * as React from "react";
import { render, screen } from "../test/test-utils";
import userEvent from "@testing-library/user-event";
import Tooltip from "./Tooltip";

describe("Tooltip", () => {
  it("should render on hover", async () => {
    const tooltipText = "Sup, I am a Tooltip";
    const tooltipContent = <p>{tooltipText}</p>;
    const headingContent = "Tooltip test";

    render(
      <div>
        <Tooltip content={tooltipContent}>
          <h1>{headingContent}</h1>
        </Tooltip>
        <h2>Hello</h2>
      </div>
    );

    const heading = await screen.findByRole("heading", {
      name: new RegExp(headingContent, "i"),
    });

    expect(heading).toBeInTheDocument();

    userEvent.hover(heading);
    // The tooltip text is rendered twice, once rendered normally, and once
    // wrapped in radix's VisuallyHiddenPrimitive for accessibility reasons: https://tinyurl.com/exxz7j6
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    expect(screen.getAllByText(tooltipText)).toHaveLength(2);

    userEvent.unhover(heading);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});

it("should render", () => {
  render(<p>Haha</p>);

  expect(screen.getByText("Haha")).toBeInTheDocument();
});
