/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren, useState } from "react";
import { Flex, ThemeUIStyleObject } from "theme-ui";
import Tooltip, { TooltipProps } from "@/components/Tooltip";
import Icon from "@/components/Icon";

interface WithTooltipProps extends TooltipProps {
  content: ReactNode;
  sx?: ThemeUIStyleObject;
}

export default function WithTooltip({
  children,
  content,
  ...props
}: PropsWithChildren<WithTooltipProps>): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const handleOnOpenChange = (newIsOpen: boolean) => setIsOpen(newIsOpen);

  return (
    <Flex sx={{ display: "inline-block", alignItems: "center" }}>
      <span>{children}</span>
      &nbsp; {/* This space is to prevent a word-break */}
      <Tooltip
        side="top"
        content={content}
        onOpenChange={handleOnOpenChange}
        sx={{ fontSize: "inherit" }}
        {...props}
      >
        {/* TODO: this only works well for small font sizes. Figure out a more general solution. */}
        <Icon
          name={isOpen ? "filledInfo" : "info"}
          sx={{ fill: "currentColor", display: "inline-flex", verticalAlign: "sub" }}
        />
      </Tooltip>
    </Flex>
  );
}
