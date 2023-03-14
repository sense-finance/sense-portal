import {
  INIT_BLOCK,
  ACCOUNTS,
  MATURED_PT_HOLDER,
  ACTIVE_SERIES,
  OWNABLE_WSTETH_ADAPTER,
} from "../common/constants";
import { visitPage } from "../common";
import {
  forkNetwork,
  getSigner,
  getTestnetProvider,
  impersonateSigner,
  stopImpersonation,
} from "../common/provider";
import { modalAddressEquals } from "../common/account";
import { GRAPH_API_MAINNET } from "@/lib/api/graph";
import { dayjs } from "@/lib/dayjs";

describe("Index Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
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
          amount: "1000",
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
