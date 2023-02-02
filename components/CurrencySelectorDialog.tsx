/** @jsxImportSource theme-ui */
import {
  Box,
  Text,
  Button,
  Flex,
  Link as ThemeUILink,
  Heading,
  Card,
  Divider as ThemeUIDivider,
  DividerProps,
  Switch,
  Label,
} from "theme-ui";
import { useCallback, useMemo } from "react";
import type { CSSProperties } from "react";
import { FixedSizeList as List } from "react-window";
import { useBreakpointIndex } from "@theme-ui/match-media";

import * as Dialog from "@/components/Dialog";
import { Token } from "@/lib/api/chain";
import { doNothing } from "@/lib/utils";

interface TokenRowProps {
  data: Token[];
  index: number;
  style: CSSProperties;
}

function TokenList({ tokens, onClick }): JSX.Element {
  const itemKey = useCallback((idx: number, data: typeof tokens) => {
    const token = data[idx];
    return token.address;
  }, []);

  const Row = useCallback(function TokenRow({ data, index, style }: TokenRowProps) {
    const token = data[index];
    return (
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }} style={style}>
        <div>
          <img src={token.logoURI} alt={token.symbol} style={{ height: "2.4rem", width: "2.4rem" }} />
          <Text sx={{ ml: 2, fontSize: 2 }}>{token.symbol}</Text>
        </div>

        <Text sx={{ fontSize: 2 }}>0.00</Text>
      </Flex>
    );
  }, []);

  return (
    <List
      height={150}
      itemData={tokens}
      itemCount={tokens.length}
      itemSize={40}
      itemKey={itemKey}
      width="100%"
    >
      {Row}
    </List>
  );
}

interface CurrencySelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenByAddress: Record<string, Token>;
}

export function CurrencySelectorDialog({
  open,
  onOpenChange,
  tokenByAddress,
}: CurrencySelectorDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const tokenList = useMemo(() => Object.values(tokenByAddress), [tokenByAddress]);
  console.log(tokenList);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button
          variant="primaryOutline"
          sx={{
            px: 3,
            py: 1,
            m: "0 auto",
          }}
        >
          Fix Rate
        </Button>
      }
    >
      <Dialog.Content
        aria-label="open fixed rate"
        sx={{
          ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop" }),
          p: 2,
          borderRadius: "medium",
        }}
      >
        echate currency
        <TokenList tokens={tokenList} onClick={doNothing} />
      </Dialog.Content>
    </Dialog.Root>
  );
}
