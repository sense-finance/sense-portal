import {
  INIT_BLOCK,
  ACCOUNTS,
  MATURED_PT_HOLDER,
  ACTIVE_SERIES,
  OWNABLE_WSTETH_ADAPTER,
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
import { MATURITY_FORMAT } from "@/lib/constants";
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
          amount: "1000",
        });
      });

    cy.task("deployRLV", OWNABLE_WSTETH_ADAPTER).then((deploymentData: any) => {
      cy.task("roll", deploymentData.rlv.id).then((poolData: any) => {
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
        cy.task("deployPeripheryV2").as("peripheryArtifacts");

        const ptAmount = "0.001";
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          positionsData.data.ytPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ptpositions).as("pts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ptpositions[1].series.pt,
            recipient: this.jeffAddress,
            amount: ptAmount,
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
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();
          cy.findByRole("textbox").click().type(ptAmount);
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.findAllByRole("row").should("have.length", 0);
        });
      });
  });

  it.only("should sell YTs", function () {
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
        cy.task("deployPeripheryV2").as("peripheryArtifacts");

        const ytAmount = "0.001";
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          positionsData.data.ptPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ytpositions).as("yts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ytpositions[1].series.yt,
            recipient: this.jeffAddress,
            amount: ytAmount,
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
          cy.findByRole("dialog")
            .should("be.visible")
            .findByRole("button", { name: /approve/i })
            .click();
          cy.waitForTxSuccess();
          cy.findByRole("textbox").click().type(ytAmount);
          cy.findByRole("button", { name: /sell/i }).should("not.be.disabled").click();
          cy.findAllByRole("row").should("have.length", 0);
        });
      });
  });

  it("should combine PTs & YTs", function () {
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
        cy.task("deployPeripheryV2").as("peripheryArtifacts");

        const ptAmount = "0.001";
        cy.fixture("graph/positions.json").then((positionsData) => {
          positionsData.data.rlvPositions = [];
          cy.intercept("POST", `${GRAPH_API_MAINNET}*`, positionsData).as("positions");
          cy.wrap(positionsData.data.ptpositions).as("pts");
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ptpositions[1].series.pt,
            recipient: this.jeffAddress,
            amount: ptAmount,
          });
          cy.task("mintTokens", {
            tokenAddress: positionsData.data.ytpositions[1].series.yt,
            recipient: this.jeffAddress,
            amount: ptAmount,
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

          cy.log("Combine PTs and YTs");
          cy.findByRole("dialog")
            .should("be.visible")
            .findAllByRole("button", { name: /max/i })
            .first()
            .click();
          cy.findByRole("button", { name: /combine/i }).click();
          cy.waitForTxSuccess();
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
});
