/** @jsxImportSource theme-ui */
import { Box, Text, Flex, Button as ThemeUIButton } from "theme-ui";
import { forwardRef, useCallback, useMemo, useReducer, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { FixedSizeList as List } from "react-window";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { getAddress, isAddress } from "ethers/lib/utils";
import Skeleton from "react-loading-skeleton";
import Image from "next/image";

import * as Dialog from "@/components/Dialog";
import Button from "@/components/Button";
import Icon from "./Icon";
import Input from "./Input";
import { useBalance, useDebounce, useSearch } from "@/lib/hooks";
import type { Address, Token } from "@/types/models";
import useAccountsStore from "@/stores/accounts";
import { WETH_ADDR } from "@/lib/constants";
import TokenIcon from "./TokenIcon";
import { ErrorBoundary } from "./ErrorBoundary";
import { getAllTokens } from "@/lib/api/token";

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

  // `react-window` expects us to pass the component as a child of `FixedSizeList`
  // without instantiating it as a React Element. However, we still
  // need a way to pass data (props) to `TokenRow` (the child). We do this by
  // capturing the parent's component scope, which means the `Row` component
  // has to be defined inside its parent's component scope.
  const Row = useCallback(
    function TokenRow({ data, index, style }: TokenRowProps) {
      const token = data[index];
      const { balance } = useBalance(token.address, userAddress);
      const isSelected = token.address === selectedCurrency;
      return (
        <ThemeUIButton
          sx={{
            display: "flex",
            backgroundColor: "transparent",
            borderRadius: "unset",
            px: 3,
            justifyContent: "space-between",
            alignItems: "center",
            textAlign: "start",
            "&:hover": isSelected ? {} : { bg: "muted" },
            "&:focus": { outlineWidth: 1, outlineStyle: "solid", outlineColor: "neutral", bg: "muted" },
            "&:disabled": {
              opacity: 0.6,
              backgroundColor: "muted",
              border: "unset",
              cursor: "default",
            },
          }}
          role="option"
          disabled={isSelected}
          onClick={() => onCurrencySelect(token)}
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
              sx={{
                display: "inline-block",
                height: "3.6rem",
                width: "3.6rem",
                borderRadius: "roundedFull",
                border: "1px solid",
                borderColor: "border",
              }}
            />
            <Flex sx={{ ml: "1rem", flexDirection: "column" }}>
              <Text sx={{ fontSize: 2, color: isSelected ? "primary" : "text" }}>{token.name}</Text>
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
        </ThemeUIButton>
      );
    },
    [onCurrencySelect, selectedCurrency, userAddress]
  );

  return tokens.length > 0 ? (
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
const MOST_POPULAR_TOKENS = ["WETH", "DAI", "USDC", "USDT", "WBTC", "FRAX", "ETH"];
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
    <ThemeUIButton
      onClick={() => onClick(token)}
      disabled={selected}
      data-selected={selected}
      sx={{
        px: 2,
        py: 1,
        display: "inline-flex",
        bg: "muted",
        justifyContent: "space-between",
        alignItems: "center",
        width: "fit-content",
        border: "1px solid",
        borderColor: "border",
        color: "text",
        borderRadius: "round",
        "&:hover": {
          bg: "highlightPrimary",
          borderColor: "primary",
        },
        "&[data-selected=true]": {
          bg: "highlightPrimary",
          borderColor: "primary",
          color: "primary",
        },
      }}
    >
      <Image
        src={token.logoURI}
        alt={token.symbol}
        height={24}
        width={24}
        sx={{ borderRadius: "roundedFull" }}
      />
      <Text sx={{ ml: 2, fontSize: 0, color: "mutedNeutral" }}>{token.symbol}</Text>
    </ThemeUIButton>
  );
}

interface CurrencySearchProps {
  onCurrencySelect: (token: Token) => void;
  tokenByAddress: Record<Address, Token>;
  selectedCurrency: Address;
}

function CurrencySearch({
  onCurrencySelect,
  tokenByAddress,
  selectedCurrency,
}: CurrencySearchProps): JSX.Element {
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
    <ErrorBoundary>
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
          <ErrorBoundary>
            <TokenList
              tokens={tokens}
              onCurrencySelect={onCurrencySelect}
              selectedCurrency={selectedCurrency}
            />
          </ErrorBoundary>
        </Box>
      </Dialog.Content>
    </ErrorBoundary>
  );
}

