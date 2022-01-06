import * as React from "react";

export default function useStickyState<T>(defaultValue: T, key: string): [T, (_: T) => void] {
  const [value, setValue] = React.useState(() => {
    if (typeof window === "undefined") return defaultValue;
    const stickyValue = window.localStorage.getItem(key);
    return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
  });

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, [key, value]);

  return [value, setValue];
}
