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

  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return null;
    const stickyValue = window.localStorage.getItem(key);
    return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}
