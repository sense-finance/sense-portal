import {
  ACCOUNTS,
  MATURED_PT_HOLDER,
  ACTIVE_SERIES,
  OWNABLE_WSTETH_ADAPTER,
  USDC,
  USDC_DECIMALS,
} from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import {
  forkNetwork,
  getSigner,
  getTestnetProvider,
  impersonateSigner,
  stopImpersonation,
} from "../common/provider";
import { modalAddressEquals } from "../common/account";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";
import { ETH_ADDR, MATURITY_FORMAT, SupportedNetworks } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import { getProvider } from "@/lib/network";

describe("Index Page", () => {
  beforeEach(function () {
    cy.wrap(getProvider(SupportedNetworks.ETH_MAINNET))
      .as("provider")
      .then(async (provider) => {
        const block = await provider.getBlock("latest");
        forkNetwork(block.number - 6);
      });
  });

  it("should visit the landing page with the set connected account", () => {
    const jeff = getSigner(ACCOUNTS.JEFF);
    const alice = getSigner(ACCOUNTS.ALICE);

    visitPage("/", jeff).then(async () => {
      modalAddressEquals(await jeff.getAddress());
    });

    visitPage("/", alice).then(async () => {
      modalAddressEquals(await alice.getAddress());
    });

    visitPage("/", null).then(() => {
      cy.findByLabelText("connect wallet").findByText("Connect", { exact: false }).should("exist");
    });
  });

  it("should enable PT redemptions post-maturity", function () {
    cy.wrap(impersonateSigner(MATURED_PT_HOLDER))
      .as("maturedPTHolder")
      .then(() => {
        visitPage(`/`, this.maturedPTHolder).then((win) => {
          // Spy on transactions
          const txSpy = cy
            .spy(win.ethereum as NonNullable<typeof win.ethereum>, "send")
            .withArgs("eth_sendTransaction");

          // Redeem the user's entire PT balance
          cy.findByRole("radio", { name: /principal tokens/i }).click();

          // Assert that Future Position is N/A
          cy.findByTestId("pt-future-position-cell").should("contain", "N/A");

          cy.findByRole("button", { name: /manage/i }).click();
          cy.findByRole("menu")
            .should("be.visible")
            .findByRole("menuitem", { name: /redeem$/i })
            .click();

          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();

          cy.findByRole("dialog").should("be.visible").findByRole("textbox").click().type("0.1");
          cy.findByRole("button", { name: /redeem/i })
            .should("not.be.disabled")
            .then(async ($redeemButton) => {
              cy.wrap($redeemButton).click();
              const provider = getTestnetProvider();
              cy.waitUntil(
                () => txSpy.returnValues[0] && provider.getTransactionReceipt(txSpy.returnValues[0])
              ).then(async (txReceipt) => {
                // Confirm that the transaction was executed w/o reversion
                // @ts-ignore
                expect(txReceipt.status).to.eq(1);
                cy.waitForTxSuccess();

                // Cleanup so that other tests don't accidently use hardhat's impersonated address
                await stopImpersonation(MATURED_PT_HOLDER);
              });
            });
        });
      });
  });

  it("should show rlv positions", function () {
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "10",
        });
      });

    cy.task("deployRLV", OWNABLE_WSTETH_ADAPTER).then((deploymentData: any) => {
      cy.task("roll", { rlvAddress: deploymentData.rlv.id }).then((poolData: any) => {
        cy.task("mintRLVShares", {
          rlvAddress: deploymentData.rlv.id,
          recipient: this.jeffAddress,
          amount: "1",
        });

        cy.fixture("graph/positions.json").then((positionsData) => {
          // Set relevant data depending on the auto-roller we just deployed.
          const position = positionsData.data.rlvPositions[0];
          position.rlv = {
            ...position.rlv,
            ...deploymentData.rlv,
            isOnCooldown: false,
            pool: {
              ...position.rlv.pool,
              ...poolData.pool,
              series: {
                ...position.rlv.pool.series,
                ...poolData.pool.series,
              },
            },
          };
          positionsData.data.ytpositions = [];
          positionsData.data.ptpositions = [];
          positionsData.data.lpsharePositions = [];
          positionsData.data.activeSeries = [];
          positionsData.data.settledSeries = [];

          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(position).as("rlvPosition");
        });
      });

      visitPage("/", this.jeff);
      cy.wait("@positions").its("request.body").should("contain", "rlvPositions");
      cy.findByRole("radio", { name: "LP Shares (1)" }).should("exist").click();
      cy.findByTestId("rlv-icon").should("exist");
    });
  });

  it("should sell PTs", function () {
    cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
      "peripheryArtifacts"
    );
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1",
        });
      })
      .then(() => {
        const PT_AMOUNT_IN = 1;
        const PT_AMOUNT_IN_BN = new BigNumber(PT_AMOUNT_IN);
        const AMOUNT = PT_AMOUNT_IN_BN.div(10).toString();
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          positionsData.data.ytPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ptpositions).as("pts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ptpositions[1].series.pt,
            recipient: this.jeffAddress,
            amount: PT_AMOUNT_IN.toString(),
          });
        });

        visitPage("/", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByRole("radio", { name: /principal tokens/i }).click();
          cy.findAllByRole("row").should("have.length", 2);
          cy.findAllByRole("row")
            .contains(dayjs.unix(this.pts[1].series.maturity).format(MATURITY_FORMAT))
            .first()
            .closest("tr")
            .findByRole("button", { name: /manage/i })
            .click();
          cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /exit/i }).click();

          // Approve the Periphery to spend Jeff's PT tokens
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: PT_AMOUNT_IN_BN.plus(PT_AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("textbox")
            .click()
            .type(ACTIVE_SERIES.TARGET_NAME);
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("option", { name: new RegExp(ACTIVE_SERIES.TARGET_NAME, "i") })
            .click();

          cy.findAllByRole("textbox").first().click().clear().type(AMOUNT);
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.waitForTxSuccess();
          cy.findByTestId("input-token-balance").should("contain", "0.9");

          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("textbox")
            .click()
            .type(ACTIVE_SERIES.UNDERLYING_NAME);
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findAllByRole("option", { name: new RegExp(ACTIVE_SERIES.UNDERLYING_NAME, "i") })
            .should("have.length.gt", 1)
            .eq(1)
            .click({ force: true });

          cy.findAllByRole("textbox").first().click().clear().type(AMOUNT);
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.waitForTxSuccess();
          cy.findByTestId("input-token-balance").should("contain", "0.8");

          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: PT_AMOUNT_IN_BN.plus(PT_AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          cy.findAllByRole("textbox").first().click().clear().type(AMOUNT);
          cy.findByRole("button", { name: /sell/i }).should("be.disabled");
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.waitForTxSuccess();
          cy.findByTestId("input-token-balance").should("contain", "0.7");

          cy.task("mintTokens", {
            tokenAddress: ETH_ADDR,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: PT_AMOUNT_IN_BN.plus(PT_AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findAllByRole("button", { name: /eth/i })
            .first()
            .click();

          cy.findAllByRole("textbox").first().click().clear().type(AMOUNT);
          cy.findByRole("button", { name: /sell/i }).should("be.disabled");
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.waitForTxSuccess();
          cy.findByTestId("input-token-balance").should("contain", "0.6");
        });
      });
  });

  it("should sell YTs", function () {
    function sellYTs(amount: string): void {
      cy.log(`Selling ${amount} YT tokens`);
      cy.findAllByRole("textbox").first().click().clear().type(amount);
      cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
      cy.waitForTxSuccess();
    }

    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1",
        });
      })
      .then(() => {
        cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
          "peripheryArtifacts"
        );

        const YT_AMOUNT_IN = "0.001";
        const YT_AMOUNT_IN_BN = new BigNumber(YT_AMOUNT_IN);
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          positionsData.data.ptPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ytpositions).as("yts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ytpositions[1].series.yt,
            recipient: this.jeffAddress,
            amount: YT_AMOUNT_IN,
          });
        });

        visitPage("/", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByRole("radio", { name: /yield tokens/i }).click();
          cy.findAllByRole("row").should("have.length", 2);
          cy.findAllByRole("row")
            .contains(dayjs.unix(this.yts[1].series.maturity).format(MATURITY_FORMAT))
            .first()
            .closest("tr")
            .findByRole("button", { name: /manage/i })
            .click();
          cy.findByRole("menu").should("be.visible").findByRole("menuitem", { name: /sell/i }).click();

          // Approve the Periphery to spend Jeff's YT tokens
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();

          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: YT_AMOUNT_IN_BN.plus(YT_AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("textbox")
            .click()
            .type(ACTIVE_SERIES.TARGET_NAME);
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("option", { name: new RegExp(ACTIVE_SERIES.TARGET_NAME, "i") })
            .click();

          sellYTs(YT_AMOUNT_IN_BN.div(10).toString());

          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("textbox")
            .click()
            .type(ACTIVE_SERIES.UNDERLYING_NAME);
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findAllByRole("option", { name: new RegExp(ACTIVE_SERIES.UNDERLYING_NAME, "i") })
            .should("have.length.gt", 1)
            .eq(1)
            .click({ force: true });

          sellYTs(YT_AMOUNT_IN_BN.div(10).toString());

          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: YT_AMOUNT_IN_BN.plus(YT_AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          sellYTs(YT_AMOUNT_IN_BN.div(10).toString());
        });
      });
  });

  it("should combine PTs & YTs", function () {
    function combine(amount: string): void {
      cy.log(`Combining ${amount} of PTs & YTs`);
      cy.findByLabelText("Enter Amount").clear().type(amount);

      // Once the Token has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /combine/i })
        .should("not.be.disabled")
        .click();
      cy.waitForTxSuccess();
    }

    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then((jeffAddress) => {
        cy.task("mintTokens", {
          tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
          recipient: jeffAddress,
          amount: "1",
        });
      })
      .then(() => {
        cy.task("setPeriphery", { peripheryAddress: "0x1DC2cFF5451B839d83b6D2598779C90f34CD3Bc7" }).as(
          "peripheryArtifacts"
        );

        const AMOUNT_IN = "0.001";
        const AMOUNT_IN_BN = new BigNumber(AMOUNT_IN);
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ptpositions).as("pts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ptpositions[1].series.pt,
            recipient: this.jeffAddress,
            amount: AMOUNT_IN,
          });
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ytpositions[1].series.yt,
            recipient: this.jeffAddress,
            amount: AMOUNT_IN,
          });
        });

        visitPage("/", this.jeff).then((win) => {
          augmentWindow(
            win,
            { Periphery: this.peripheryArtifacts.address },
            { Periphery: this.peripheryArtifacts.abi }
          );

          cy.findByRole("radio", { name: /principal tokens/i }).click();
          cy.findAllByRole("button", { name: /manage/i })
            .should("have.lengthOf.at.least", 1)
            .first()
            .click();
          cy.findByRole("menu")
            .should("be.visible")
            .findByRole("menuitem", { name: /exit now/i })
            .click();

          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("heading", { name: /exit now/i });

          cy.log("Open the settings menu and check the combine toggle");
          cy.findByTestId("settings-menu-icon").should("be.visible").click();
          cy.findByRole("checkbox").check({ force: true }).should("be.checked");
          cy.get("body").type("{esc}");
          cy.findByRole("checkbox").should("not.exist");

          // Approve PTs
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();

          // Approve YTs
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();

          cy.log("Combine PTs and YTs into Underlying");
          combine(AMOUNT_IN_BN.div(4).toString());

          cy.log("Combine PTs and YTs into Target");
          cy.task("mintTokens", {
            tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("textbox")
            .click()
            .type(ACTIVE_SERIES.TARGET_NAME);
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("option", { name: new RegExp(ACTIVE_SERIES.TARGET_NAME, "i") })
            .click();
          combine(AMOUNT_IN_BN.div(4).toString());

          cy.log("Combine PTs and YTs into USDC");
          cy.task("mintTokens", {
            tokenAddress: USDC,
            decimals: USDC_DECIMALS,
            recipient: this.jeffAddress,
            // We avoid numerical errors by increasing the balance of the user by a small number
            amount: AMOUNT_IN_BN.plus(AMOUNT_IN_BN.times(0.000000001)).toString(),
          });

          // Change to a preselected currency & buy PTs.
          cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
          cy.findByTestId("currency-selector-dialog")
            .should("be.visible")
            .findByRole("button", { name: /usdc/i })
            .click();

          combine(AMOUNT_IN_BN.div(4).toString());

          cy.log("Assert PT Balance is zero");
          cy.findByRole("dialog")
            .should("be.visible")
            .contains(/balance: 0.0/i);
        });
      });
  });

  it("should show sponsored and settled series", function () {
    cy.fixture("graph/positions.json").then((positionsData) => {
      positionsData.data.rlvPositions = [];
      positionsData.data.ytPositions = [];
      positionsData.data.ptPositions = [];
      cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
    });

    visitPage("/", getSigner(ACCOUNTS.JEFF));

    cy.findByRole("radio", { name: /your series/i })
      .should("exist")
      .click();
    cy.get("table").findByText("maUSDC");

    cy.findByRole("radio", { name: /settled/i })
      .should("exist")
      .click();
    cy.get("table").findByText(/settler/i);
  });

  it("should settle series", function () {
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress")
      .then(() => {
        cy.task("sponsorSeries", { userAddress: this.jeffAddress }).then(({ adapterAddress, maturity }) => {
          cy.fixture("graph/positions.json").then((positionsData) => {
            positionsData.data.rlvPositions = [];
            positionsData.data.lpsharePositions = [];
            positionsData.data.ytpositions = [];
            positionsData.data.ptpositions = [];
            const series = positionsData.data.activeSeries[0];
            series.adapter = adapterAddress;
            series.adapterMeta.id = adapterAddress;
            series.maturity = maturity;
            cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          });

          visitPage("/", this.jeff);

          cy.task("setTimestamp", { timestamp: maturity + 40 });

          cy.clock(
            dayjs
              .unix(maturity + 100)
              .utc()
              .toDate(),
            ["Date"]
          );

          cy.findByRole("radio", { name: /your series/i })
            .should("exist")
            .click();

          cy.findByRole("button", { name: /settle/i }).click();

          cy.findByRole("dialog")
            .findByRole("button", { name: /settle/i })
            .click();

          cy.waitForTxSuccess();
        });
      });
  });

  it("should settle rlv series", function () {
    cy.wrap(getSigner(ACCOUNTS.JEFF))
      .as("jeff")
      .then((jeff) => jeff.getAddress())
      .as("jeffAddress");

    cy.task("deployRLV", OWNABLE_WSTETH_ADAPTER).then((deploymentData: any) => {
      cy.task("roll", { rlvAddress: deploymentData.rlv.id, userAddress: this.jeffAddress }).then(
        (poolData: any) => {
          cy.fixture("graph/positions.json").then((positionsData) => {
            positionsData.data.rlvPositions = [];
            positionsData.data.lpsharePositions = [];
            positionsData.data.ytpositions = [];
            positionsData.data.ptpositions = [];
            const series = positionsData.data.activeSeries[0];
            series.adapter = poolData.pool.series.adapter;
            series.adapterMeta.id = poolData.pool.series.adapter;
            series.maturity = poolData.pool.series.maturity;
            series.adapterMeta.rlvs = [{ id: deploymentData.rlv.id }];
            cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          });
          const maturity = Number.parseInt(poolData.pool.series.maturity);

          visitPage("/", this.jeff);

          cy.task("setTimestamp", { timestamp: maturity + 40 });

          cy.clock(
            dayjs
              .unix(maturity + 100)
              .utc()
              .toDate(),
            ["Date"]
          );

          cy.findByRole("radio", { name: /your series/i })
            .should("exist")
            .click();

          cy.findByRole("button", { name: /settle/i }).click();

          cy.findByRole("dialog")
            .findByRole("button", { name: /settle/i })
            .click();

          cy.waitForTxSuccess();
        }
      );
    });
  });
});
