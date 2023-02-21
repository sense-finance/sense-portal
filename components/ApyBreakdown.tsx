/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject, Heading, Text } from "theme-ui";
import WithTooltip from "@/components/WithTooltip";
import type { ApyDetails, RewardToken } from "@/types/models";
import { TokenList } from "./TokenList";
import TokenIcon from "./TokenIcon";
import { getTargetUnderlying, getTickerMetadata } from "../lib/utils";

type RewardTokenInfo = Pick<RewardToken, "token" | "symbol">;

interface ApyDetailsProps {
  token?: string;
  apyDetails: ApyDetails | null;
  rewardTokens: RewardTokenInfo[];
}

const cellText: ThemeUIStyleObject = {
  fontSize: 1,
  fontWeight: "bold",
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};

export function ApyBreakdown({ apyDetails, rewardTokens, token }: ApyDetailsProps): JSX.Element {
  return (
    <Text sx={cellText}>
      <WithTooltip
        side="top"
        icon={
          token ? (
            <TokenIcon
              token={getTargetUnderlying(token) ?? token}
              protocol={getTickerMetadata(token)?.icon}
              scale={1.6}
              sx={{ pt: 0 }}
            />
          ) : null
        }
        content={
          <Flex sx={{ flexDirection: "column" }}>
            <Heading as="h3" variant="styles.h3" sx={{ m: 0, color: "mutedNeutral" }}>
              APY Breakdown
            </Heading>
            <Flex sx={{ pt: 2, justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }}>
                Supply APY:
              </Text>
              <Text
                sx={{
                  fontFamily: "heading",
                  lineHeight: "1",
                  display: "inline-block",
                }}
              >
                {apyDetails?.apyBase ? apyDetails.apyBase.toFixed(2) : "--- "}%
              </Text>
            </Flex>
            <Flex sx={{ pt: 2, justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }}>
                Rewards APY:
              </Text>
              <Text
                sx={{
                  fontFamily: "heading",
                  lineHeight: "1",
                  display: "inline-flex",
                  alignItems: "center",
                  pl: 3,
                }}
              >
                {apyDetails?.apyReward ? apyDetails.apyReward.toFixed(2) : "--- "}%
                <TokenList tokens={rewardTokens} scale={1.4} sx={{ pl: 1, mb: "0.2rem" }} />
              </Text>
            </Flex>
          </Flex>
        }
      >
        <Text sx={cellText}>
          {apyDetails ? (apyDetails.apyBase + apyDetails.apyReward).toPrecision(3) : "--- "}%
        </Text>
      </WithTooltip>
    </Text>
  );
}
