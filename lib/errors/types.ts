export type Protocol = "BAL" | "SNS";

export type ErrorCodes = {
  [key in Protocol]: Record<string, string>;
};
