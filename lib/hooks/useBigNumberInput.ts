import { useState, useCallback } from "react";
import BigNumber from "bignumber.js";

function useBigNumberInput(
  defaultValue: BigNumber,
  min?: BigNumber,
  max?: BigNumber
): [BigNumber, string, any, string] {
  const [value, setValue] = useState(defaultValue);
  const [valueStr, setValueStr] = useState("");
  const [error, setError] = useState(value.toString());

  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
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
  }, []);

  return [value, valueStr, onChange, error];
}

export default useBigNumberInput;
