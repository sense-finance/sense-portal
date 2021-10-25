/** @jsxImportSource theme-ui */
import { Box, Flex } from "theme-ui";

type InfoBoxProps = {
  title: string;
};

export default function InfoBox({ title, children }: React.PropsWithChildren<InfoBoxProps>): JSX.Element {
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
      <p>{children}</p>
    </Box>
  );
}
