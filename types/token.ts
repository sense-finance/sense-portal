export type Token = {
  name: string;
  balance: string;
};

export type StrippedToken = Token & {
  impliedRate: number;
  maturity: Date;
  profit: number;
};

export type Target = Token & {
  apy: number;
};

export type SToken = Token & {
  apy: number;
};

export type Zero = StrippedToken & {
  fixedRate: number;
};

export type Claim = StrippedToken & {
  interesAccrued: number;
};

export type PositionKind = Target | SToken | Zero | Claim;
