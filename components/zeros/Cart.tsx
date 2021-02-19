/** @jsx jsx */
import {
  Card,
  Text,
  Flex,
  Button,
  Box,
  Divider,
  Grid,
  IconButton,
  jsx,
} from 'theme-ui';
import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Stack } from 'raam';
import Bignumber from 'bignumber.js';

import Icon from '../Icon';
import TokenInput from '../TokenInput';
import Zero from '../../types/zero';

function Swap({ initialFrom, initialTo, initialApy, ...props }) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [apy, setApy] = useState(initialApy);

  const [fromAmt, setFromAmt] = useState<Bignumber>(new Bignumber(0));
  const [toAmt, setToAmt] = useState<Bignumber>(new Bignumber(0));
  const [lastChanged, setLastChanged] = useState<'from' | 'to'>('from');

  const [resultinTo, setResultingTo] = useState();

  return (
    <Flex {...props}>
      <Flex sx={{ flexDirection: 'column' }}>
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
        <Text sx={{ color: 'onBackground', mt: 2 }}>Balance: 0.00 {from}</Text>
      </Flex>

      {/* <Flex sx={{ justifyContent: "center" }}>
        <Text>
          1 {from} = {new Bignumber(14).dividedBy(fromAmt.plus(1)).toFormat(2)}{" "}
          {to}
        </Text>
      </Flex> */}

      <Flex sx={{ justifyContent: 'center', mx: 4 }}>
        <IconButton
          sx={{
            cursor: 'pointer',
            borderRadius: 'round',
            alignItems: 'center',
          }}
          aria-label="flip token swap direction"
          onClick={() => {
            const [_from, _to] = [from, to];
            setFrom(_to);
            setTo(_from);
          }}
        >
          <Icon name={'swap'} size={5} />
        </IconButton>
      </Flex>

      {/* <Flex sx={{ justifyContent: "center" }}>
        <Text>APY: {apy}%</Text>
      </Flex> */}

      <Flex sx={{ flexDirection: 'column' }}>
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
        <Text sx={{ color: 'onBackground', mt: 2 }}>Balance: 0.00 {to}</Text>
      </Flex>
    </Flex>
  );
}

export default function Cart({
  selectedZero,
  zeroAssetGroup,
  ...props
}: {
  selectedZero: Zero | null;
  zeroAssetGroup: Zero[];
}) {
  if (selectedZero) {
    const zeroName = `z${selectedZero.asset}`;
    return (
      <Card
        key={selectedZero.slug}
        sx={{
          height: '320px',
          display: 'flex',
          flexDirection: 'column',
        }}
        {...props}
      >
        <Stack gap={3}>
          <Flex sx={{ alignItems: 'center', justifyContent: 'flex-start' }}>
            <Flex sx={{ flexDirection: 'column' }}>
              <Text
                sx={{
                  mb: 2,
                  textTransform: 'uppercase',
                  fontSize: 1,
                }}
              >
                Expiry
              </Text>
              <time
                dateTime={selectedZero.expiration.toLocaleDateString()}
                sx={{ fontWeight: 'semiBold' }}
              >
                {format(selectedZero.expiration, 'LLLL d, yyyy')}
              </time>
            </Flex>

            <Flex sx={{ flexDirection: 'column', ml: 4 }}>
              <Text
                sx={{
                  mb: 2,
                  textTransform: 'uppercase',
                  fontSize: 1,
                }}
              >
                APY
              </Text>
              <Text sx={{ fontWeight: 'semiBold' }}>{selectedZero.apy}%</Text>
            </Flex>
          </Flex>
          <Divider sx={{ mx: -4, mt: -1 }} />

          <Swap
            initialFrom={zeroName}
            initialTo={selectedZero.asset}
            initialApy={selectedZero.apy}
          />

          <Grid columns={'1fr 1fr'} sx={{ mt: 3 }}>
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
        height: '320px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
      {...props}
    >
      <Text sx={{ color: 'onBackground', fontStyle: 'oblique' }}>
        Selected Zero will appear here
      </Text>
    </Card>
  );
}
