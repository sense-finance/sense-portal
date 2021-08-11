/** @jsxImportSource theme-ui */
import { useThemeUI, Card, Flex, Text, jsx } from "theme-ui";
import { XAxis, YAxis, LineChart, Legend, Line, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import throttle from "lodash/throttle";

import { fadeIn } from "../../lib/keyframes";
import Zero from "../../types/zero";
import invariant from "tiny-invariant";

type Props = {
  zeroAssetGroup: Zero[];
  onActiveZeroChange: (zero: Zero | null) => void;
  mr?: number;
  ml?: number;
  mt?: number;
  mb?: number;
};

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

export default function YieldCurve({
  zeroAssetGroup,
  onActiveZeroChange,
  mr = 20,
  ml = 20,
  mt = 5,
  mb = 5,
  ...props
}: Props) {
  const { theme } = useThemeUI() as any;

  const [activeZero, setActiveZero] = useState<null | Zero>(null);

  useEffect(() => {
    onActiveZeroChange(activeZero);
  }, [activeZero]);

  const assetGroupWithTs = zeroAssetGroup.map((zero) => ({
    ...zero,
    expirationTs: zero.expiration.getTime(),
  }));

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
          onMouseMove={throttle((e) => {
            if (e.activeLabel) {
              const zero = assetGroupWithTs.find((zero) => zero.expirationTs === e.activeLabel);
              invariant(zero, "Zero from chart should be in asset group");
              if (activeZero?.slug !== zero.slug) setActiveZero(zero);
            }
          }, 100)}
          onMouseLeave={() => {
            if (activeZero) setActiveZero(null);
          }}
          data={assetGroupWithTs}
          margin={{
            top: mt,
            right: mr,
            left: ml,
            bottom: mb,
          }}
        >
          <XAxis
            dataKey="expirationTs"
            tickFormatter={(timestamp) => format(timestamp, "LLLL d, yyyy")}
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
          />
          {/* <YAxis /> */}

          <Tooltip cursor={false} isAnimationActive={false} content={<CustomTooltip />} />
          <Line
            strokeWidth={3}
            type="monotone"
            dataKey="apy"
            isAnimationActive={false}
            strokeOpacity={0.7}
            stroke={theme.colors.primary}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
