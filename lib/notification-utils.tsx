/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Flex } from "theme-ui";
import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import Link from "next/link";

import { getNetwork } from "@/lib/network";

export function renderMsgWithPortfolioLink(message: string | null): JSX.Element {
  return (
    <>
      <p sx={{ m: 0, display: "inline-block", color: "neutral" }}>{message}</p>

      <Link href={`/${getNetwork()}/`}>
        <a
          sx={{
            pl: 3,
            color: "mutedPrimary",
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

function ToastTooltip({ content, ...props }): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const handleOnOpenChange = (newIsOpen: boolean) => setIsOpen(newIsOpen);

  return (
    <Tooltip content={content} side="top" onOpenChange={handleOnOpenChange} {...props}>
      <Icon name={isOpen ? "filledInfo" : "info"} sx={{ ml: 2, color: "red" }} />
    </Tooltip>
  );
}

export function renderMsgWithTooltip(message: string | null, content: string | null): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center" }}>
      <span sx={{ color: "neutral" }}>{message}</span>
      <ToastTooltip content={content} />
    </Flex>
  );
}
