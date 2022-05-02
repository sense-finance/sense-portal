/// <reference types="cypress" />
// ***********************************************************
// This example plugins/index.js can be used to load plugins
//
// You can change the location of this file or turn off loading
// the plugins file with the 'pluginsFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/plugins-guide
// ***********************************************************

// This function is called when a project is opened or re-opened (e.g. due to
// the project's config changing)

require("dotenv").config();

<<<<<<< HEAD
import { findAddress } from "@/lib/contracts";
import { SupportedNetworks } from "@/lib/constants";

module.exports = (on, config) => {
  on("task", {
    findAddress(name) {
      return findAddress(name, SupportedNetworks.ETH_LOCALHOST);
    },
  });

=======
module.exports = (on, config) => {
>>>>>>> feat: finish speccing out cypress wallet connection patterns
  config.env.TEST_MNEMONIC = process.env.TEST_MNEMONIC;
  return config;
};
