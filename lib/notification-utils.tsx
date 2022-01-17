/** @jsxImportSource theme-ui */
import Link from "next/link";

import WithTooltip from "@/components/WithTooltip";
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
    <WithTooltip content={content} fill="#FB2F2F">
      <p sx={{ m: 0, color: "positionGray" }}>{message}</p>
    </WithTooltip>
  );
}
