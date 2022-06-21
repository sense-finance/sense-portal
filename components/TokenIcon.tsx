/** @jsxImportSource theme-ui */
import { Box, Flex, ThemeUIStyleObject } from "theme-ui";
import Image from "next/image";

interface TokenIconProps {
  token: string;
  protocol?: string;
  assetType?: "pt" | "yt";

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
  const isValidAssetType = assetType === "pt" || assetType === "yt";
  return (
    <Flex sx={{ justifyContent: "center" }} {...props}>
      <Box
        sx={{
          position: "relative",
          mx: "auto",
          pr: isValidAssetType ? toRem(4 * scale) : 0,
        }}
      >
        {protocol && (
          <div
            sx={{
              display: "inline-flex",
              zIndex: 2,
              position: "absolute",
              top: toRem(-1.3 * scale),
              left: toRem(-1.3 * scale),
              width: toRem(5.3 * scale),
              height: toRem(5.3 * scale),
            }}
          >
            <Image
              alt={`${protocol} icon`}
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
          <Image
            alt={`${token} icon`}
            src={`/images/tokens/${token.toLowerCase()}.svg`}
            width={10 * scale}
            height={10 * scale}
          />
        </div>

        {isValidAssetType && (
          <div
            sx={{
              position: "absolute",
              right: 0,
              bottom: 0,
              width: toRem(10 * scale),
              height: toRem(10 * scale),
            }}
          >
            <Image
              alt={`${assetType} icon`}
              src={`/images/tokens/${assetType}.svg`}
              width={10 * scale}
              height={10 * scale}
            />
          </div>
        )}
      </Box>
    </Flex>
  );
}
