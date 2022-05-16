import { BALANCER_ERRORS, SPACE_ERRORS } from "./constants";
import { ErrorKey, Protocols } from "./types";
import { hasKey, isErrorCode, isProtocol } from "./utils";

function getMsgByErrorCode(protocol: Protocols, code: ErrorKey): string {
  switch (protocol) {
    case Protocols.BAL:
      return BALANCER_ERRORS[code];
    case Protocols.SNS:
      return SPACE_ERRORS[code];
  }
}

const ERROR_ID_REGEX = /^([A-Z]{3})#(\d{3})$/;

/**
 * Decodes an error code into the corresponding reason.
 * @param errorId - an error code of the form `CCC#000`
 * @returns The decoded error reason or null if the code is unknown
 */
function getReasonById(errorId: string): string | null {
  const match = errorId.match(ERROR_ID_REGEX);
  if (match === null) return null;

  const [, protocolName, code] = match;
  if (isProtocol(protocolName) && isErrorCode(code)) return getMsgByErrorCode(protocolName, code);

  return null;
}

/**
 * Parses a transaction-related error into a readable, user-friendly string.
 * @param error - an error object
 * @returns The decoded error reason
 */
function parseError(error: unknown): string {
  if (error && typeof error === "object" && hasKey(error, "reason") && typeof error.reason === "string") {
    const reason = getReasonById(error.reason);
    if (reason === null) return "Error reason could not be found.";
    return reason;
  }

  return "Invalid error";
}

export { parseError };
