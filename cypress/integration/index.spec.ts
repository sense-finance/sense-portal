import { INIT_BLOCK, ACCOUNTS } from "@/cypress/common/constants";
import { visitPage } from "@/cypress/common";
import { forkNetwork, getSigner } from "@/cypress/common/provider";
import { modalAddressEquals } from "@/cypress/common/account";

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
