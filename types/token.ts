export type Token = {
  name: string;
  balance: number;
  symbol: string;
};

export type Target = Token & {
  apy: number;
};

export type SToken = Token & {
  apy: number;
};

export type StrippedToken = Token & {
  impliedRate: number;
  maturity: Date;
  profit: number;
};

export type Zero = StrippedToken & {
  fixedRate: number;
};

export type Claim = StrippedToken & {
  accruedInterest: number;
};

export type TokenKind = Target | SToken | Zero | Claim;

export type Position = {
  target: Target;
  sToken?: SToken;
  zeros?: Zero;
  claims?: Claim;
};
