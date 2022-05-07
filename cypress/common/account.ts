/// <reference types="cypress" />

import { formatAddress } from "@/lib/utils";

// Check that the address on the account modal is equal to the address provided
export function modalAddressEquals(address: string) {
  cy.findByLabelText("connect wallet").click();
  cy.findByRole("dialog").within(async () => {
    cy.findByText(formatAddress(address)).should("exist");
  });
  cy.findByLabelText("close").click();
}
