import { useEffect, useState } from "react";

export default function useStickyState<T>(defaultValue: T, key: string | null): [T, (_: T) => void] {
  if (key === null) {
    return [
      defaultValue,
      () => {
        // no-op setter if no key is given
      },
    ];
  }

  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const item = window.localStorage.getItem(key);
      const value = item !== null ? JSON.parse(item) : defaultValue;
      setValue(value);
    }
  }, [typeof window]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}
