/** @jsxImportSource theme-ui */
import { useState, useEffect, useRef, forwardRef } from "react";
import { Input, Text, Box, ThemeUIStyleObject } from "theme-ui";
import BigNumber from "bignumber.js";

type TokenInputProps = {
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  onChange?: (value: BigNumber) => void;
  value?: BigNumber;
  min?: BigNumber;
  max?: BigNumber;
  error?: string | false;
  sx?: ThemeUIStyleObject;
};

export default forwardRef<HTMLInputElement, TokenInputProps>(
  (
    { placeholder = "0.0", error, value, onChange, min, max, ...props }: TokenInputProps,
    ref
  ): JSX.Element => {
    const prevValue = useRef(new BigNumber(0));
    const [currentValueStr, setCurrentValueStr] = useState("");

    useEffect(() => {
      if (value && value !== prevValue.current) {
        prevValue.current = value;
      }
    }, [value]);

    const updateValue = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValueStr = e.currentTarget.value;

      const regex = /^\d*\.?\d*$/;
      if (!regex.test(newValueStr)) return; // only non-negative valid numbers
      const newValue = new BigNumber(newValueStr && newValueStr !== "." ? newValueStr : "0");
      const invalidValue = (min && newValue.lt(min)) || (max && newValue.gt(max));
      if (invalidValue) {
        return;
      }

      onChange?.(newValue);
      setCurrentValueStr(newValueStr);
    };

    return (
      <Box>
        <Input
          ref={ref}
          // FIXME: We should extend HTMLInputElement to have all the props and
          // give this component a proper arial label that comes from the
          // parent.
          aria-label="token-input"
          onChange={updateValue}
          value={currentValueStr}
          placeholder={placeholder}
          {...props}
        />
        {error && <Text sx={{ color: "error", fontSize: 2 }}>{error}</Text>}
      </Box>
    );
  }
);
