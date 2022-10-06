import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import useSWR from "swr";

import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, ethersToBn } from "../bignumber";
import { SENSE_FIXED_PRECISION } from "../constants";

const log = globalLog.getLogger("RemoveDialog.tsx");

const MERKLE_PROOF_URL = "https://github.com/sense-finance/morpho-sense-rewards";

// TODO: Fetch the amount of claimable MORPHO and the merkle proof from
// https://github.com/sense-finance/morpho-sense-rewards
async function getProof(userAddress: string): Promise<{ claimable: ethers.BigNumber; proof: string }> {
  return fetch(`${MERKLE_PROOF_URL}${userAddress}`).then((res) => res.json());
}

async function mockGetProof(): Promise<{ claimable: ethers.BigNumber; proof: string }> {
  return { claimable: ethers.BigNumber.from(100), proof: ":pepeS:" };
}

function useClaimableMorpho(userAddress?: string) {
  const response = useSWR(userAddress ? `auth/${userAddress}` : `auth`, async () => {
    if (!userAddress) return { claimable: new BigNumber(0), proof: null };

    const res = await mockGetProof(); // TODO: Change to getProof(userAddress)
    return { claimable: ethersToBn(res.claimable, SENSE_FIXED_PRECISION), proof: res.proof };
  });

  return {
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
  claimable: BigNumber;
  proof: string | null;
  canClaim: boolean;
  claim: (onFinish: () => any) => Promise<void>;
}

export default function useClaimMorpho(userAddress?: string): ClaimMorphoData {
  const { claimable, proof, mutate: mutateClaimableMorpho } = useClaimableMorpho(userAddress);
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
    claimable,
    proof,
    canClaim,
    claim,
  };
}
