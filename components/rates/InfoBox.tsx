/** @jsxImportSource theme-ui */
import { Box } from "theme-ui";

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
      <Box
        sx={{
          fontWeight: "heavy",
          color: "#565A69",
          fontSize: 1,
        }}
      >
        {title}
      </Box>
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
