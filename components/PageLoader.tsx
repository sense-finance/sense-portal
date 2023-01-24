/** @jsxImportSource theme-ui */
import { Flex, Spinner } from "theme-ui";

export function PageLoader(): JSX.Element {
  return (
    <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100vh" }}>
      <Spinner
        size={80}
        sx={{
          alignSelf: "center",
          mr: 2,
        }}
      />
    </Flex>
  );
}
