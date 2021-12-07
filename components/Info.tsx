import { PropsWithChildren } from "react";
import { Box, ThemeUIStyleObject } from "theme-ui";

interface InfoProps {
  sx?: ThemeUIStyleObject;
}

export default function Info({ children, ...props }: PropsWithChildren<InfoProps>) {
  return (
    <Box
      sx={{
        bg: "#EBF5FF",
        borderRadius: "medium",
        overflow: "hidden",
      }}
      {...props}
    >
      <Box
        sx={{
          p: "0.8rem 2.4rem",
          borderLeft: "0.4rem solid",
          borderColor: "primary",
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
