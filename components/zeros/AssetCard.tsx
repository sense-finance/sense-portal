/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Input, Text, Box, Card, Flex, Grid, IconButton, jsx } from "theme-ui";
import invariant from "tiny-invariant";
import { Stack } from "raam";
import Link from "next/link";
import { format } from "date-fns";
import Bignumber from "bignumber.js";

import Flower from "../Flower";
import useUIStore from "../../stores/ui";
import { getNetwork } from "../../lib/network";
import YieldCurve from "./YieldCurve";
import Icon from "../Icon";

export function range(values): { from: number; to: number } {
  invariant(values.length > 0, "Must pass at least one number to range function");

  let from = values[0],
    to = values[0];

  values.forEach((number) => {
    from = from > number ? number : from;
    to = to > number ? to : number;
  });

  return { from, to };
}

function Field({ title, text, ...props }) {
  return (
    <Stack gap={2} sx={{ textAlign: "center" }}>
      <Text variant="caps" sx={{ fontFamily: "mono" }}>
        {title}
      </Text>
      <Text sx={{ fontFamily: "mono", fontSize: 3 }}>{text}</Text>
    </Stack>
  );
}

export default function AssetCard({ name, zeros, ...props }) {
  const [openZeroAssetCards, setZeroAssetCard] = useUIStore((state) => [
    state.openZeroAssetCards,
    state.setZeroAssetCard,
  ]);

  const isOpen = openZeroAssetCards[name];

  const { from: fromApy, to: toApy } = range(zeros.map((zero) => zero.apy));
  const { from: fromDate, to: toDate } = range(zeros.map((zero) => zero.expiration.getTime()));
  const { from: fromDepth, to: toDepth } = range(zeros.map((zero) => zero.twoPctDepth));

  const [isHoveringTop, setIsHoveringTop] = useState(false);

  return (
    <Card
      sx={{
        mb: 3,
        position: "relative",
        cursor: isOpen ? null : "pointer",
        transition: "background-color 0.1s ease",
        bg: isHoveringTop ? "muted" : null,
        "&:hover": { bg: isOpen ? null : "muted" },
      }}
      onClick={() => !isOpen && setZeroAssetCard(name, true)}
      {...props}
    >
      <Flex
        sx={{ alignItems: "center", cursor: "default" }}
        onMouseEnter={() => setIsHoveringTop(true)}
        onMouseLeave={() => setIsHoveringTop(false)}
        onClick={() => isOpen && setZeroAssetCard(name, false)}
      >
        <IconButton sx={{ borderRadius: "round", alignItems: "center", display: "block", mx: 2 }}>
          <Icon
            name={"chevron_up"}
            sx={{
              display: "block",
              margin: "auto",
              width: "14px",
              transform: isOpen ? "rotate(180deg)" : "rotate(90deg)",
              opacity: "75%",
            }}
          />
        </IconButton>

        <Icon name={name} sx={{ color: "text", mr: 3 }} size={4} />
        <Text sx={{ fontFamily: "mono", fontSize: 4 }}>{name}</Text>

        <Grid
          sx={{
            alignItems: "center",
            ml: 5,
            opacity: isOpen ? 0 : 1,
            transition: "opacity 0.035s ease",
            width: "100%",
          }}
          columns="1fr 1fr 1fr"
        >
          <Field title={"apy"} text={`${fromApy}% - ${toApy}%`} />
          <Field
            title={"maturity"}
            text={`${format(new Date(fromDate), "LLL d, yy")} - ${format(new Date(toDate), "LLL d, yy")}`}
          />
          <Field
            title={"+/- 2% Market Depth"}
            text={`${new Bignumber(fromDepth).toFormat(2)} - ${new Bignumber(toDepth).toFormat(2)}`}
          />
        </Grid>
      </Flex>
      {isOpen && (
        <Flex sx={{ flexDirection: "column" }}>
          <Text variant="caps" sx={{ my: 3 }}>
            Yield Curve
          </Text>
          <YieldCurve mt={5} mb={5} ml={25} mr={25} onActiveZeroChange={() => null} zeroAssetGroup={zeros} />

          <Text variant="caps" sx={{ my: 3 }}>
            Zeros
          </Text>
          {zeros.map((zero, i) => (
            <Link href={`/${getNetwork()}/zeros/${zero.slug}`} key={i}>
              <Grid
                sx={{
                  borderRadius: "round",
                  width: "100%",
                  p: 4,
                  cursor: "pointer",
                  "&:hover": { bg: "muted" },
                }}
                columns="1fr 2fr 2fr 2fr"
              >
                <Flower zeros={zeros} slug={zero.slug} />
                <Field title={"apy"} text={`${zero.apy}%`} />
                <Field title={"maturity"} text={format(new Date(zero.expiration), "LLLL d, yyyy")} />
                <Field title={"+/- 2% Market Depth"} text={new Bignumber(zero.twoPctDepth).toFormat(2)} />
              </Grid>
            </Link>
          ))}
        </Flex>
      )}
    </Card>
  );
}
