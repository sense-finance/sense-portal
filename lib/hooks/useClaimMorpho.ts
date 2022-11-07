import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import useSWR from "swr";

import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "../bignumber";
import { ONE_HOUR_MS, SENSE_FIXED_PRECISION } from "../constants";
import { getProof } from "../api/chain";

const log = globalLog.getLogger("useClaimMorpho.tsx");

function useClaimableMorpho(userAddress?: string) {
  const response = useSWR(
    userAddress ? `morpho/${userAddress}` : null,
    async () => {
      if (!userAddress) return { epoch: "unknown", claimable: new BigNumber(0), proof: null };

      return getProof(userAddress);
    },
    { refreshInterval: ONE_HOUR_MS }
  );

  if (response.error) log.error(response.error);

  return {
    epoch: response.data?.epoch ?? "unknown",
    claimable: response.data?.claimable ?? new BigNumber(0),
    proof: response.data?.proof ?? null,
    ...response,
  };
}

const REWARDS_DISTRIBUTOR_ADDRESS = "0x6bce2D632fc8a327e6Ea353b028999bfCbCb6fcD";
const REWARDS_DISTRIBUTOR_ABI = [
  "function claimed(address account) external view returns (uint256)",
  "function claim(address _account, uint256 _claimable, bytes32[] calldata _proof) external",
];

function useClaimMorphoPreview(
  userAddress: string | undefined,
  claimable: BigNumber,
  proof: string | null
): boolean {
  const key = userAddress && proof ? `claim/${userAddress}/${claimable.toString()}/proof` : null;
  const response = useSWR(key, async () => {
    if (!userAddress || !proof) return false;

    const { signer } = useAccountsStore.getState();
    const rewardsDistributor = new ethers.Contract(
      REWARDS_DISTRIBUTOR_ADDRESS,
      REWARDS_DISTRIBUTOR_ABI,
      signer
    );

    // This prevents allowing the user to try to claim if
    // the transaction would revert.
    await rewardsDistributor.callStatic.claim(
      userAddress,
      bnToEthers(claimable, SENSE_FIXED_PRECISION),
      proof
    );

    const claimed = await rewardsDistributor.claimed(userAddress);

    return claimable.gt(ethersToBn(claimed, SENSE_FIXED_PRECISION));
  });

  return !!response.data && !response.error;
}

interface ClaimMorphoData {
  epoch: string;
  claimable: BigNumber;
  proof: string | null;
  canClaim: boolean;
  claim: (onFinish: () => any) => Promise<void>;
}

export default function useClaimMorpho(userAddress?: string): ClaimMorphoData {
  const { epoch, claimable, proof, mutate: mutateClaimableMorpho } = useClaimableMorpho(userAddress);
  const canClaim = useClaimMorphoPreview(userAddress, claimable, proof);

  const track = useTransactionsStore((state) => state.track);
  const claim = async (onFinish: () => any) => {
    const { signer } = useAccountsStore.getState();
    const rewardsDistributor = new ethers.Contract(
      REWARDS_DISTRIBUTOR_ADDRESS,
      REWARDS_DISTRIBUTOR_ABI,
      signer
    );

    log.debug(
      "Calling `RewardsDistributor.claim` with:",
      JSON.stringify({
        userAddress,
        claimable: claimable.toString(),
        proof,
      })
    );

    track(
      () => rewardsDistributor.claim(userAddress, bnToEthers(claimable, SENSE_FIXED_PRECISION), proof),
      `Claim MORPHO rewards for ${userAddress}.`,
      `Sense was unable to claim ${claimable.toString()} MORPHO rewards for ${userAddress}.`,
      {
        mined: () => {
          mutateClaimableMorpho();
        },
        error: (error) => log.error(`Error on claim morpho tx: ${JSON.stringify(error)}`),
        finally: onFinish,
      }
    );
  };

  return {
    epoch,
    claimable,
    proof,
    canClaim,
    claim,
  };
}
