/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Flex, Text, Button, Link as ExternalLink, ThemeUIStyleObject } from "theme-ui";
import Icon from "../Icon";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { ConnectorName } from "@/lib/connectors";
import { formatAddress, getEtherscanLink } from "@/lib/utils";
import { formatNetworkName, getNetwork } from "@/lib/network";
import Jazzicon from "../Jazzicon";

type Props = {
  address: string;
  accountName?: ConnectorName;
  change: () => void;
  sx?: ThemeUIStyleObject;
};

const AccountBox = ({ address, accountName, change, ...props }: Props): JSX.Element => {
  const bpi = useBreakpointIndex();
  const [copyAddressText, setCopyAddressText] = useState("Copy Address");

  return (
    <Flex
      sx={{
        flexDirection: "column",
        border: "0.1rem solid",
        borderColor: "border",
        borderRadius: "medium",
      }}
      {...props}
    >
      <Flex
        sx={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          p: 3,
        }}
      >
        <Flex sx={{ flexDirection: "column" }}>
          <Text>{accountName ? accountName[0].toUpperCase() + accountName.slice(1) : ""}</Text>
          <Flex sx={{ alignItems: "center", flexDirection: "row", mt: 1 }}>
            <Jazzicon address={address} sx={{ mr: 2 }} />
            <Text>{formatAddress(address)}</Text>
          </Flex>
        </Flex>

        <Button onClick={change}>
          Change
          {bpi > 0 && " Wallet"}
        </Button>
      </Flex>
      <Flex
        sx={{
          flexDirection: "row",
          alignItems: "stretch",
          borderTop: "0.1rem solid",
          borderColor: "border",
          variant: "text.smallText",
          color: "textSecondary",
        }}
      >
        <Flex
          sx={{
            justifyContent: "center",
            alignItems: "center",
            p: 2,
            cursor: "pointer",
            flex: 1,
            "&:hover": {
              color: "text",
              backgroundColor: "secondaryBackground",
              borderBottomLeftRadius: "medium",
            },
          }}
          onClick={() => {
            navigator.clipboard.writeText(address);
            setCopyAddressText("Copied!");
            setTimeout(() => setCopyAddressText("Copy Address"), 1000);
          }}
        >
          <Icon name="copy" sx={{ pr: 1 }} />
          {copyAddressText}
        </Flex>
        <ExternalLink
          href={getEtherscanLink(getNetwork(), address, "address")}
          target="_blank"
          sx={{
            whiteSpace: "nowrap",
            display: "flex",
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            borderLeft: "0.1rem solid",
            borderColor: "border",
            color: "text",
            textDecoration: "none",
            p: 2,
            flex: 1,
            "&:hover": {
              color: "blueLinkHover",
              backgroundColor: "secondaryBackground",
              borderBottomRightRadius: "medium",
            },
          }}
        >
          View on Etherscan
          <Icon name="arrowTopRight" size={2} sx={{ ml: 1 }} />
        </ExternalLink>
      </Flex>
    </Flex>
  );
};

export default AccountBox;
