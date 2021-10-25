/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, Text } from "theme-ui";

import protocolMeta from "@/lib/meta/protocolMeta";
import Rate from "@/types/rate";

type ProtocolInfoSectionProps = {
  rate?: Rate;
};

export default function ProtocolInfoSection({ rate }: ProtocolInfoSectionProps): JSX.Element | null {
  const hasMeta = rate && protocolMeta[rate.protocol] !== undefined;

  return hasMeta ? (
    <Flex sx={{ width: "100%", justifyContent: "center" }}>
      <Flex
        sx={{
          mt: [8, 8, 8, 9],
          pb: [3, 6],
          flexDirection: "column",
          width: "100%",
        }}
      >
        <Heading sx={{ minWidth: 7 }}>About {rate.protocol}</Heading>

        <Flex sx={{ width: "100%", mt: 6 }}>
          <Box sx={{ width: "68.4rem", pl: 4 }}>
            {protocolMeta[rate.protocol].description.map((text: string) => (
              <p key={text.slice(0, 10)} sx={{ mt: 0 }}>
                <Text sx={{ fontSize: "1.8rem" }}>{text}</Text>
              </p>
            ))}
            <Box>
              <a
                target="_blank"
                href={protocolMeta[rate.protocol].link}
                rel="noreferrer"
                sx={{ variant: "links.primary" }}
              >
                Read more
              </a>
            </Box>
          </Box>
        </Flex>
      </Flex>
    </Flex>
  ) : null;
}
