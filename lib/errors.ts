export const TX_NOT_ENOUGH_FUNDS = "Sender doesn't have enough funds to send tx";

export function parseTxError(_error): string {
  const error = _error.message ? _error.message : _error;
  if (error.includes("sender doesn't have enough funds")) {
    return TX_NOT_ENOUGH_FUNDS;
  }
  return error;
}
