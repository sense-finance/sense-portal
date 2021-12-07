import { Link, Text, ThemeUIStyleObject } from "theme-ui";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";

function EtherscanLink({ address, sx }: { address: string; sx?: ThemeUIStyleObject }): JSX.Element {
  return (
    <Text sx={{ ...(sx || {}), display: "inline-flex", alignItems: "center", fontWeight: 3, mt: 5 }}>
      Contract:
      <Link
        href={getEtherscanLink(getNetwork(), address, "address")}
        target="_blank"
        sx={{
          whiteSpace: "nowrap",
          display: "flex",
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          color: "primary",
          pl: 2,
          flex: 1,
          textDecoration: "none",
          "&:hover": {
            color: "darkerPrimary",
          },
        }}
      >
        {address}
        <Icon name="arrowTopRight" size="1.4rem" sx={{ ml: 1 }} />
      </Link>
    </Text>
  );
}

export default EtherscanLink;
