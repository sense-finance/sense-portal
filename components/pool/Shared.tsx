import { ReactNode } from "react";
import { Flex, Text, Box } from "theme-ui";

interface StatProps {
  title: string;
  value: ReactNode;
}
export function PoolStat({ title, value }: StatProps): JSX.Element {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text sx={{ color: "gray" }}>{title}</Text>
      <Text>{value}</Text>
    </Box>
  );
}

export function UserStat({ title, value }: StatProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }}>
      <Text sx={{ fontSize: 1, color: "gray" }}>{title}</Text>
      <Text sx={{ fontSize: 4 }}>{value}</Text>
    </Flex>
  );
}
