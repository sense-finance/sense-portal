/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex } from "theme-ui";
import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { FixedSizeList as List } from "react-window";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { isAddress } from "ethers/lib/utils";

import * as Dialog from "@/components/Dialog";
import { Token } from "@/lib/api/chain";
import { doNothing } from "@/lib/utils";
import Icon from "./Icon";
import Input from "./Input";
import { useDebounce } from "@/lib/hooks";

const lcsCreator = (pattern: string) => (word: string) => {
  const s = word.toLowerCase();
  const p = pattern.toLowerCase();

  const m = s.length;
  const n = p.length;

  const dp: number[][] = [];
  let result = 0;
  for (let i = 0; i < m + 1; i++) dp.push(Array(n + 1));

  for (let i = 0; i < m + 1; i++) {
    for (let j = 0; j < n + 1; j++) {
      if (i === 0 || j === 0) dp[i][j] = 0;
      else if (s[i - 1] === p[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        result = Math.max(result, dp[i][j]);
      } else dp[i][j] = 0;
    }
  }

  return result;
};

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
      <Flex sx={{ px: 3, justifyContent: "space-between", alignItems: "center" }} style={style}>
        <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <img
            src={token.logoURI}
            alt={token.symbol}
            style={{ height: "2.8rem", width: "2.8rem", borderRadius: "99rem" }}
          />
          <Flex sx={{ ml: "1rem", flexDirection: "column" }}>
            <Text sx={{ fontSize: 2 }}>{token.name}</Text>
            <Text sx={{ fontSize: 0, color: "mutedNeutral" }}>{token.symbol}</Text>
          </Flex>
        </Flex>

        <Text sx={{ fontSize: 2 }}>0</Text>
      </Flex>
    );
  }, []);

  return (
    <List
      height={300}
      itemData={tokens}
      itemCount={tokens.length}
      itemSize={60}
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
  const [search, setSearch] = useState("");

  const debouncedQuery = useDebounce(search, 200);
  // const isAddressSearch = isAddress(debouncedQuery);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lcsScoreOf = useCallback(lcsCreator(debouncedQuery), [debouncedQuery]);
  const filteredTokens = useMemo(
    () =>
      tokenList
        .map((t) => ({ ...t, score: lcsScoreOf(t.symbol) }))
        .filter((t) => t.score >= debouncedQuery.length / 2)
        .sort((a, b) => b.score - a.score),
    [tokenList, lcsScoreOf, debouncedQuery]
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.currentTarget.value);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button
          variant="primaryOutline"
          sx={{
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
          p: 0,
          borderRadius: "medium",
          overflow: "hidden",
        }}
      >
        <Dialog.Header sx={{ p: 3 }} title="Select a token" />{" "}
        <Box px={3}>
          <Input
            variant="large"
            placeholder="Search name or paste address"
            labelRight={<Icon name="search" sx={{ color: "gray3" }} />}
            value={search}
            onChange={handleSearchChange}
            sx={{
              fontSize: 2,
              "&::placeholder": {
                color: "gray3",
              },
            }}
          />
        </Box>
        <Box
          mt={3}
          sx={{
            borderTop: "1px solid",
            borderColor: "border",
          }}
        >
          <TokenList tokens={filteredTokens} onClick={doNothing} />
        </Box>
      </Dialog.Content>
    </Dialog.Root>
  );
}
