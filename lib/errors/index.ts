import { BALANCER_ERRORS, ERROR_ID_REGEX, SPACE_ERRORS } from "./constants";
import { Protocol } from "./types";

function getMsgByErrorCode(protocol: Protocol, code: string): string {
  switch (protocol) {
    case "BAL":
      return BALANCER_ERRORS[code];
    case "SNS":
      return SPACE_ERRORS[code];
  }
}

function parseProtocolError(errorId: string): string | null {
  const match = errorId.match(ERROR_ID_REGEX);
  if (match === null) return null;

  const [, protocol, code] = match;

  return getMsgByErrorCode(protocol as Protocol, code);
}

export { parseProtocolError };
