import { useEffect, useState } from "react";

export default function useStickyState<T>(defaultValue: T, key: string): [T, (_: T) => void] {
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const item = window.localStorage.getItem(key);
      const value = item !== null ? JSON.parse(item) : defaultValue;
      setValue(value);
    }
  }, [defaultValue, key]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}
