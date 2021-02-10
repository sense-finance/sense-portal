/** @jsx jsx */
import { Card, Text, Flex, Button, Box, IconButton, jsx } from 'theme-ui';
import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Stack } from 'raam';
import { Listbox, ListboxOption } from '@reach/listbox';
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

  const [resultinTo, setResultingTo] = useState();

  return (
    <Stack {...props}>
      <Flex sx={{ flexDirection: 'column' }}>
        <Flex sx={{ mb: 1 }}>
          <Icon name={from} size={'coinSmall'} mr={2} />
          <Text>{from}</Text>
        </Flex>
        <TokenInput
          onChange={setFromAmt}
          value={new Bignumber(14)
            .dividedBy(fromAmt.plus(1))
            .dividedBy(fromAmt)}
        />
        <Text sx={{ color: 'onBackground' }}>Balance: 0.00 {from}</Text>
      </Flex>

      <Flex sx={{ justifyContent: 'center' }}>
        <Text>
          1 {from} = {new Bignumber(14).dividedBy(fromAmt.plus(1)).toFormat(2)}{' '}
          {to}
        </Text>
      </Flex>

      <Flex sx={{ justifyContent: 'center' }}>
        <IconButton
          aria-label="flip token swap direction"
          onClick={() => {
            const [_from, _to] = [from, to];
            setFrom(_to);
            setTo(_from);
          }}
        >
          <Icon name={'swap'} size={'coinSmall'} />
        </IconButton>
      </Flex>

      <Flex sx={{ justifyContent: 'center' }}>
        <Text>APY: {apy}%</Text>
      </Flex>

      <Flex sx={{ flexDirection: 'column' }}>
        <Flex sx={{ mb: 1 }}>
          <Icon name={to} size={'coinSmall'} mr={2} />
          <Text>{to}</Text>
        </Flex>
        <TokenInput
          onChange={setToAmt}
          value={new Bignumber(14)
            .dividedBy(fromAmt.plus(1))
            .multipliedBy(fromAmt)}
        />
        <Text sx={{ color: 'onBackground' }}>Balance: 0.00 {to}</Text>
      </Flex>
    </Stack>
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
          height: 'cart',
          display: 'flex',
          flexDirection: 'column',
        }}
        {...props}
      >
        <Stack gap={4}>
          <Flex sx={{ alignItems: 'center', justifyContent: 'center' }}>
            <time dateTime={selectedZero.expiration.toLocaleDateString()}>
              Expiring {format(selectedZero.expiration, 'LLLL d, yyyy')}
            </time>

            {/* <Listbox aria-labelledby={`${selectedZero.asset} exp`}>
              <ListboxOption value="default">
                Expiring{" "}
                <time dateTime={selectedZero.expiration.toLocaleDateString()}>
                  {format(selectedZero.expiration, "LLLL d, yyyy")}
                </time>
              </ListboxOption>
              {zeroAssetGroup
                .filter((zero) => zero.slug !== selectedZero.slug)
                .map(({ expiration }) => (
                  <ListboxOption
                    value={expiration.toLocaleDateString()}
                    key={expiration.toLocaleDateString()}
                  >
                    Expiring{" "}
                    <time dateTime={expiration.toLocaleDateString()}>
                      {format(expiration, "LLLL d, yyyy")}
                    </time>
                  </ListboxOption>
                ))}
            </Listbox> */}
          </Flex>
          <Swap
            initialFrom={zeroName}
            initialTo={selectedZero.asset}
            initialApy={selectedZero.apy}
          />

          <Flex sx={{ justifyContent: 'space-between' }}>
            <Button sx={{ width: 'buttonMed' }}>Approve</Button>
            <Button sx={{ width: 'buttonMed' }}>Swap</Button>
          </Flex>
        </Stack>
      </Card>
    );
  }

  return (
    <Card
      sx={{
        height: 'cart',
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
