import { Text, ThemeUIStyleObject } from "theme-ui";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";

function EtherscanLink({ address, ...props }: { address: string; sx?: ThemeUIStyleObject }): JSX.Element {
  return (
    <Text sx={{ display: "inline-flex", alignItems: "center", fontWeight: 3, mt: 5 }} {...props}>
      Contract:
      <ExternalLink
        href={getEtherscanLink(getNetwork(), address, "address")}
        sx={{
          pl: 1,
          color: "primary",
          textDecoration: "none",
          "&:hover": {
            color: "darkerPrimary",
          },
        }}
      >
        {address}
      </ExternalLink>
    </Text>
  );
}

export default EtherscanLink;
