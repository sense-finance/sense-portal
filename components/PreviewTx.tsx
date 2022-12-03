/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import BigNumber from "bignumber.js";
import { Text, Grid, ThemeUIStyleObject, Flex } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { bigNumberKFormat, formatExtremeNumber } from "@/lib/utils";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import Icon from "@/components/Icon";
import Obfuscate from "@/components/Obfuscate";

interface PreviewValueProps {
  value?: BigNumber | null;
  unit?: string;
  hideFullValue?: boolean;
  prefix?: string;
  sx?: ThemeUIStyleObject;
}

function PreviewValue({ value, unit, hideFullValue, prefix, ...props }: PreviewValueProps): JSX.Element {
  return value ? (
    <FullValueTooltip value={value} hide={hideFullValue}>
      <span sx={{ whiteSpace: "nowrap" }}>
        <span sx={{ fontFamily: "heading" }}>{prefix}</span>
        <PreviewText {...props}>
          {value.abs().lt(1000) && !value.eq(0) ? value.toFormat(3) : bigNumberKFormat(value)}
        </PreviewText>{" "}
        <span sx={{ fontFamily: "heading" }}>{unit}</span>
      </span>
    </FullValueTooltip>
  ) : (
    <div sx={{ textAlign: "end", whiteSpace: "nowrap" }}>
      {value === null ? "N/A" : <Skeleton width={40} />} {unit}
    </div>
  );
}

interface PreviewTextProps {
  sx?: ThemeUIStyleObject;
}

function PreviewText({ children, ...props }: PropsWithChildren<PreviewTextProps>): JSX.Element {
  return (
    <Text
      sx={{
        fontFamily: "heading",
        lineHeight: "1",
        textOverflow: "ellipsis",
        overflow: "hidden",
        maxWidth: "7.3rem",
        display: "inline-block",
        verticalAlign: "middle",
      }}
      {...props}
    >
      {children}
    </Text>
  );
}

interface Obfuscate {
  obfuscate?: boolean;
  obfuscateReason?: string;
}
export interface BasePreviewData extends Obfuscate {
  prefix?: string;
  unit?: string;
  hideFullValue?: boolean;
  ignoreValueColor?: boolean;
}
export interface PreviewData extends BasePreviewData {
  oldValue?: BigNumber | null;
  newValue?: BigNumber | null;
}
export interface DualValuePreviewData extends BasePreviewData {
  oldValue1?: BigNumber | null;
  oldValue2?: BigNumber | null;
  newValue1?: BigNumber | null;
  newValue2?: BigNumber | null;
}

export interface PreviewRowProps {
  title?: ReactNode;
}

function PreviewData({
  oldValue,
  newValue,
  prefix,
  unit,
  hideFullValue,
  obfuscate,
  obfuscateReason,
  ignoreValueColor,
}: PreviewData): JSX.Element {
  const hasLoaded = oldValue !== undefined && newValue !== undefined;

  return (
    <>
      <div sx={{ justifySelf: "end" }}>
        {obfuscate ? (
          <Obfuscate>N/A</Obfuscate>
        ) : (
          <PreviewValue value={oldValue} hideFullValue={hideFullValue} />
        )}
      </div>
      <span sx={{ display: "flex", px: 2 }}>
        <FullValueTooltip value={(newValue && oldValue && newValue.minus(oldValue)) ?? undefined}>
          <Flex>
            <Icon name="arrowRight" sx={{ mx: "auto" }} />
          </Flex>
        </FullValueTooltip>
      </span>
      <div sx={{ textAlign: "right" }}>
        {obfuscate ? (
          <Obfuscate reason={obfuscateReason}>N/A</Obfuscate>
        ) : (
          <PreviewValue
            value={hasLoaded ? newValue : undefined}
            unit={unit}
            hideFullValue={hideFullValue}
            prefix={prefix}
            sx={{
              color:
                hasLoaded &&
                newValue &&
                oldValue &&
                !newValue.isZero() &&
                !newValue.isEqualTo(oldValue) &&
                !ignoreValueColor
                  ? newValue.gt(oldValue)
                    ? "success"
                    : "error"
                  : "text",
            }}
          />
        )}
      </div>
    </>
  );
}

interface PreviewTitleProps {
  sx?: ThemeUIStyleObject;
}

