/** @jsxImportSource theme-ui */
import { Box, Flex, ThemeUIStyleObject } from "theme-ui";
import Image from "next/image";

type ZerosOrClaims = "zeros" | "claims";
type SymbolProps = {
  symbol: string;
  name: string;
  protocol?: string;
  stripKind?: ZerosOrClaims;
  isSToken?: boolean;
  sx?: ThemeUIStyleObject;
};

export default function Symbol({
  symbol,
  name,
  stripKind,
  protocol,
  isSToken,
  ...props
}: SymbolProps): JSX.Element {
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
            <Image src={`/images/tokens/${protocol}.svg`} width={36} height={36} />
          </div>
        )}

        {isSToken && (
          <div
            sx={{
              zIndex: 2,
              position: "absolute",
              top: 0,
              left: -4,
            }}
          >
            <Image src={`/images/tokens/sense.svg`} width={36} height={36} />
          </div>
        )}

        <div
          sx={{
            position: "relative",
            zIndex: 1,
          }}
        >
          <Image
            src={`/images/tokens/${name}.svg`}
            alt={`${symbol} token`}
            width={67}
            height={67}
            {...props}
          />
        </div>

        {stripKind && (
          <div
            sx={{
              position: "absolute",
              top: 0,
              right: -5,
              bottom: 0,
            }}
          >
            <Image src={`/images/tokens/${stripKind}.svg`} width={67} height={67} />
          </div>
        )}
      </Box>
    </Flex>
  );
}
