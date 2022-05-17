import { Either, left, right, unwrap } from "@/lib/either";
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
 * @returns The decoded error reason or a Left with the reason the decoding failed.
 */
function getReasonById(errorId: string): Either<string, string> {
  const match = errorId.match(ERROR_ID_REGEX);
  if (match === null) return left("The error didn't match the `CCC#000` format.");

  const [, protocolName, code] = match;
  if (!isProtocol(protocolName)) return left("The protocol wasn't recognized in the error.");
  if (!isErrorCode(code)) return left("Unknown error code.");

  return right(getMsgByErrorCode(protocolName, code));
}

/**
 * Parses a transaction-related error into a readable, user-friendly string.
 * @param error - an error object
 * @returns The decoded error reason
 */
function parseError(error: unknown): string {
  if (error && typeof error === "object") {
    if (hasKey(error, "reason")) {
      return typeof error.reason === "string"
        ? unwrap(getReasonById(error.reason))
        : "Error reason is unrecoverable.";
    }

    if (hasKey(error, "message") && typeof error.message === "string") {
      return error.message;
    }
  }

  return "Invalid error object.";
}

export { parseError };