function PreviewTitle({ children, ...props }: PropsWithChildren<PreviewTitleProps>): JSX.Element {
  return (
    <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }} {...props}>
      {children}
    </Text>
  );
}

function PreviewRow({ title, ...props }: PropsWithChildren<PreviewData & PreviewRowProps>): JSX.Element {
  return (
    <>
      <PreviewTitle>{title}</PreviewTitle>
      <PreviewData {...props} />
    </>
  );
}

function PreviewDoubleRow({
  title,
  unit,
  oldValue1,
  oldValue2,
  newValue1,
  newValue2,
  ...props
}: PropsWithChildren<DualValuePreviewData & PreviewRowProps>): JSX.Element {
  return (
    <>
      <PreviewTitle sx={{ whiteSpace: "normal", maxWidth: "6rem" }}>{title}</PreviewTitle>
      <Grid sx={{ gridTemplateColumns: "1fr auto 1fr", columnGap: 0 }}>
        <PreviewData {...props} oldValue={oldValue1} newValue={newValue1} />
      </Grid>
      <Grid sx={{ gridTemplateColumns: "1fr auto 1fr", columnGap: 0 }}>
        <PreviewData {...props} oldValue={oldValue2} newValue={newValue2} unit={unit} />
      </Grid>
    </>
  );
}

interface PreviewInfoRowProps {
  title: ReactNode;
  value: ReactNode;
  unit?: string;
}

function PreviewInfoRow({
  title,
  value,
  unit,
  ...props
}: PropsWithChildren<PreviewInfoRowProps>): JSX.Element {
  return (
    <Flex sx={{ gridColumn: "span 4", alignItems: "center", justifyContent: "space-between" }}>
      <PreviewTitle>{title}</PreviewTitle>
      <Text
        sx={{
          fontFamily: "heading",
          gridColumn: "span 3",
          display: "inline-block",
          color: "text",
          lineHeight: "1",
          verticalAlign: "middle",
          textAlign: "end",
        }}
        {...props}
      >
        {value ?? <Skeleton width={40} />}
        {unit ? ` ${unit}` : ``}
      </Text>
    </Flex>
  );
}

interface PreviewNumberRowProps extends Obfuscate {
  title: ReactNode;
  value: BigNumber | null | undefined;
  unit?: string;
}

function PreviewNumberRow({
  title,
  value,
  unit,
  obfuscate,
  obfuscateReason,
}: PropsWithChildren<PreviewNumberRowProps>): JSX.Element {
  return (
    <Flex sx={{ gridColumn: "span 4", alignItems: "center", justifyContent: "space-between" }}>
      <PreviewTitle>{title}</PreviewTitle>
      <Text
        sx={{
          fontFamily: "heading",
          gridColumn: "span 3",
          display: "inline-block",
          lineHeight: "1",
          verticalAlign: "middle",
          textAlign: "end",
        }}
      >
        {obfuscate ? (
          <Obfuscate reason={obfuscateReason}>N/A</Obfuscate>
        ) : (
          <span sx={{ color: !value || value.eq(0) ? "text" : value.gt(0) ? "success" : "error" }}>
            {value === null ? (
              "---"
            ) : value !== undefined ? (
              formatExtremeNumber(value)
            ) : (
              <Skeleton width={40} />
            )}
          </span>
        )}
        {unit ? ` ${unit}` : ``}
      </Text>
    </Flex>
  );
}

interface PreviewRootProps {
  double?: boolean;
  sx?: ThemeUIStyleObject;
}

function PreviewRoot({ children, double, ...props }: PropsWithChildren<PreviewRootProps>): JSX.Element {
  return (
    <Grid
      sx={{
        gridTemplateColumns: double ? "1fr 35% 35%" : "1fr auto auto auto",
        alignItems: "center",
        fontSize: 1,
        gridColumnGap: double ? "2rem" : 0,
        gridRowGap: 3,
      }}
      {...props}
    >
      {children}
    </Grid>
  );
}

export const Root = PreviewRoot;
export const Row = PreviewRow;
export const DoubleRow = PreviewDoubleRow;
export const InfoRow = PreviewInfoRow;
export const NumberRow = PreviewNumberRow;
export const Data = PreviewData;
export const Title = PreviewTitle;
