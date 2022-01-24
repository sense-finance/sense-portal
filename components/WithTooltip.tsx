/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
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
  return (
    <Flex sx={{ display: "inline-flex", alignItems: "center" }}>
      {children}
      <Tooltip
        side="right"
        content={content}
        sx={{
          width: 7,
          lineHeight: "default",
          borderRadius: "medium",
        }}
        {...props}
      >
        <Icon name="info" sx={{ ml: 2, fill: "currentColor" }} />
      </Tooltip>
    </Flex>
  );
}
