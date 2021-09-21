/** @jsxImportSource theme-ui */
import { useThemeUI, Text, Card, Flex, jsx } from "theme-ui";
import { XAxis, YAxis, LineChart, Legend, Line, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import throttle from "lodash/throttle";

import { fadeIn } from "../../lib/keyframes";
import Zero from "../../types/zero";
import invariant from "tiny-invariant";

const rates = [
  {
    time: new Date("August, 1, 2020").getTime(),
    apy: 4.3,
  },
  {
    time: new Date("November, 11, 2020").getTime(),
    apy: 7.5,
  },
  {
    time: new Date("Janurary, 7, 2021").getTime(),
    apy: 2.4,
  },
  {
    time: new Date("March, 25, 2021").getTime(),
    apy: 1.5,
  },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <Card>
        <Flex sx={{ flexDirection: "column" }}>
          <Text sx={{ mb: 1 }}>{format(label, "LLLL d, yyyy")}</Text>
          <Text>
            APY: <strong>{payload[0].value}%</strong>
          </Text>
        </Flex>
      </Card>
    );
  }

  return null;
};

export default function HistoricalRate({ mr = 20, ml = 20, mt = 5, mb = 5, ...props }) {
  const { theme } = useThemeUI() as any;

  return (
    <div
      sx={{
        animation: `${fadeIn} 350ms ease`,
        height: 7,
      }}
      {...props}
    >
      <ResponsiveContainer>
        <LineChart
          data={rates}
          margin={{
            top: mt,
            right: mr,
            left: ml,
            bottom: mb,
          }}
        >
          <XAxis
            dataKey="time"
            tickFormatter={(timestamp) => format(timestamp, "LLLL d, yyyy")}
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
          />

          <Tooltip cursor={false} isAnimationActive={false} content={<CustomTooltip />} />
          <Line
            strokeWidth={3}
            type="monotone"
            dataKey="apy"
            isAnimationActive={false}
            strokeOpacity={0.7}
            stroke={theme.colors.text}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
