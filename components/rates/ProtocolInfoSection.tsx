/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Grid, Heading, Text } from "theme-ui";

import protocolMeta from "@/lib/meta/protocolMeta";
import Rate from "@/types/rate";
import { moneyStr } from "../../lib/utils";

type ProtocolStatProps = {
  title: string;
  children: React.ReactChild;
};

function ProtocolStat({ title, children }: ProtocolStatProps): JSX.Element {
  return (
    <Box sx={{ px: 3 }}>
      <h6 sx={{ m: 0, fontSize: 2, fontWeight: "bold" }}>{title}</h6>
      <p sx={{ mt: 2, mb: 0, width: "100%", display: "inline-flex", justifyContent: "space-between" }}>
        {children}
      </p>
    </Box>
  );
}

type ProtocolStatsSectionProps = {
  rate?: Rate;
};

export default function ProtocolStatsSection({ rate }: ProtocolStatsSectionProps): JSX.Element | null {
  const hasMeta = rate && protocolMeta[rate.protocol] !== undefined;

  return hasMeta ? (
    <Flex
      sx={{
        mt: [8, 8, 8, 9],
        pb: [3, 6],
        flexDirection: "column",
        width: "100%",
      }}
    >
      <Heading sx={{ minWidth: 7 }}>About {rate.protocol}</Heading>

      <Grid gap={[2, 2, 7, 7]} columns={[1, 1, 2, 2]} sx={{ mt: 6 }}>
        <Box sx={{ pl: 4 }}>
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
        <Grid gap={[3, 3, 6, 6]} columns={[4, 4, 2, 2]} sx={{ px: 4, alignItems: "center" }}>
          <ProtocolStat title="CURRENT APY % (24h)">
            <>
              <Text sx={{ fontSize: 4 }}>11%</Text>
              <Text sx={{ fontSize: 4, color: "green" }}>+1,17%</Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="TVL (1h)">
            <>
              <Text sx={{ fontSize: 4 }}>{moneyStr(245700)}</Text>
              <Text sx={{ fontSize: 4, color: "red" }}>-1,17%</Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="7D AVG APY %">
            <>
              <Text sx={{ fontSize: 4 }}>30%</Text>
              <Text sx={{ fontSize: 4, color: "red" }}>-1,17%</Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="30D AVG APY %">
            <>
              <Text sx={{ fontSize: 4 }}>30%</Text>
              <Text sx={{ fontSize: 4, color: "green" }}>+1,17%</Text>
            </>
          </ProtocolStat>
        </Grid>
      </Grid>
    </Flex>
  ) : null;
}
