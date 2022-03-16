/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import { Box, Flex } from "theme-ui";

export interface StepProps {
  number: string;
  maxWidth?: string;
}

export default function Step({
  number,
  maxWidth = "18rem",
  children,
}: PropsWithChildren<StepProps>): JSX.Element {
  return (
    <Flex
      sx={{
        fontFamily: "heading",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Flex
        sx={{
          flexShrink: 0,
          width: 4,
          height: 4,
          backgroundColor: "primary",
          borderRadius: "100%",
          color: "white",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {number}
      </Flex>
      <Box sx={{ maxWidth, pl: 2, fontWeight: 400, fontSize: 1 }}>{children}</Box>
    </Flex>
  );
}
