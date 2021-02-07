/** @jsx jsx */
// import Link from "next/link";
// import { Stack, Inline } from "raam";
import { Flex, Text, Box, jsx } from 'theme-ui';

import Zero from '../types/zero';
import { format } from 'date-fns';
import { SupportedAssets } from '../lib/constants';
import Icon from './Icon';

type Props = {
  onSelect: (zero: Zero) => void;
  zeros: Zero[];
};

export default function FixedIncomeTable({
  onSelect,
  zeros,
  ...props
}: Props): React.ReactNode {
  return (
    <table
      sx={{ m: 0, textAlign: 'center', m: 'auto', borderCollapse: 'collapse' }}
      {...props}
    >
      <tr>
        <th sx={{ width: 6 }}>Yield Type</th>
        <th sx={{ width: 7 }}>Expiration</th>
        <th sx={{ width: 5 }}>APY</th>
        <th sx={{ width: 6 }}>+/- 2% Depth</th>
      </tr>
      <div sx={{ my: 3 }} />

      {zeros.map((zero) => (
        <tr
          onClick={() => {
            onSelect(zero);
          }}
          key={zero.asset}
          sx={{
            cursor: 'pointer',
            justifyContent: 'space-between',
            borderRadius: 'medium',
            p: 3,
            '&:hover': {
              backgroundColor: 'muted',
            },
          }}
        >
          <td
            sx={{
              p: 3,
              position: 'relative',
              borderBottomLeftRadius: 'medium',
              borderTopLeftRadius: 'medium',
            }}
          >
            <Icon
              name={zero.asset}
              size={'22px'}
              sx={{ position: 'absolute', left: 12 }}
            />
            <Text>{zero.asset}</Text>
          </td>
          <td sx={{ p: 3 }}>
            <time dateTime={zero.expiration.toLocaleDateString()}>
              {format(zero.expiration, 'LLLL d, yyyy')}
            </time>
          </td>
          <td sx={{ p: 3 }}>{zero.apy}%</td>
          <td
            sx={{
              p: 3,
              borderBottomRightRadius: 'medium',
              borderTopRightRadius: 'medium',
            }}
          >
            ${zero.twoPctDepth}
          </td>
        </tr>
      ))}
    </table>
  );
}
