export enum TxStatus {
  Initialized = "Initialized",
  Pending = "Pending",
  Mined = "Mined",
  Error = "Error",
}

export type TXInitialized = {
  from: string;
  status: TxStatus.Initialized;
  id: string;
  submittedAt: Date;
  message: string | null;
  hash: null;
  error: null;
  errorType: null;
};

export type TXPending = {
  from: string;
  status: TxStatus.Pending;
  id: string;
  submittedAt: Date;
  message: string | null;
  hash: string;
  error: null;
  errorType: null;
};

export type TXMined = Omit<TXPending, "status"> & {
  status: TxStatus.Mined;
};

export type TXError = {
  from: string;
  status: TxStatus.Error;
  id: string;
  submittedAt: Date;
  message: string | null;
  hash: string | null;
  error: string | null;
  errorType: string;
};

type TX = TXInitialized | TXPending | TXMined | TXError;

export default TX;
