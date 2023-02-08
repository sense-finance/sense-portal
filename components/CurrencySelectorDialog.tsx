/** @jsxImportSource theme-ui */
import { Box, Text, Flex, Button } from "theme-ui";
import { useCallback, useMemo, useReducer, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { FixedSizeList as List } from "react-window";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { getAddress, isAddress } from "ethers/lib/utils";
import Skeleton from "react-loading-skeleton";

import * as Dialog from "@/components/Dialog";
import { getAllTokens, Token } from "@/lib/api/chain";
import Icon from "./Icon";
import Input from "./Input";
import { useBalance, useDebounce, useSearch } from "@/lib/hooks";
import type { Address } from "@/types/models";
import useAccountsStore from "@/stores/accounts";
import { WETH_ADDR } from "../lib/constants";

interface TokenListProps {
  tokens: Token[];
  onCurrencySelect: (token: Token) => void;
  selectedCurrency: Address;
}

interface TokenRowProps {
  data: Token[];
  index: number;
  style: CSSProperties;
}

function TokenList({ tokens, onCurrencySelect, selectedCurrency }: TokenListProps): JSX.Element {
  const itemKey = useCallback((idx: number, data: typeof tokens) => {
    const token = data[idx];
    return token.address;
  }, []);
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  // This component has to be defined here because `react-window` needs the
  // React element. In order to extend the props this is the alternative.
  const Row = useCallback(
    function TokenRow({ data, index, style }: TokenRowProps) {
      const token = data[index];
      const { balance } = useBalance(token.address, userAddress);
      const isSelected = token.address === selectedCurrency;
      return (
        <Flex
          sx={{
            px: 3,
            justifyContent: "space-between",
            alignItems: "center",
            opacity: isSelected ? 0.5 : 1,
            cursor: isSelected ? "default" : "pointer",
            "&:hover": isSelected ? {} : { bg: "muted" },
            "&:focus": { outlineWidth: 1, outlineStyle: "solid", outlineColor: "neutral", bg: "muted" },
          }}
          role="option"
          onClick={() => (isSelected ? null : onCurrencySelect(token))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onCurrencySelect(token);
            }
          }}
          tabIndex={isSelected ? -1 : 0}
          style={style}
        >
          <Flex
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <img
              src={token.logoURI}
              alt={token.symbol}
              style={{ height: "3.6rem", width: "3.6rem", borderRadius: "99rem" }}
            />
            <Flex sx={{ ml: "1rem", flexDirection: "column" }}>
              <Text sx={{ fontSize: 2 }}>{token.name}</Text>
              <Text sx={{ fontSize: 0, color: "mutedNeutral" }}>{token.symbol}</Text>
            </Flex>
          </Flex>

          <div sx={{ display: "flex", alignItems: "center" }}>
            <Text sx={{ fontSize: 2 }}>
              {balance ? balance.isZero() ? 0 : balance.toFixed(2) : userAddress ? <Skeleton /> : 0}
            </Text>
            {token.address === selectedCurrency && (
              <Icon name="check" size={20} sx={{ ml: 2, color: "primary" }} />
            )}
          </div>
        </Flex>
      );
    },
    [onCurrencySelect, selectedCurrency, userAddress]
  );

  return tokens.length > 1 ? (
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
  ) : (
    <Flex sx={{ height: 300, alignItems: "center", justifyContent: "center" }}>No results found.</Flex>
  );
}

// We are currently choosing the tokens we think are the most
// popular.
const MOST_POPULAR_TOKENS = ["WETH", "DAI", "USDC", "USDT", "WBTC", "FRAX"];
function chooseFeaturedTokens(tokens: Token[]): Token[] {
  return tokens.filter((t) => MOST_POPULAR_TOKENS.includes(t.symbol));
}

interface TokenPillProps {
  token: Token;
  onClick: (token: Token) => void;
  selected: boolean;
}

