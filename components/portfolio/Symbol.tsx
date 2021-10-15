/** @jsxImportSource theme-ui */
import { Box, Flex, ThemeUIStyleObject } from "theme-ui";
import Image from "next/image";

type SymbolProps = {
  symbol: string;
  primary: string;
  secondary?: string;
  accent?: string;
  secondaryAccent?: string;
  sx?: ThemeUIStyleObject;
};

export default function Symbol({
  symbol,
  primary,
  secondary,
  accent,
  secondaryAccent,
  ...props
}: SymbolProps): JSX.Element {
  return (
    <Flex
      sx={{
        py: 5,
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
        {accent && (
          <div
            sx={{
              zIndex: 2,
              position: "absolute",
              top: -3,
              left: -2,
            }}
          >
            <Image src={`/images/tokens/${accent}.svg`} width={36} height={36} />
          </div>
        )}

        {secondaryAccent && (
          <div
            sx={{
              zIndex: 2,
              position: "absolute",
              top: 0,
              left: -4,
            }}
          >
            <Image src={`/images/tokens/${secondaryAccent}.svg`} width={36} height={36} />
          </div>
        )}

        <div
          sx={{
            position: "relative",
            zIndex: 1,
          }}
        >
          <Image
            src={`/images/tokens/${primary}.svg`}
            alt={`${symbol} token`}
            width={67}
            height={67}
            {...props}
          />
        </div>

        {secondary && (
          <div
            sx={{
              position: "absolute",
              top: 0,
              right: -5,
              bottom: 0,
            }}
          >
            <Image src={`/images/tokens/${secondary}.svg`} width={67} height={67} />
          </div>
        )}
      </Box>
    </Flex>
  );
}
