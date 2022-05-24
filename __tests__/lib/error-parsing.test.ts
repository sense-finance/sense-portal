import { BALANCER_ERRORS, FALLBACK_ERROR_MESSAGE, SPACE_ERRORS } from "@/lib/errors/constants";
import { parseError } from "@/lib/errors";
import { BalancerErrorKey, SpaceErrorKey } from "@/lib/errors/types";

interface IError<T> {
  reason?: T;
}

function buildReasonError<T>(reason: T): IError<T> {
  return { reason };
}

function buildProtocolError(protocol: string, code: string): IError<string> {
  return buildReasonError(`${protocol}#${code}`);
}

describe("Error parsing logic", () => {
  it.each(Object.keys(BALANCER_ERRORS))("should parse BAL#%s", (code: BalancerErrorKey) => {
    const error = buildProtocolError("BAL", code);

    const expected = BALANCER_ERRORS[code];
    const actual = parseError(error);
    expect(expected).toEqual(actual);
  });

  it.each(Object.keys(SPACE_ERRORS))("should parse SNS#%s", (code: SpaceErrorKey) => {
    const error = buildProtocolError("SNS", code);

    const expected = SPACE_ERRORS[code];
    const actual = parseError(error);
    expect(expected).toEqual(actual);
  });

  it("should parse errors with a reason of type string", () => {
    const reason = "TRANSFER_FROM_FAILED";
    const error = buildReasonError(reason);

    const expected = reason;
    const actual = parseError(error);
    expect(actual).toMatch(expected);
  });

  it("should parse errors with a reason of type unknown", () => {
    const reasons = [null, 3, { sense: "is cool" }];
    reasons.forEach((reason) => {
      const error = buildReasonError(reason);

      const expected = JSON.stringify(reason);
      const actual = parseError(error);
      expect(actual).toMatch(expected);
    });
  });

  it("should parse errors with a message", () => {
    const message = "TRANSFER_FROM_FAILED";
    const error = new Error(message);

    const expected = message;
    const actual = parseError(error);
    expect(actual).toMatch(expected);
  });

  it("should handle unknown errors", () => {
    const errors = [null, 3, { sense: "is cool" }, "sense is veeeery cool"];
    errors.forEach((error) => {
      const actual = parseError(error);
      expect(FALLBACK_ERROR_MESSAGE).toBe(actual);
    });
  });
});
