import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import useSWR from "swr";

import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "../bignumber";
import { SENSE_FIXED_PRECISION } from "../constants";

const log = globalLog.getLogger("useClaimMorpho.tsx");

// FIXME: This needs to be appended to the URL
// `?token=<TOKEN>`
const DISTRIBUTION_URL =
  "https://raw.githubusercontent.com/sense-finance/morpho-sense-rewards/main/proof.json";

// TODO: Fetch the amount of claimable MORPHO and the merkle proof from
// https://github.com/sense-finance/morpho-sense-rewards
async function getProof(
  userAddress: string
): Promise<{ epoch: string; claimable: BigNumber; proof: string }> {
  const distribution = await fetch(`${DISTRIBUTION_URL}`).then((res) => res.json());
  const userData = distribution.proofs[userAddress.toLowerCase()];

  if (!userData) {
    throw new Error("No proof found for user");
  }

  return {
    epoch: distribution.epoch,
    claimable: new BigNumber(userData.amount).div(new BigNumber(10).pow(SENSE_FIXED_PRECISION)),
    proof: userData.proof,
  };
}

function useClaimableMorpho(userAddress?: string) {
  const response = useSWR(userAddress ? `auth/${userAddress}` : `auth`, async () => {
    if (!userAddress) return { epoch: "unknown", claimable: new BigNumber(0), proof: null };

    return getProof(userAddress);
  });

  if (response.error) log.error(response.error);

  return {
    epoch: response.data?.epoch ?? "unknown",
    claimable: response.data?.claimable ?? new BigNumber(0),
    proof: response.data?.proof ?? null,
    ...response,
  };
}

const REWARDS_DISTRIBUTOR_ADDRESS = "0x0000000000000000000000000000000000000000";
const REWARDS_DISTRIBUTOR_ABI = ["function claimed(address account) external view returns (uint256)"];

function useClaimMorphoPreview(
  userAddress: string | undefined,
  claimable: BigNumber,
  proof: string | null
): boolean {
  const key = userAddress && proof ? `claim/${userAddress}/${claimable.toString()}/proof` : null;
  const response = useSWR(key, async () => {
    if (!userAddress || !proof) return false;

    // TODO: Use an abstraction to get the signer
    const { signer } = useAccountsStore.getState();
    const rewardsDistributor = new ethers.Contract(
      REWARDS_DISTRIBUTOR_ADDRESS,
      REWARDS_DISTRIBUTOR_ABI,
      signer
    );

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
    // TODO: Use an abstraction to get the signer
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
