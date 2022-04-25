import { TestAccount } from "../types/TestAccount";
import keypairs from "./keypairs.json";

enum TestAccountsEnum {
  normal = "normal",
}

interface TestAccounts {
  [key: string]: TestAccount;
}

export const TEST_ACCOUNTS: TestAccounts = {
  [TestAccountsEnum.normal]: {
    name: "MakerDAO address 100MKR/5ETH",
    address: "0x8028Ef7ADA45AA7fa31EdaE7d6C30BfA5fb3cf0B",
    key: "89dc8729657f93064432dc2e85136b90296fedfda086d4e610dd60c7d7654c41",
  },
};

const usedAddresses = {};

function getRandomNumber(max: number): number {
  return Math.floor(Math.random() * max);
}

export function getTestAccount(): TestAccount {
  // We have only seeded the first 50 accounts with 0.5 ETH
  const MAX_ACCOUNT = 50;
  let number = getRandomNumber(MAX_ACCOUNT);

  while (usedAddresses[number] === true) {
    number = getRandomNumber(MAX_ACCOUNT);
  }

  usedAddresses[number] = true;

  return {
    address: keypairs.addresses[number],
    key: keypairs.keys[number],
    name: "Random test account;",
  };
}

export function getTestAccountByIndex(i: number): TestAccount {
  return {
    address: keypairs.addresses[i],
    key: keypairs.keys[i],
    name: "Random test account;",
  };
}
