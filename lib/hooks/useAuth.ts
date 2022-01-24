import useSWR from "swr";

export default function useAuth(userAddress?: string) {
  const response = useSWR<{ isAuthenticated: boolean }>(
    userAddress ? `auth/${userAddress}` : `auth`,
    async () => {
      if (!userAddress) return { isAuthenticated: false };
      const res = await fetch(`/api/v0.1/auth/beta`, { method: "POST", body: userAddress });
      const json = await res.json();
      return { isAuthenticated: json };
    }
  );

  return {
    isBetaUser: response.data?.isAuthenticated,
    ...response,
  };
}
