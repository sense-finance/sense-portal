import BigNumber from "bignumber.js";
import useSWR from "swr";

import globalLog from "@/lib/logger";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { ONE_HOUR_MS, BASE_PRECISION } from "@/lib/constants";
import { getContract } from "@/lib/contracts";
import { chainApi } from "@/lib/api";

const log = globalLog.getLogger("useClaimMorpho.ts");

const DEFAULT_PREVIEW_DATA = {
  epoch: "unknown",
  accrued: new BigNumber(0),
  proof: null,
  canClaim: false,
};

function useClaimMorphoPreview(userAddress: string | undefined) {
  const response = useSWR(
    userAddress ? `morpho/${userAddress}` : null,
    async () => {
      if (!userAddress) return DEFAULT_PREVIEW_DATA;

      const [rewardsDistributor, { accrued, epoch, proof }] = await Promise.all([
        getContract("MorphoRewardsDistributor", true),
        chainApi.getAccruedMorpho(userAddress),
      ]);

      // If there exists no proof for this address, then there is nothing to claim.
      let canClaim = false;
      if (proof) {
        try {
          // This prevents the user from trying to claim if
          // the transaction would revert.
          await rewardsDistributor.callStatic.claim(userAddress, bnToEthers(accrued, BASE_PRECISION), proof);
          const claimed = await rewardsDistributor.claimed(userAddress);
          canClaim = accrued.gt(ethersToBn(claimed, BASE_PRECISION));
        } catch (e) {
          log.warn("useClaimMorphoPreview:", response.error);
          canClaim = false;
        }
      }

      return { epoch, accrued, proof, canClaim };
    },
    { refreshInterval: ONE_HOUR_MS }
  );

  if (response.error) log.error("useClaimMorphoPreview:", response.error);

  return {
    epoch: response.data?.epoch ?? DEFAULT_PREVIEW_DATA.epoch,
    accrued: response.data?.accrued ?? DEFAULT_PREVIEW_DATA.accrued,
    proof: response.data?.proof ?? DEFAULT_PREVIEW_DATA.proof,
    canClaim: response.data?.canClaim ?? DEFAULT_PREVIEW_DATA.canClaim,
    ...response,
  };
}

interface ClaimMorphoData {
  epoch: string;
  accrued: BigNumber;
  proof: string[] | null;
  canClaim: boolean;
  claim: (onMined: () => unknown) => Promise<void>;
}

export default function useClaimMorpho(userAddress?: string): ClaimMorphoData {
  const {
    epoch,
    accrued,
    proof,
    mutate: mutateClaimableMorpho,
    canClaim,
  } = useClaimMorphoPreview(userAddress);

  const track = useTransactionsStore((state) => state.track);
  const claim = async (onMined: () => unknown) => {
    const rewardsDistributor = await getContract("MorphoRewardsDistributor", true);

    log.debug(
      "Calling `RewardsDistributor.claim` with:",
      JSON.stringify({
        userAddress,
        accrued: accrued.toString(),
        proof,
      })
    );

    track(
      () => rewardsDistributor.claim(userAddress, bnToEthers(accrued, BASE_PRECISION), proof),
      `Claim MORPHO rewards for ${userAddress}.`,
      `Sense was unable to claim ${accrued.toString()} MORPHO rewards for ${userAddress}.`,
      {
        mined: () => {
          mutateClaimableMorpho();
        },
        error: (error) => log.error(`Error on claim morpho tx: ${JSON.stringify(error)}`),
        finally: onMined,
      }
    );
  };

  return {
    epoch,
    accrued,
    proof,
    canClaim,
    claim,
  };
}
