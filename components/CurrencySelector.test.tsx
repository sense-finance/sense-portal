import { render, screen, within, mockBN, waitFor } from "@/test/test-utils";
import { CurrencySelector, DEFAULT_SELECTED_ZAP_TOKEN } from "@/components/CurrencySelector";
import userEvent from "@testing-library/user-event";
import { getAddress } from "ethers/lib/utils";
import { ETH_ADDR } from "@/lib/constants";

jest.mock("@/stores/accounts", () => {
  return (selector) =>
    selector({
      connectAccount: jest.fn(),
      disconnectAccount: jest.fn(),
      currentAccount: {
        address: undefined,
      },
    });
});

// Avoids jest's "Invalid variable access" error.
const mockDai = getAddress("0x6b175474e89094c44da98b954eedeac495271d0f");
const mockAddresses = {
  [getAddress("0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2")]: {
    chainId: 1,
    address: getAddress("0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"),
    name: "WETH",
    symbol: "WETH",
    decimals: 18,
    logoURI: "https://assets.coingecko.com/coins/images/2518/thumb/weth.png?1628852295",
  },
  [mockDai]: {
    chainId: 1,
    address: mockDai,
    name: "Dai",
    symbol: "DAI",
    decimals: 18,
    logoURI: "https://assets.coingecko.com/coins/images/9956/thumb/4943.png?1636636734",
  },
  [getAddress("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48")]: {
    chainId: 1,
    address: getAddress("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
    name: "USD Coin",
    symbol: "USDC",
    decimals: 6,
    logoURI: "https://assets.coingecko.com/coins/images/6319/thumb/USD_Coin_icon.png?1547042389",
  },
  [getAddress("0xdac17f958d2ee523a2206206994597c13d831ec7")]: {
    chainId: 1,
    address: getAddress("0xdac17f958d2ee523a2206206994597c13d831ec7"),
    name: "Tether",
    symbol: "USDT",
    decimals: 6,
    logoURI: "https://assets.coingecko.com/coins/images/325/thumb/Tether.png?1668148663",
  },
  [getAddress("0xba100000625a3754423978a60c9317c58a424e3d")]: {
    chainId: 1,
    address: getAddress("0xba100000625a3754423978a60c9317c58a424e3d"),
    name: "Balancer",
    symbol: "BAL",
    decimals: 18,
    logoURI: "https://assets.coingecko.com/coins/images/11683/thumb/Balancer.png?1592792958",
  },
  [getAddress(ETH_ADDR)]: {
    chainId: 1,
    address: getAddress(ETH_ADDR),
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
    logoURI: "https://tokens.1inch.io/0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee.png",
  },
};
jest.mock("@/lib/api/chain", () => {
  const originalChain = jest.requireActual("@/lib/api/chain");

  return {
    ...originalChain,
    getAllTokens() {
      return mockAddresses;
    },
  };
});
jest.mock("@/lib/hooks", () => {
  const originalHooks = jest.requireActual("@/lib/hooks");

  return {
    ...originalHooks,
    useBalance(tokenAddress) {
      if (tokenAddress === mockDai) return { balance: mockBN(1) };
      return {
        balance: mockBN(0),
      };
    },
  };
});

describe("Currency Selector component", () => {
  it("should filter & select a currency", async () => {
    const mockCurrencySelectHandler = jest.fn();
    render(
      <CurrencySelector
        onCurrencySelect={mockCurrencySelectHandler}
        defaultSelectedCurrency={DEFAULT_SELECTED_ZAP_TOKEN}
      />
    );

    const button = await screen.findByRole("button", { name: DEFAULT_SELECTED_ZAP_TOKEN.symbol });
    expect(button).toBeInTheDocument();

    userEvent.click(button);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getAllByRole("option")).toHaveLength(Object.keys(mockAddresses).length);
    // Three times because it is featured and both the symbol and name are "WETH".
    expect(within(dialog).getAllByText("WETH")).toHaveLength(3);
    expect(within(dialog).getByRole("option", { name: /BAL/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /WETH/ })).toBeDisabled();

    const input = within(dialog).getByRole("textbox");
    expect(input).toBeInTheDocument();
    userEvent.type(input, "DAI");
    // We need to wait here since the filtering is debounced.
    // The length is 2 because we always display the selected currency.
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(2));

    const daiOption = within(dialog).getByRole("option", { name: /DAI/ });
    expect(daiOption).toBeInTheDocument();
    expect(within(dialog).getByText("1.00")).toBeInTheDocument();

    expect(mockCurrencySelectHandler).not.toHaveBeenCalled();
    userEvent.click(daiOption);
    expect(mockCurrencySelectHandler).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /DAI/ })).toBeInTheDocument();
  });

  it("should display all tokens that match a prefix", async () => {
    const mockCurrencySelectHandler = jest.fn();
    render(
      <CurrencySelector
        onCurrencySelect={mockCurrencySelectHandler}
        defaultSelectedCurrency={DEFAULT_SELECTED_ZAP_TOKEN}
      />
    );

    const button = await screen.findByRole("button", { name: DEFAULT_SELECTED_ZAP_TOKEN.symbol });
    expect(button).toBeInTheDocument();

    userEvent.click(button);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    const input = within(dialog).getByRole("textbox");
    expect(input).toBeInTheDocument();
    userEvent.type(input, "USD");
    // We need to wait here since the filtering is debounced.
    // The length is 3 because we always display the selected currency, and
    // it should show USDC and USDT.
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(3));
    expect(within(dialog).getByRole("option", { name: /USDC/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /USDT/ })).toBeInTheDocument();
  });

  it("should search by address", async () => {
    const mockCurrencySelectHandler = jest.fn();
    render(
      <CurrencySelector
        onCurrencySelect={mockCurrencySelectHandler}
        defaultSelectedCurrency={DEFAULT_SELECTED_ZAP_TOKEN}
      />
    );

    const button = await screen.findByRole("button", { name: DEFAULT_SELECTED_ZAP_TOKEN.symbol });
    expect(button).toBeInTheDocument();

    userEvent.click(button);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    const input = within(dialog).getByRole("textbox");
    expect(input).toBeInTheDocument();
    userEvent.type(input, ETH_ADDR);
    // We need to wait here since the filtering is debounced.
    // The length is 1 because we only display the searched address.
    await waitFor(() => expect(within(dialog).getByRole("option", { name: /ETH/ })).toBeInTheDocument());
  });
});
