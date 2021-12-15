import { PropsWithChildren } from "react";
import { Button, Box, ThemeUIStyleObject, ButtonProps } from "theme-ui";

interface TabHeaderProps extends ButtonProps {
  selected: boolean;
  sx?: ThemeUIStyleObject;
}

export default function TabHeader({
  selected,
  children,
  ...props
}: PropsWithChildren<TabHeaderProps>): JSX.Element {
  return (
    <Button
      variant="nostyle"
      sx={{
        variant: "tab.item",
        ...(selected
          ? {
              color: "primary",
            }
          : {
              color: "mediumGray",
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
    </Button>
  );
}
