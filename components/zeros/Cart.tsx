/** @jsxImportSource theme-ui */
import { Card, Text, Flex, Button, Box, Divider, Grid, IconButton, jsx } from "theme-ui";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Stack } from "raam";
import Bignumber from "bignumber.js";

import Icon from "../Icon";
import TokenInput from "../TokenInput";
import Zero from "../../types/zero";

function Swap({ initialFrom, initialTo, initialApy, ...props }) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [apy, setApy] = useState(initialApy);

  const [fromAmt, setFromAmt] = useState<Bignumber>(new Bignumber(0));
  const [toAmt, setToAmt] = useState<Bignumber>(new Bignumber(0));
  const [lastChanged, setLastChanged] = useState<"from" | "to">("from");

  const [resultinTo, setResultingTo] = useState();

  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Stack gap={2}>
        <Flex sx={{ mb: 1 }}>
          <Icon name={from} size={4} mr={2} />
          <Text sx={{ fontSize: 4, mb: 2 }}>{from}</Text>
        </Flex>
        <TokenInput
          onChange={setFromAmt}
          // value={new Bignumber(14)
          //   .dividedBy(fromAmt.plus(1))
          //   .dividedBy(fromAmt)}
        />
        <Text sx={{ color: "onBackground", mt: 2, fontFamily: "mono" }}>Balance: 0.00 {from}</Text>
      </Stack>

      {/* <Flex sx={{ justifyContent: "center" }}>
        <Text>
          1 {from} = {new Bignumber(14).dividedBy(fromAmt.plus(1)).toFormat(2)}{" "}
          {to}
        </Text>
      </Flex> */}

      <Flex
        sx={{
          justifyContent: "center",
          mx: 4,
          my: 4,
        }}
      >
        <Box
          sx={{
            p: 2,
            borderRadius: "round",
            width: "fit-content",
            transition: "background 0.15s ease",
            "&:hover": {
              bg: "muted",
            },
          }}
        >
          <IconButton
            sx={{
              cursor: "pointer",
              borderRadius: "round",
              alignItems: "center",
            }}
            aria-label="flip token swap direction"
            onClick={() => {
              const [_from, _to] = [from, to];
              setFrom(_to);
              setTo(_from);
            }}
          >
            <Icon name={"arrowSwitch"} size={4} sx={{ transform: "rotate(90deg)" }} />
          </IconButton>
        </Box>
      </Flex>

      {/* <Flex sx={{ justifyContent: "center" }}>
        <Text>APY: {apy}%</Text>
      </Flex> */}

      <Stack gap={2}>
        <Flex sx={{ mb: 1 }}>
          <Icon name={to} size={4} mr={2} />
          <Text sx={{ fontSize: 4, mb: 2 }}>{to}</Text>
        </Flex>
        <TokenInput
          onChange={setToAmt}
          // value={new Bignumber(14)
          //   .dividedBy(fromAmt.plus(1))
          //   .multipliedBy(fromAmt)}
        />
        <Text sx={{ color: "onBackground", mt: 2, fontFamily: "mono" }}>Balance: 0.00 {to}</Text>
      </Stack>
    </Flex>
  );
}

export default function Cart({
  zero,
  zeroAssetGroup,
  ...props
}: {
  zero: Zero | null;
  zeroAssetGroup: Zero[];
}) {
  if (zero) {
    const zeroName = `z${zero.asset}`;
    return (
      <Card
        key={zero.slug}
        sx={{
          display: "flex",
          flexDirection: "column",
        }}
        {...props}
      >
        <Stack gap={3}>
          <Swap initialFrom={zero.asset} initialTo={zeroName} initialApy={zero.apy} />

          <Grid columns={"1fr 1fr"} sx={{ mt: 3 }}>
            <Button>Approve</Button>
            <Button>Swap</Button>
          </Grid>
        </Stack>
      </Card>
    );
  }

  return (
    <Card
      sx={{
        height: "320px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
      {...props}
    >
      <Text sx={{ color: "onBackground", fontStyle: "oblique" }}>Selected Zero will appear here</Text>
    </Card>
  );
}
