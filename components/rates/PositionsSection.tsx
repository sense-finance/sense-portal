/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Flex } from "theme-ui";

import { ZeroCard, ClaimCard } from "@/components/portfolio/PositionCard";
import { Position } from "@/types/models";
import * as Radio from "@/components/RadioGroup";

interface PositionProps {
  positions?: Position[];
}

function PositionCards({ positions }: PositionProps): JSX.Element {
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
        <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
          {positions.map((p) => {
            const props = {
              key: `${p.target}-${p.kind}-${p.maturity}`,
              sx: { flex: "0 0 auto" },
              showBuy: false,
            };

            switch (p.kind) {
              case "claim":
                return <ClaimCard claim={p} {...props} />;
              case "zero":
                return <ZeroCard zero={p} {...props} />;
              case "lpshare":
                return null;
            }
          })}
        </Flex>
      )}
    </>
  );
}

function PositionTables({ positions }: PositionProps): JSX.Element | null {
  return null;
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

type Kind = Position["kind"];

const DEFAULT_KIND: Kind = "claim";

export default function PositionsSection({ positions }: PositionProps): JSX.Element {
  const [isTableView, toggleIsTableView] = useReducer((prevIsTableView) => !prevIsTableView, false);
  const [kind, setKind] = useState<Kind>(DEFAULT_KIND);

  const handleTradeTypeChange = (newKind: Kind) => setKind(newKind);

  const Positions = isTableView ? PositionTables : PositionCards;

  return (
    <>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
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
            onValueChange={handleTradeTypeChange}
            defaultValue={DEFAULT_KIND}
            aria-label="Select Position Kind"
            sx={{ variant: "tab.group", borderBottom: "none" }}
          >
            <KindRadioItem kind="claim" selected={kind === "claim"}>
              Claims
            </KindRadioItem>
            <KindRadioItem kind="zero" selected={kind === "zero"}>
              Zeros
            </KindRadioItem>
            <KindRadioItem kind="lpshare" selected={kind === "lpshare"}>
              LP Shares
            </KindRadioItem>
          </Radio.Root>
        </Flex>

        <Flex
          sx={{
            border: "0.1rem solid",
            borderColor: "border",
            borderRadius: "small",
            justifyContent: "space-between",
          }}
        >
          <Radio.Root
            value={isTableView ? "tables" : "cards"}
            onValueChange={toggleIsTableView}
            aria-label="Change Layout"
            sx={{ variant: "tab.group", borderBottom: "none" }}
          >
            <Radio.Item value="cards" selected={!isTableView}>
              Cards
            </Radio.Item>
            <Radio.Item value="tables" selected={isTableView}>
              Table
            </Radio.Item>
          </Radio.Root>
        </Flex>
      </Flex>
      <Box pt={5}>
        <Positions positions={positions} />
      </Box>
    </>
  );
}
