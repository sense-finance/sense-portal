import { INIT_BLOCK } from "cypress/support/constants/index";
import { ACCOUNTS } from "cypress/support/constants/index";
import { forkNetwork, getSigner, visitPage } from "cypress/support/commons/index";
import { modalAddressEquals } from "cypress/support/commons/account.helpers";

describe("Index Page", () => {
  before(() => forkNetwork(INIT_BLOCK));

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
      cy.findByLabelText("connect wallet").within(() => {
        cy.findByText("Connect", { exact: false }).should("exist");
      });
    });
  });
});
