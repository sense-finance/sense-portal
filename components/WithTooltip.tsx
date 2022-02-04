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
    <Flex sx={{ display: "inline-block", alignItems: "center", whiteSpace: "nowrap" }}>
      <span sx={{ whiteSpace: "normal" }}>{children}</span>
      &nbsp; {/* This space is to prevent a word-break */}
      <Tooltip side="right" content={content} {...props}>
        {/* TODO: this only works well for small font sizes. Figure out a more general solution. */}
        <Icon name="info" sx={{ fill: "currentColor", display: "inline-flex", verticalAlign: "sub" }} />
      </Tooltip>
    </Flex>
  );
}
