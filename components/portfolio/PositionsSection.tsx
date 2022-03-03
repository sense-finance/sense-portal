/** @jsxImportSource theme-ui */
import { useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Flex } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { ZeroCard, ClaimCard, PoolPositionCard } from "@/components/portfolio/PositionCard";
import { Kind, Position } from "@/types/models";
import * as Radio from "@/components/RadioGroup";
import PositionTables from "@/components/portfolio/PositionTables";

const DEFAULT_KIND: Kind = "claim";

interface PositionCardsProps {
  positions?: Position[];
}

function PositionCards({ positions }: PositionCardsProps): JSX.Element {
  return (
    <>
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
              case "claim":
                return <ClaimCard claim={p} {...props} hideBuy />;
              case "zero":
                return <ZeroCard zero={p} {...props} hideBuy />;
              case "lpshare":
                return <PoolPositionCard position={p} key={p.address} />;
            }
          })}
        </Flex>
      )}
    </>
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
    <>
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
              aria-label="Select Position Kind"
              sx={{ variant: "tab.group", borderBottom: "none" }}
            >
              <KindRadioItem kind="claim" selected={kind === "claim"}>
                Yield Tokens ({positions?.filter((p) => p.kind === "claim").length ?? 0})
              </KindRadioItem>
              <KindRadioItem kind="zero" selected={kind === "zero"}>
                Principal Tokens ({positions?.filter((p) => p.kind === "zero").length ?? 0})
              </KindRadioItem>
              <KindRadioItem kind="lpshare" selected={kind === "lpshare"}>
                LP Shares ({positions?.filter((p) => p.kind === "lpshare").length ?? 0})
              </KindRadioItem>
            </Radio.Root>
          </Flex>
        ) : (
          <div />
        )}
      </Flex>
      <div sx={{ mt: 4, overflowX: showOverflow ? "scroll" : "unset" }}>
        {isTableView ? (
          <PositionTables positions={positions} kind={kind} showName={showName} />
        ) : (
          <PositionCards positions={positions} />
        )}
      </div>
    </>
  );
}
