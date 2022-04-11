/** @jsxImportSource theme-ui */
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";
import Icon from "@/components/Icon";
import { PropsWithChildren } from "react";

interface PriceImpactWarningProps {
  sx?: ThemeUIStyleObject;
}

export function PriceImpactWarning({ children, ...props }: PropsWithChildren<PriceImpactWarningProps>) {
  return (
    <div
      sx={{ backgroundColor: "highlightError", color: "white", fontSize: 0, p: 3, borderRadius: "small" }}
      {...props}
    >
      <Flex sx={{ alignItems: "center" }}>
        <Icon name="info" />
        <Text sx={{ fontWeight: "bold", ml: 2, color: "white" }}>High price impact</Text>
      </Flex>
      <Text sx={{ color: "white", mt: 1, display: "block" }}>{children}</Text>
    </div>
  );
}
