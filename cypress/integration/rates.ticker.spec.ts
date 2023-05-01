import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import { INIT_BLOCK, ACCOUNTS, ACTIVE_SERIES, USDC, USDC_DECIMALS } from "../common/constants";
import { augmentWindow, visitPage } from "../common";
import { forkNetwork, getSigner, getTestnetProvider } from "../common/provider";
import { ethersToBn } from "@/lib/bignumber";
import { dayjs } from "@/lib/dayjs";
import { MATURITY_FORMAT } from "@/lib/constants";

describe("Rates Ticker Page", () => {
  beforeEach(function () {
    forkNetwork(INIT_BLOCK);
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
      });
  });

  it("should visit the rates/[ticker] page and reflect the user's Underlying balance", function () {
    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then(() => {
      cy.findByText("Balance: 1", { exact: false }).should("exist");
    });
  });

  it("should buy PTs", function () {
    function buyPTs(amount: string): void {
      cy.log(`Buying PTs with ${amount} tokens`);
      cy.findByLabelText("amount token in").clear().type(amount);
      // Approve the Periphery to spend Jeff's token
      cy.findByRole("button", { name: /approve/i }).click();
      cy.waitForTxSuccess();

      // Once the Token has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy PTs with/i })
        .should("not.be.disabled")
        .click();
      cy.waitForTxSuccess();
    }

    const TOKEN_AMOUNT_IN = "0.1";
    const TOKEN_AMOUNT_IN_BN = new BigNumber(TOKEN_AMOUNT_IN);

    cy.task("deployPeripheryV2").as("peripheryArtifacts");
    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      cy.findByText("Balance: 1", { exact: false }).should("exist");

      cy.findByRole("combobox").click();
      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("option", { name: new RegExp(maturity, "i") }).click({ force: true });

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.TARGET_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change to target & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByRole("dialog")
        .should("be.visible")
        .findByRole("textbox")
        .click()
        .type(ACTIVE_SERIES.TARGET_NAME);
      cy.findByRole("dialog")
        .should("be.visible")
        .findByRole("option", { name: new RegExp(ACTIVE_SERIES.TARGET_NAME, "i") })
        .click({ force: true });

      buyPTs(TOKEN_AMOUNT_IN);

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change back to underlying & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByRole("dialog")
        .should("be.visible")
        .findByRole("textbox")
        .click()
        .type(ACTIVE_SERIES.UNDERLYING_NAME);
      cy.findByRole("dialog")
        .should("be.visible")
        .findAllByRole("option", { name: new RegExp(ACTIVE_SERIES.UNDERLYING_NAME, "i") })
        .should("have.length.gt", 1)
        .eq(1)
        .click({ force: true });

      buyPTs(TOKEN_AMOUNT_IN);

      cy.task("mintTokens", {
        tokenAddress: USDC,
        decimals: USDC_DECIMALS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: TOKEN_AMOUNT_IN_BN.plus(TOKEN_AMOUNT_IN_BN.times(0.000000001)).toString(),
      });

      // Change to a preselected currency & buy PTs.
      cy.findByTestId("currency-selector-trigger").should("not.be.disabled").click();
      cy.findByRole("dialog").should("be.visible").findByRole("button", { name: /usdc/i }).click();

      buyPTs(TOKEN_AMOUNT_IN);
    });
  });

  it("should swap for PTs", function () {
    const UNDERLYING_IN = "0.01";
    const UNDERLYING_IN_BN = new BigNumber(UNDERLYING_IN);

    cy.task("deployPeripheryV2").as("peripheryArtifacts");
    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      cy.findByRole("combobox").click();

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("option", { name: new RegExp(maturity, "i") }).click();

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: UNDERLYING_IN_BN.plus(UNDERLYING_IN_BN.times(0.000000001)).toString(),
      });

      cy.findByLabelText("amount token in").type(UNDERLYING_IN);
      // Approve the Periphery to spend Jeff's underlying
      cy.findByRole("button", { name: /approve/i }).click();
      cy.waitForTxSuccess();

      // Once the Underlying has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy PTs with/i })
        .should("not.be.disabled")
        .click();
      cy.waitForTxSuccess();
    });
  });

  it(`should preview YTs out from "underlying in" correctly`, function () {
    const UNDERLYING_IN = "0.01";
    const UNDERLYING_IN_BN = new BigNumber(UNDERLYING_IN);
    const yt = new ethers.Contract(
      ACTIVE_SERIES.YT,
      ["function balanceOf(address) external view returns (uint256)"],
      this.jeff
    );

    cy.task("deployPeripheryV2").as("peripheryArtifacts");
    // Turn off guarded launch so that we don't have to worry issuance caps
    cy.task("setGuarded", { guarded: false });

    visitPage(`/rates/${ACTIVE_SERIES.TARGET_NAME}`, this.jeff).then((win) => {
      augmentWindow(
        win,
        { Periphery: this.peripheryArtifacts.address },
        { Periphery: this.peripheryArtifacts.abi }
      );

      // Spy on transactions
      const txSpy = cy
        .spy(win.ethereum as NonNullable<typeof win.ethereum>, "send")
        .withArgs("eth_sendTransaction");

      cy.findByRole("radio", { name: /long/i }).click();
      cy.findByRole("combobox").click();

      const maturity = dayjs.unix(ACTIVE_SERIES.MATURITY_SECONDS).format(MATURITY_FORMAT);
      cy.findAllByRole("option", { name: new RegExp(maturity, "i") }).click();

      cy.task("mintTokens", {
        tokenAddress: ACTIVE_SERIES.UNDERLYING_ADDRESS,
        recipient: this.jeffAddress,
        // We avoid numerical errors by increasing the balance of the user by a small number
        amount: UNDERLYING_IN_BN.plus(UNDERLYING_IN_BN.times(0.000000001)).toString(),
      });

      cy.findByLabelText("amount token in").type(UNDERLYING_IN);
      // Approve the Periphery to spend Jeff's underlying
      cy.findByRole("button", { name: /approve/i }).click();
      // Once the Underlying has been approved on the Periphery, the buy button should be enabled
      cy.findByRole("button", { name: /buy YTs with/i })
        .should("not.be.disabled")
        .then(async (buyButton) => {
          // Check that once the buy button is enabled, a single approve tx has been sent
          expect(txSpy.args.length).to.eq(1);

          cy.findByLabelText("amount token out").invoke("val").as("expectedYTsOut");

          const ytBalPre = await yt.balanceOf(this.jeffAddress);

          // Click the buy button and wait until the next transaction is mined
          cy.wrap(buyButton).click();
          cy.waitUntil(
            () => txSpy.returnValues[1] && getTestnetProvider().getTransactionReceipt(txSpy.returnValues[1])
          ).then(async function (txReceipt) {
            // "function" used here so that we can access Cypress (this) context
            // @ts-ignore
            cy.log(`${txReceipt.gasUsed.toString()} gas used to buy YTs`);
            const ytBalPost = await yt.balanceOf(this.jeffAddress);
            expect(ytBalPost.toString()).not.to.be.equal(new BigNumber(0).toString());

            const diff = ethersToBn(ytBalPost.sub(ytBalPre), 18);
            // Check that we projected Jeff's YTs out correctly
            expect(diff).to.be.approxEq(new BigNumber(this.expectedYTsOut));
          });
        });
    });
  });
});
