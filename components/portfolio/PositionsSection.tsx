/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Flex } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { PTCard, YTCard, PoolPositionCard } from "@/components/portfolio/PositionCard";
import { Kind, Position } from "@/types/models";
import * as Radio from "@/components/RadioGroup";
import PositionTables from "@/components/portfolio/PositionTables";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useClaimMorpho } from "@/lib/hooks";
import useAccountsStore from "../../stores/accounts";
import Tooltip from "../Tooltip";
import Button from "../Button";
import TokenIcon from "../TokenIcon";

const DEFAULT_KIND: Kind = "yt";

interface PositionCardsProps {
  positions?: Position[];
}

function PositionCards({ positions }: PositionCardsProps): JSX.Element {
  return (
    <ErrorBoundary>
      {!positions ? (
        <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
          {[...new Array(4)].map((_, i) => (
            <Skeleton key={i} width="100%" height="44rem" sx={{ minWidth: "25rem" }} />
          ))}
        </Flex>
      ) : positions.length === 0 ? (
        <div>You have no positions</div>
      ) : (
        <Flex sx={{ justifyContent: "center", flexWrap: "wrap", gap: "5rem" }}>
          {positions.map((p) => {
            const props = { key: `${p.series.adapter}-${p.series.maturity.unix()}-${p.kind}` };
            switch (p.kind) {
              case "yt":
                return <YTCard yt={p} {...props} hideBuy />;
              case "pt":
                return <PTCard pt={p} {...props} hideBuy />;
              case "lpshare":
                return <PoolPositionCard position={p} key={p.address} />;
            }
          })}
        </Flex>
      )}
    </ErrorBoundary>
  );
}

function accountStoreSelector(state) {
  return state.currentAccount?.address;
}

function ClaimMorphoButton(): JSX.Element | null {
  const [claiming, toggleClaiming] = useReducer((prev) => !prev, false);
  const userAddress = useAccountsStore(accountStoreSelector);
  const { canClaim, claim, claimable, epoch } = useClaimMorpho(userAddress);

  if (!canClaim) return null;

  const handleClick = () => {
    toggleClaiming();
    claim(toggleClaiming);
  };

  return (
    <Tooltip
      sx={{ py: 2, px: 3 }}
      content={`Click this button to claim your MORPHO tokens. Since you held a Morpho YT position during epoch ${epoch}, you are eligible to claim ${claimable.toFormat(
        3
      )} MORPHO tokens.`}
    >
      <Button variant="primary" onClick={handleClick} disabled={!canClaim} loading={claiming}>
        Claim your MORPHO
        <TokenIcon token="morpho" scale={1.6} sx={{ ml: 1 }} />
      </Button>
    </Tooltip>
  );
}

interface RadioItem extends Radio.ItemProps {
  kind: Kind;
  selected: boolean;
}

function KindRadioItem({ kind, children, ...props }: Omit<RadioItem, "value">): JSX.Element {
  return (
    <Radio.Item {...props} value={kind}>
      {children}
    </Radio.Item>
  );
}

interface PositionsSectionProps {
  showName?: boolean;
  positions?: Position[];
}

export default function PositionsSection({ positions, showName }: PositionsSectionProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const isTableView = bpi > 3;
  const [kind, setKind] = useState<Kind>(DEFAULT_KIND);

  const handleKindChange = (newKind: Kind) => setKind(newKind);

  const showOverflow = positions && positions?.filter((p) => p.kind === kind).length > 0;

  return (
    <ErrorBoundary>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        {isTableView || positions?.length === 0 ? (
          <Flex
            sx={{
              border: "0.1rem solid",
              borderColor: "border",
              borderRadius: "small",
              justifyContent: "space-between",
            }}
          >
            <Radio.Root
              value={kind}
              onValueChange={handleKindChange}
              defaultValue={DEFAULT_KIND}
              aria-label="select position kind"
              sx={{ variant: "tab.group", borderBottom: "none" }}
            >
              <KindRadioItem kind="yt" selected={kind === "yt"}>
                Yield Tokens ({positions?.filter((p) => p.kind === "yt").length ?? 0})
              </KindRadioItem>
              <KindRadioItem kind="pt" selected={kind === "pt"}>
                Principal Tokens ({positions?.filter((p) => p.kind === "pt").length ?? 0})
              </KindRadioItem>
              <KindRadioItem kind="lpshare" selected={kind === "lpshare" || kind === "autoroller"}>
                LP Shares (
                {positions?.filter((p) => p.kind === "lpshare" || p.kind === "autoroller").length ?? 0})
              </KindRadioItem>
            </Radio.Root>
          </Flex>
        ) : (
          <div />
        )}
        <ClaimMorphoButton />
      </Flex>
      <div sx={{ mt: 4, overflowX: showOverflow ? "auto" : "unset" }}>
        {isTableView ? (
          <PositionTables positions={positions} kind={kind} showName={showName} />
        ) : (
          <PositionCards positions={positions} />
        )}
      </div>
    </ErrorBoundary>
  );
}
