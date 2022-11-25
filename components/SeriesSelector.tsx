/** @jsxImportSource theme-ui */
import { Children, PropsWithChildren, ReactElement } from "react";
import { Box, Flex, Text, ThemeUIStyleObject } from "theme-ui";

import * as SelectCmp from "@/components/Select";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import AdapterInfo from "@/components/AdapterInfo";
import theme from "@/lib/theme";
import { bigNumberKFormat } from "@/lib/utils";
import { MATURITY_FORMAT } from "@/lib/constants";

export interface SeriesSelectorProps {
  value: string;
  defaultText?: string;
  defaultValue?: string;
  disabled?: boolean;
  sx?: ThemeUIStyleObject;
  onChange: (value: string) => void;
}

export interface SeriesSelectorItemProps extends SeriesItemProps {
  value: string;
  sx?: ThemeUIStyleObject;
}

export interface SeriesItemProps {
  maturity: dayjs.Dayjs;
  apy?: BigNumber;
  targetName: string;
  adapterDeployer: string;
  adapterNumber: number;
}

function SeriesItem({ apy, targetName, maturity, adapterDeployer, adapterNumber }: SeriesItemProps) {
  return (
    <Flex sx={{ justifyContent: "space-between", p: 1 }}>
      <Flex sx={{ flexDirection: "column" }}>
        <Text sx={{ fontWeight: "bold" }}>{apy ? bigNumberKFormat(apy) : "0.000"}% APY</Text>
        <Text sx={{ color: "neutral", fontSize: 0 }}>{maturity?.format(MATURITY_FORMAT)}</Text>
      </Flex>
      <AdapterInfo
        targetName={targetName}
        number={adapterNumber}
        verified={true}
        deployer={"Sense Finance"}
      />
    </Flex>
  );
}

export function SeriesSelectorItem({
  value,
  apy,
  targetName,
  adapterDeployer,
  adapterNumber,
  maturity,
  ...props
}: SeriesSelectorItemProps & Omit<SelectCmp.ItemProps, "textValue">) {
  return (
    <SelectCmp.Item key={value} value={value} sx={{ pr: `calc(1.2rem + ${theme.space[3]})` }} {...props}>
      <SeriesItem
        apy={apy}
        maturity={maturity}
        targetName={targetName}
        adapterDeployer={adapterDeployer}
        adapterNumber={adapterNumber}
      />
    </SelectCmp.Item>
  );
}

export function SeriesSelector({
  value,
  disabled,
  onChange,
  defaultText,
  children,
  ...props
}: PropsWithChildren<SeriesSelectorProps>): JSX.Element {
  const selected = Children.toArray(children).find((c: ReactElement) => {
    return c.props.value === value;
  }) as ReactElement;

  return (
    <SelectCmp.Root
      value={value}
      onValueChange={onChange}
      trigger={
        <SelectCmp.Trigger
          disabled={disabled}
          sx={{
            all: "unset",
            display: "flex",
            alignItems: "center",
            variant: "forms.input",
            p: 2,
            width: "100%",
            justifyContent: "space-between",
            boxSizing: "border-box",
          }}
          {...props}
        >
          {!selected ? (
            <Flex sx={{ minHeight: "5rem", alignItems: "center" }}>{defaultText ?? "Select series"}</Flex>
          ) : (
            <SeriesItem {...selected.props} />
          )}
        </SelectCmp.Trigger>
      }
    >
      <SelectCmp.Content sx={{ zIndex: 3 }}>
        <SelectCmp.Viewport>{children}</SelectCmp.Viewport>
      </SelectCmp.Content>
    </SelectCmp.Root>
  );
}

export const Select = SeriesSelector;
export const Item = SeriesSelectorItem;
