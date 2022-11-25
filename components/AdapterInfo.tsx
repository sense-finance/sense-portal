/** @jsxImportSource theme-ui */
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";
import Icon from "@/components/Icon";
import Tooltip from "@/components/Tooltip";

type AdapterInfoProps = {
  targetName: string;
  number: number;
  deployer?: string;
  verified: boolean;
  sx?: ThemeUIStyleObject;
};

export default function AdapterInfo({
  targetName,
  number,
  deployer,
  verified,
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
        {verified ? (
          <Tooltip flex content="This adapter has been verified.">
            <Icon name="circleCheck" />
          </Tooltip>
        ) : (
          <Tooltip
            flex
            content="This adapter has not been verified. Use with caution!"
            sx={{ display: "flex" }}
          >
            <Icon name="triangleBang" />
          </Tooltip>
        )}
        <Text sx={{ fontWeight: "bold", ml: 2 }}>{targetName}</Text>
        <Text sx={{ ml: 2, fontWeight: "bold", fontSize: 0, color: "neutral" }}>#{number.toString()}</Text>
      </Flex>
      {deployer ? <Text sx={{ fontSize: 0, color: "neutral" }}>by {deployer}</Text> : undefined}
    </Flex>
  );
}
