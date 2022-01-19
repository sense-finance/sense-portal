/** @jsxImportSource theme-ui */
import { Flex } from "theme-ui";
import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import Link from "next/link";

import { getNetwork } from "@/lib/network";

export function renderMsgWithPortfolioLink(message: string | null): JSX.Element {
  return (
    <>
      <p sx={{ m: 0, display: "inline-block", color: "positionGray" }}>{message}</p>

      <Link href={`/${getNetwork()}/portfolio`}>
        <a
          sx={{
            pl: 3,
            color: "darkerPrimary",
            "&:hover": {
              color: "primary",
              cursor: "pointer",
            },
          }}
        >
          View your position
        </a>
      </Link>
    </>
  );
}

export function renderMsgWithTooltip(message: string | null, content: string | null): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center" }}>
      <span sx={{ color: "positionGray" }}>{message}</span>
      <Tooltip
        side="right"
        content={content}
        sx={{
          width: "ctaCard",
          lineHeight: "default",
          borderRadius: "medium",
        }}
      >
        <Icon name="info" sx={{ ml: 2, fill: "red" }} />
      </Tooltip>
    </Flex>
  );
}
