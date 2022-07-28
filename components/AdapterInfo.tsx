/** @jsxImportSource theme-ui */
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";
import Icon from "@/components/Icon";

type AdapterInfoProps = {
  targetName: string;
  number: number;
  deployer: string;
  sx?: ThemeUIStyleObject;
};

export default function AdapterInfo({
  targetName,
  number,
  deployer,
  ...props
}: AdapterInfoProps): JSX.Element {
  // TODO: Show deployer address
  return (
    <Flex
      sx={{
        flexDirection: "column",
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center" }}>
        <Icon name="circleCheck" />
        <Text sx={{ fontWeight: "bold", ml: 2 }}>{targetName}</Text>
        <Text sx={{ ml: 2, fontWeight: "bold", fontSize: 0, color: "neutral" }}>#{number.toString()}</Text>
      </Flex>
      <Text sx={{ fontSize: 0, color: "neutral" }}>by Sense Finance</Text>
    </Flex>
  );
}
