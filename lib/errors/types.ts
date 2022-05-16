import { BALANCER_ERRORS, SPACE_ERRORS } from "./constants";

export type Protocol = "BAL" | "SNS";

export type ErrorCodes = {
  [key in Protocol]: Record<string, string>;
};

type BalancerErrorKey = keyof typeof BALANCER_ERRORS;
type SpaceErrorKey = keyof typeof SPACE_ERRORS;
export type ErrorKey = BalancerErrorKey | SpaceErrorKey;
