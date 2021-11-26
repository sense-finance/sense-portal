/** @jsxImportSource theme-ui */
import { Box, Flex, ThemeUIStyleObject } from "theme-ui";
import Image from "next/image";

type ZerosOrClaims = "zeros" | "claims";
interface TokenIconProps {
  token: string;
  protocol?: string;
  assetType?: ZerosOrClaims;

  // Multiplier to control the size of the icon.
  // Base is 1rem, i.e. 10px, so to make the
  // base icon have a width of 100px, the scale should
  // be 10.
  // By default it is 6.7.
  scale?: number;
  sx?: ThemeUIStyleObject;
}

export default function TokenIcon({
  token,
  assetType,
  protocol,
  scale = 6.7,
  ...props
}: TokenIconProps): JSX.Element {
  return (
    <Flex
      sx={{
        pt: 5,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Box
        sx={{
          position: "relative",
          mx: "auto",
        }}
      >
        {protocol && (
          <div
            sx={{
              zIndex: 2,
              position: "absolute",
              top: -3,
              left: -2,
            }}
          >
            <Image
              src={`/images/tokens/${protocol.toLowerCase()}.svg`}
              width={5.3 * scale}
              height={5.3 * scale}
            />
          </div>
        )}

        <div
          sx={{
            position: "relative",
            zIndex: 1,
          }}
        >
          <Image
            src={`/images/tokens/${token.toLowerCase()}.svg`}
            width={10 * scale}
            height={10 * scale}
            {...props}
          />
        </div>

        {assetType && (
          <div
            sx={{
              position: "absolute",
              top: 0,
              right: -5,
              bottom: 0,
            }}
          >
            <Image src={`/images/tokens/${assetType}.svg`} width={10 * scale} height={10 * scale} />
          </div>
        )}
      </Box>
    </Flex>
  );
}
