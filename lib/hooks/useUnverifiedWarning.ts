import { useReducer } from "react";

import { useSenseState } from ".";
import useAccountsStore from "@/stores/accounts";

interface UnverifiedWarningReturn {
  isAllowed: boolean;
  toggleIsAllowed: () => void;
  showWarning: boolean;
  disableActions: boolean;
}

export default function useUnverifiedWarning(isVerifiedAdapter: boolean): UnverifiedWarningReturn {
  const { permissionless } = useSenseState();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [isAllowed, toggleIsAllowed] = useReducer((prev) => !prev, false);

  const unverifiedNotAllowed = !isVerifiedAdapter && !isAllowed;
  const showWarning = !!userAddress && !!permissionless && !isVerifiedAdapter;

  return {
    isAllowed,
    toggleIsAllowed,
    showWarning,
    disableActions: unverifiedNotAllowed,
  };
}
