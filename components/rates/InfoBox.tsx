/** @jsxImportSource theme-ui */
import { Box, Flex } from "theme-ui";

type InfoBoxProps = {
  title: string;
  flex?: boolean;
};

export default function InfoBox({
  title,
  flex,
  children,
}: React.PropsWithChildren<InfoBoxProps>): JSX.Element {
  return (
    <Box>
      <Flex
        sx={{
          width: "fit-content",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#EAEBEE",
          borderRadius: "round",
          py: "0.4rem",
          px: "1rem",
          textTransform: "uppercase",
          fontWeight: "bold",
          color: "text",
        }}
      >
        {title}
      </Flex>
      <p
        sx={
          flex ? { mt: 2, mb: 0, width: "100%", display: "inline-flex", justifyContent: "space-between" } : {}
        }
      >
        {children}
      </p>
    </Box>
  );
}
