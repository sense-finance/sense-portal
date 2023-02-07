import { useMemo } from "react";

// Longest Common Subsequence
// https://en.wikipedia.org/wiki/Longest_common_subsequence
// This algorithm is commonly used as an implementation of fuzzy search.
// It takes two strings and returns the length of the longest common subsequence.
// It could be extended to return one of the longest common subsequences,
// to support highlighting the matched characters. We could also probably
// improve performance because we know that the token symbols won't change
// frequently.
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

function getScoreThreshold(query: string): number {
  return query.length <= 1 ? query.length : 1 + Math.floor(query.length / 2);
}

export function useSearch<T extends { symbol: string }>({
  query,
  collection,
  disable = true,
}: SearchParams<T>): (T & { score: number })[] {
  return useMemo(() => {
    if (disable) return collection.map((item) => ({ ...item, score: 0 }));

    const score_threshold = getScoreThreshold(query);
    return collection
      .map((t) => ({ ...t, score: lcs(query, t.symbol) }))
      .filter((t) => t.score >= score_threshold)
      .sort((a, b) => b.score - a.score);
  }, [disable, collection, query]);
}
