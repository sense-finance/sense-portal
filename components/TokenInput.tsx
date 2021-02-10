/** @jsx jsx */
import { useState, useEffect, useRef, forwardRef } from 'react';
import { Input, Text, Box, jsx } from 'theme-ui';
import BigNumber from 'bignumber.js';

type Props = {
  placeholder?: string;
  onChange: (value: BigNumber) => void;
  value?: BigNumber;
  min?: BigNumber;
  max?: BigNumber;
  error?: string | false;
  style?: any;
};

export default forwardRef<HTMLInputElement, Props>(
  (
    { placeholder = '0.00', error, value, ...props }: Props,
    ref
  ): JSX.Element => {
    const prevValue = useRef(new BigNumber(0));
    const { onChange, min, max, style } = props;
    const [currentValueStr, setCurrentValueStr] = useState('');

    useEffect(() => {
      if (value && value !== prevValue.current) {
        setCurrentValueStr(value.toFixed(2));
        prevValue.current = value;
      }
    }, [value]);

    function updateValue(e: { currentTarget: { value: string } }) {
      const newValueStr = e.currentTarget.value;

      /* eslint-disable no-useless-escape */
      if (!/^((0|[1-9]\d*)(\.\d+)?)?$/.test(newValueStr)) return; // only non-negative valid numbers
      const newValue = new BigNumber(newValueStr || '0');
      const invalidValue =
        (min && newValue.lt(min)) || (max && newValue.gt(max));
      if (invalidValue) {
        return;
      }

      console.log(newValueStr, 'newValueStr');
      onChange(newValue);
      setCurrentValueStr(newValueStr);
    }

    return (
      <Box>
        <Input
          ref={ref}
          aria-label="mkr-input"
          type="number"
          onChange={updateValue}
          value={currentValueStr}
          placeholder={placeholder}
          sx={style}
        />
        {error && <Text sx={{ color: 'error', fontSize: 2 }}>{error}</Text>}
      </Box>
    );
  }
);
