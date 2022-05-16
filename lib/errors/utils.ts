import { BALANCER_ERRORS, SPACE_ERRORS } from "./constants";
import { ErrorKey, Protocol } from "./types";

// We disable eslint on the next line cause changing `{}` to `Record<string, unknown>`
// makes the function not accept a value of `unknown` as a proper argument, even after
// narrowing it with `typeof error === "object"&& error !== null`.
// eslint-disable-next-line @typescript-eslint/ban-types
export function hasKey<X extends {}, Y extends PropertyKey>(obj: X, prop: Y): obj is X & Record<Y, unknown> {
  return obj.hasOwnProperty(prop);
}

const PROTOCOLS = ["SNS", "BAL"];

export function isProtocol(name: string): name is Protocol {
  return PROTOCOLS.includes(name);
}

export function isErrorCode(code: string): code is ErrorKey {
  return Object.keys(BALANCER_ERRORS).concat(Object.keys(SPACE_ERRORS)).includes(code);
}
