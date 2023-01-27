/** @jsxImportSource theme-ui */
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";
import Icon from "@/components/Icon";
import { PropsWithChildren } from "react";

interface AlertProps {
  title: string;
  variant?: "info" | "warning" | "error";
  sx?: ThemeUIStyleObject;
}

export function Alert({
  title,
  children,
  variant = "error",
  ...props
}: PropsWithChildren<AlertProps>): JSX.Element {
  return (
    <div sx={{ variant: `alert.${variant}` }} role="alert" {...props}>
      <Flex sx={{ alignItems: "center", fontSize: 1 }}>
        <Icon name="info" size="2.4rem" />
        <Text role="heading" sx={{ color: "inherit", fontFamily: "heading", pl: 3, lineHeight: 1 }}>
          {title}
        </Text>
      </Flex>
      <Text
        sx={{ pl: 6, fontSize: 1, fontFamily: "heading", color: "mutedNeutral", mt: 2, display: "block" }}
      >
        {children}
      </Text>
    </div>
  );
}
