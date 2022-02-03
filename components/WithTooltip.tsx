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
      <div sx={{ mr: 2 }}>{children}</div>
      <Tooltip side="right" content={content} {...props}>
        <Icon name="info" sx={{ fill: "currentColor" }} />
      </Tooltip>
    </Flex>
  );
}
