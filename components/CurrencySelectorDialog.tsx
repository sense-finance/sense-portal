/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex } from "theme-ui";
import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { FixedSizeList as List } from "react-window";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { getAddress, isAddress } from "ethers/lib/utils";

import * as Dialog from "@/components/Dialog";
import { Token } from "@/lib/api/chain";
import { doNothing } from "@/lib/utils";
import Icon from "./Icon";
import Input from "./Input";
import { useDebounce, useSearch } from "@/lib/hooks";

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
  const isAddressSearch = isAddress(debouncedQuery);
  const filteredTokens = useSearch({
    query: debouncedQuery,
    collection: tokenList,
    disable: isAddressSearch,
  });
  const tokens = isAddressSearch ? [tokenByAddress[getAddress(debouncedQuery)]] : filteredTokens;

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
          <TokenList tokens={tokens} onClick={doNothing} />
        </Box>
      </Dialog.Content>
    </Dialog.Root>
  );
}
