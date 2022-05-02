/// <reference types="cypress" />

import { formatAddress } from "@/lib/utils";
import { closeModal } from "./index";

// Functions that interact with the account box on the top of the page
export function clickConnectAccountButton() {
  cy.get('[aria-label="connect wallet"]').click();
}

// Check that the address on the account modal is equal to this text
export function modalAddressEquals(address: string) {
  // Open modal
  clickConnectAccountButton();
  // Check address
  cy.findByRole("dialog").within(async () => {
    cy.findByText(formatAddress(address)).should("exist");
  });
  // Close modal
  closeModal();
}
