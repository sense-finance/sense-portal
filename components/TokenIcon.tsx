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

function toRem(val: number) {
  return `${val / 10}rem`;
}

export default function TokenIcon({
  token,
  assetType,
  protocol,
  scale = 6.7,
  ...props
}: TokenIconProps): JSX.Element {
  return (
    <Flex sx={{ justifyContent: "center" }} {...props}>
      <Box
        sx={{
          position: "relative",
          mx: "auto",
          pl: protocol ? toRem(2.3 * scale) : 0,
          pt: protocol ? toRem(2.3 * scale) : 0,
          pr: assetType ? toRem(4 * scale) : 0,
        }}
      >
        {protocol && (
          <div
            sx={{
              zIndex: 2,
              position: "absolute",
              top: 0,
              left: 0,
              width: toRem(5.3 * scale),
              height: toRem(5.3 * scale),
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
            width: toRem(10 * scale),
            height: toRem(10 * scale),
          }}
        >
          <Image src={`/images/tokens/${token.toLowerCase()}.svg`} width={10 * scale} height={10 * scale} />
        </div>

        {assetType && (
          <div
            sx={{
              position: "absolute",
              right: 0,
              bottom: 0,
              width: toRem(10 * scale),
              height: toRem(10 * scale),
            }}
          >
            <Image src={`/images/tokens/${assetType}.svg`} width={10 * scale} height={10 * scale} />
          </div>
        )}
      </Box>
    </Flex>
  );
}
