import { Either, left, right, isRight } from "@/lib/either";
import { BALANCER_ERRORS, FALLBACK_ERROR_MESSAGE, SPACE_ERRORS } from "./constants";
import { Protocols } from "./types";
import { hasKey, isProtocol } from "./utils";

function getMsgByErrorCode(protocol: Protocols, code: string): string {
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

  const msg = getMsgByErrorCode(protocolName, code);
  return msg ? right(msg) : left("Unknown error code");
}

/**
 * Parses a transaction-related error into a readable, user-friendly string.
 * @param error - an unknown error
 * @returns The decoded error reason
 */
export function parseError(error: unknown): string {
  if (error && typeof error === "object") {
    if (hasKey(error, "reason")) {
      if (typeof error.reason === "string") {
        const reason = getReasonById(error.reason);

        if (isRight(reason)) return `An error has occurred: ${reason.right}`;
      }

      return `An error has occurred with the following info: ${JSON.stringify(error.reason)}`;
    }

    if (hasKey(error, "message") && typeof error.message === "string") {
      return `An error has occurred: ${error.message}`;
    }
  }

  return FALLBACK_ERROR_MESSAGE;
}
