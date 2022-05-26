export interface Left<T> {
  left: NonNullable<T>;
  right?: never;
}

export interface Right<U> {
  left?: never;
  right: NonNullable<U>;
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