function TokenPill({ token, onClick, selected }: TokenPillProps): JSX.Element {
  return (
    <Button
      onClick={() => (selected ? null : onClick(token))}
      sx={{
        px: 2,
        py: 1,
        display: "inline-flex",
        bg: selected ? "highlightPrimary" : "transparent",
        justifyContent: "space-between",
        alignItems: "center",
        width: "fit-content",
        border: "1px solid",
        borderColor: selected ? "primary" : "border",
        color: selected ? "primary" : "text",
        borderRadius: "round",
        "&:hover": {
          bg: "highlightPrimary",
          borderColor: "primary",
        },
      }}
    >
      <img
        src={token.logoURI}
        alt={token.symbol}
        style={{ height: "2.4rem", width: "2.4rem", borderRadius: "99rem" }}
      />
      <Text sx={{ ml: 2, fontSize: 0, color: "mutedNeutral" }}>{token.symbol}</Text>
    </Button>
  );
}

interface CurrencySelectorProps {
  onCurrencySelect: (token: Token) => void;
  tokenByAddress: Record<Address, Token>;
  selectedCurrency: Address;
}

function CurrencySelector({
  onCurrencySelect,
  tokenByAddress,
  selectedCurrency,
}: CurrencySelectorProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const [search, setSearch] = useState("");
  const debouncedQuery = useDebounce(search, 200);
  const isAddressSearch = isAddress(debouncedQuery);

  const tokenList = useMemo(
    () => Object.values(tokenByAddress).sort((a, b) => a.symbol.localeCompare(b.symbol)),
    [tokenByAddress]
  );

  const scoredTokens = useSearch({
    query: debouncedQuery,
    collection: tokenList,
    disable: isAddressSearch || debouncedQuery.length === 0,
  });
  const sortedTokens = useMemo(() => {
    const selectedToken = tokenByAddress[selectedCurrency];
    const _scoredTokens =
      debouncedQuery.length === 0
        ? scoredTokens
        : scoredTokens.sort((a, b) =>
            // Sort by symbol length, so that when the query is 'WETH', 'WETH' is the first result.
            debouncedQuery.length === a.score && a.score === b.score ? a.symbol.length - b.symbol.length : 0
          );
    const nonSelectedTokens = _scoredTokens.filter((t) => t.address !== selectedToken.address);
    return [selectedToken, ...nonSelectedTokens];
  }, [debouncedQuery.length, scoredTokens, selectedCurrency, tokenByAddress]);
  const tokens = isAddressSearch ? [tokenByAddress[getAddress(debouncedQuery)]] : sortedTokens;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.currentTarget.value);
  };

  const featuredTokens = useMemo(() => chooseFeaturedTokens(tokenList), [tokenList]);
  return (
    <Dialog.Content
      aria-label="Select a currency"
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
            pr: 6,
            "&::placeholder": {
              color: "gray3",
            },
          }}
        />
      </Box>
      <Flex px={3} mt={3} sx={{ flexWrap: "wrap", columnGap: 3, rowGap: 2 }}>
        {featuredTokens.map((token) => (
          <TokenPill
            key={token.address}
            token={token}
            selected={token.address === selectedCurrency}
            onClick={onCurrencySelect}
          />
        ))}
      </Flex>
      <Box
        mt={3}
        sx={{
          borderTop: "1px solid",
          borderColor: "border",
        }}
      >
        <TokenList tokens={tokens} onCurrencySelect={onCurrencySelect} selectedCurrency={selectedCurrency} />
      </Box>
    </Dialog.Content>
  );
}

export const DEFAULT_SELECTED_ZAP_TOKEN_ADDR = WETH_ADDR;
interface CurrencySelectorDialogProps {
  selectedCurrency: Address;
  onCurrencySelect: (token: Token) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  tokens: Record<Address, Token>;
}

export function CurrencySelectorDialog({
  open,
  onOpenChange,
  trigger,
  tokens,
  selectedCurrency,
  onCurrencySelect,
}: CurrencySelectorDialogProps): JSX.Element {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} trigger={trigger}>
      {tokens && (
        <CurrencySelector
          onCurrencySelect={onCurrencySelect}
          tokenByAddress={tokens}
          selectedCurrency={selectedCurrency}
        />
      )}
    </Dialog.Root>
  );
}