interface CurrencySelectorDialogProps {
  selectedCurrency: Address;
  onCurrencySelect: (token: Token) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  tokens: Record<Address, Token> | undefined;
}

function CurrencySelectorDialog({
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
        <CurrencySearch
          onCurrencySelect={onCurrencySelect}
          tokenByAddress={tokens}
          selectedCurrency={selectedCurrency}
        />
      )}
    </Dialog.Root>
  );
}

interface CurrencySelectorTriggerProps {
  selected: Token | undefined;
  defaultSelected: Address;
  loading: boolean;
  onClick: () => void;
  hideIcon?: boolean;
}

const CurrencySelectorTrigger = forwardRef<HTMLButtonElement, CurrencySelectorTriggerProps>(
  (
    { selected, loading, defaultSelected, onClick, hideIcon = false }: CurrencySelectorTriggerProps,
    ref
  ): JSX.Element => {
    return (
      <Button
        ref={ref}
        loading={loading}
        disabled={loading}
        onClick={onClick}
        sx={{
          px: 2,
          py: 1,
          bg: "muted",
          border: "1px solid",
          borderColor: "border",
          borderRadius: "round",
          "&:hover": { backgroundColor: "highlightPrimary" },
          "&[data-disabled]": { cursor: "default" },
        }}
      >
        <Flex sx={{ alignItems: "center" }}>
          {!hideIcon ? (
            selected ? (
              <span
                sx={{
                  display: "inline-flex",
                  borderRadius: "roundedFull",
                  border: "1px solid",
                  borderColor: "border",
                  overflow: "hidden",
                }}
              >
                <Image src={selected.logoURI} alt={selected.symbol} height={20} width={20} />
              </span>
            ) : (
              <TokenIcon token={defaultSelected} scale={2} />
            )
          ) : null}
          <Text sx={{ pl: hideIcon ? 0 : 2, fontSize: 2, fontWeight: "body" }}>
            {selected?.symbol ?? defaultSelected}
          </Text>
        </Flex>
        <Icon
          name="chevronDown"
          size="1.2rem"
          sx={{
            ml: 2,
            color: "text",
            "[disabled] &": { opacity: 0.7 },
            transition: "transform 0.2s, opacity 0.1s",
            '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
          }}
        />
      </Button>
    );
  }
);

export const DEFAULT_SELECTED_ZAP_TOKEN = { address: getAddress(WETH_ADDR), symbol: "WETH" };
interface CurrencySelectorProps {
  defaultSelectedCurrency?: { address: Address; symbol: string };
  onCurrencySelect: (token: Token) => void;
}

export function CurrencySelector({
  defaultSelectedCurrency = DEFAULT_SELECTED_ZAP_TOKEN,
  onCurrencySelect,
}: CurrencySelectorProps): JSX.Element {
  const [open, toggleOpen] = useReducer((prev) => !prev, false);
  const [loading, toggleLoading] = useReducer((prev) => !prev, false);
  const [tokens, setTokens] = useState<Record<Address, Token>>();
  const [selectedCurrency, setSelectedCurrency] = useState<Address>(defaultSelectedCurrency.address);

  const handleClick = async () => {
    toggleLoading();
    const tokens = await getAllTokens();
    setTokens(tokens);
    toggleLoading();
  };

  const handleCurrencySelect = useCallback(
    (token: Token) => {
      setSelectedCurrency(token.address);
      onCurrencySelect(token);
      toggleOpen();
    },
    [onCurrencySelect]
  );

  return (
    <CurrencySelectorDialog
      open={open}
      onOpenChange={toggleOpen}
      selectedCurrency={selectedCurrency}
      onCurrencySelect={handleCurrencySelect}
      tokens={tokens}
      trigger={
        <CurrencySelectorTrigger
          selected={tokens?.[selectedCurrency]}
          defaultSelected={defaultSelectedCurrency.symbol}
          loading={loading}
          onClick={handleClick}
        />
      }
    />
  );
}
