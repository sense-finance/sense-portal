import { PropsWithChildren } from "react";
import { Box, ThemeUIStyleObject, BoxProps } from "theme-ui";

interface TabHeaderProps extends BoxProps {
  selected: boolean;
  sx?: ThemeUIStyleObject;
}

export default function TabHeader({
  selected,
  children,
  ...props
}: PropsWithChildren<TabHeaderProps>): JSX.Element {
  return (
    <Box
      sx={{
        variant: "tab.item",
        ...(selected
          ? {
              color: "primary",
            }
          : {
              color: "mutedNeutral",
            }),
      }}
      {...props}
    >
      <Box
        sx={{
          py: 1,
          border: "none",
          borderBottom: "0.2rem solid transparent",
          ...(selected ? { borderColor: "primary" } : {}),
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
