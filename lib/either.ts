export interface Left<T> {
  readonly left: NonNullable<T>;
  readonly right?: never;
}

export interface Right<U> {
  readonly left?: never;
  readonly right: NonNullable<U>;
}

export type Either<T, U> = NonNullable<Left<T> | Right<U>>;

export function unwrap<T, U>(either: Either<T, U>): NonNullable<T> | NonNullable<U> {
  if (isLeft(either)) return either.left;
  if (isRight(either)) return either.right;

  // If this line is reached the program is in an invalid state.
  throw new Error("Couldn't unwrap either: instance wasn't a Left or a Right.");
}

export function isLeft<T, U>(e: Either<T, U>): e is Left<T> {
  return e.left !== undefined;
}

export function isRight<T, U>(e: Either<T, U>): e is Right<U> {
  return e.right !== undefined;
}

export function left<T>(value: NonNullable<T>): Left<T> {
  return { left: value };
}

export function right<U>(value: NonNullable<U>): Right<U> {
  return { right: value };
}

export function caseOf<T, U, V1, V2>(
  either: Either<T, U>,
  left: (left: NonNullable<T>) => Left<V1>,
  right: (right: NonNullable<U>) => Right<V2>
): Either<V1, V2> {
  if (isLeft(either)) return left(either.left);
  if (isRight(either)) return right(either.right);

  throw new Error("Couldn't caseOf either: instance wasn't a Left or a Right.");
}

export function map<T, U, V>(
  either: Either<T, U>,
  fmap: (right: NonNullable<U>) => NonNullable<V>
): Either<T, V> {
  return caseOf(either, left, (r) => right(fmap(r)));
}
