import { useMemo } from "react";

function lcs(pattern: string, word: string) {
  const s = word.toLowerCase();
  const p = pattern.toLowerCase();

  const m = s.length;
  const n = p.length;

  const dp: number[][] = [];
  let result = 0;
  for (let i = 0; i < m + 1; i++) dp.push(Array(n + 1));

  for (let i = 0; i < m + 1; i++) {
    for (let j = 0; j < n + 1; j++) {
      if (i === 0 || j === 0) dp[i][j] = 0;
      else if (s[i - 1] === p[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        result = Math.max(result, dp[i][j]);
      } else dp[i][j] = 0;
    }
  }

  return result;
}

interface SearchParams<T extends { symbol: string }> {
  query: string;
  collection: T[];
  disable?: boolean;
}

export function useSearch<T extends { symbol: string }>({
  query,
  collection,
  disable = true,
}: SearchParams<T>): T[] {
  return useMemo(() => {
    if (disable) return [];
    return collection
      .map((t) => ({ ...t, score: lcs(query, t.symbol) }))
      .filter((t) => t.score >= query.length / 2)
      .sort((a, b) => b.score - a.score);
  }, [disable, collection, query]);
}
