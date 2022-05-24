import { BALANCER_ERRORS, SPACE_ERRORS } from "./constants";

export enum Protocols {
  BAL = "BAL",
  SNS = "SNS",
}

export type ErrorCodes = {
  [key in Protocols]: Record<string, string>;
};

export type BalancerErrorKey = keyof typeof BALANCER_ERRORS;
export type SpaceErrorKey = keyof typeof SPACE_ERRORS;
