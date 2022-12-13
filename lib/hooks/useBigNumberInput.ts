import { useState, useCallback } from "react";
import BigNumber from "bignumber.js";

function useBigNumberInput(
  defaultValue: BigNumber = new BigNumber(0),
  min?: BigNumber,
  max?: BigNumber
): [BigNumber, string, any, any, string] {
  const [value, setValue] = useState(defaultValue);
  const [valueStr, setValueStr] = useState("");
  const [error, setError] = useState(value.toString());

  const setAmount = (value: BigNumber) => {
    setValueStr(value.toString());
    setValue(value);
  };

  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValueStr = e.currentTarget.value;

      const regex = /^\d*\.?\d*$/;
      if (!regex.test(newValueStr)) return; // only non-negative valid numbers
      const newValue = new BigNumber(newValueStr && newValueStr !== "." ? newValueStr : "0");
      setValueStr(newValueStr);
      const invalidValue = (min && newValue.lt(min)) || (max && newValue.gt(max));
      if (invalidValue) {
        setError("Number too small or large");
      }

      setValue(newValue);
    },
    [max, min]
  );

  return [value, valueStr, onChange, setAmount, error];
}

export default useBigNumberInput;
