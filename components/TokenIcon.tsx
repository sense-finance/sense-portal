/** @jsxImportSource theme-ui */
import { Box, Flex, ThemeUIStyleObject } from "theme-ui";
import Image from "next/image";

interface TokenIconProps {
  token: string;
  protocol?: string;
  bottomIcon?: string;
  bgIcons?: string[];

  // Multiplier to control the size of the icon.
  // Base is 1rem, i.e. 10px, so to make the
  // base icon have a width of 100px, the scale should
  // be 10.
  // By default it is 6.7.
  scale?: number;
  sx?: ThemeUIStyleObject;
}

function toRem(px: number): string {
  return `${px / 10}rem`;
}

export default function TokenIcon({
  token,
  protocol,
  bgIcons,
  bottomIcon,
  scale = 6.7,
  ...props
}: TokenIconProps): JSX.Element {
  const iconSizePx = 10;
  const scaledIconSizePx = iconSizePx * scale;
  return (
    <Flex sx={{ justifyContent: "center" }} {...props}>
      <Box
        sx={{
          display: "inline-flex",
          position: "relative",
          width: toRem(
            bgIcons?.length
              ? scaledIconSizePx / 2 + (bgIcons.length + 1) * (scaledIconSizePx / 2)
              : scaledIconSizePx
          ),
          m: "auto",
        }}
      >
        {protocol && (
          <div
            sx={{
              display: "inline-flex",
              zIndex: 10,
              position: "absolute",
              top: toRem(-1.3 * scale),
              left: toRem(-1.3 * scale),
              width: toRem(5.3 * scale),
              height: toRem(5.3 * scale),
            }}
          >
            <Image
              alt=""
              src={`/images/tokens/${protocol.toLowerCase()}.svg`}
              width={5.3 * scale}
              height={5.3 * scale}
            />
          </div>
        )}
        {bottomIcon && (
          <div
            sx={{
              display: "inline-flex",
              zIndex: 10,
              position: "absolute",
              bottom: toRem(-1.3 * scale),
              left: toRem(-1.3 * scale),
              width: toRem(5.3 * scale),
              height: toRem(5.3 * scale),
            }}
          >
            <Image
              alt=""
              src={`/images/tokens/${bottomIcon.toLowerCase()}.svg`}
              width={5.3 * scale}
              height={5.3 * scale}
            />
          </div>
        )}

        <div
          sx={{
            display: "inline-flex",
            position: "relative",
            zIndex: 9,
            width: toRem(10 * scale),
            height: toRem(10 * scale),
          }}
        >
          <Image
            alt=""
            src={`/images/tokens/${token.toLowerCase()}.svg`}
            width={10 * scale}
            height={10 * scale}
          />
        </div>

        {bgIcons?.map((bgIcon, idx) => (
          <div
            key={bgIcon}
            sx={{
              position: "absolute",
              left: 3 + 2 * idx,
              bottom: 0,
              width: toRem(10 * scale),
              height: toRem(10 * scale),
              zIndex: 8 - idx,
            }}
          >
            <Image alt="" src={`/images/tokens/${bgIcon}.svg`} width={10 * scale} height={10 * scale} />
          </div>
        ))}
      </Box>
    </Flex>
  );
}
