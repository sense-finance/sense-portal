import { BALANCER_ERRORS, SPACE_ERRORS } from "./constants";
import { BalancerErrorKey, Protocols, SpaceErrorKey } from "./types";

// We disable eslint on the next line cause changing `{}` to `Record<string, unknown>`
// makes the function not accept a value of `unknown` as a proper argument, even after
// narrowing it with `typeof error === "object"&& error !== null`.
// eslint-disable-next-line @typescript-eslint/ban-types
export function hasKey<X extends {}, Y extends PropertyKey>(obj: X, prop: Y): obj is X & Record<Y, unknown> {
  return obj.hasOwnProperty(prop);
}

export function isProtocol(name: string): name is Protocols {
  return name in Protocols;
}

export function isBalancerError(code: string): code is BalancerErrorKey {
  return code in BALANCER_ERRORS;
}

export function isSpaceError(code: string): code is SpaceErrorKey {
  return code in SPACE_ERRORS;
}
