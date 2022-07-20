/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import BigNumber from "bignumber.js";
import { Text, Grid, ThemeUIStyleObject } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { bigNumberKFormat } from "@/lib/utils";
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
    <FullValueTooltip value={value} hide={hideFullValue} alignRight>
      <span sx={{ fontFamily: "heading" }}>{prefix}</span>
      <PreviewText {...props}>
        {value.abs().lt(1000) && !value.eq(0) ? value.toFormat(3) : bigNumberKFormat(value)}
      </PreviewText>{" "}
      <span sx={{ fontFamily: "heading" }}>{unit}</span>
    </FullValueTooltip>
  ) : (
    <div sx={{ textAlign: "end" }}>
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

export interface PreviewData {
  oldValue?: BigNumber | null;
  newValue?: BigNumber | null;
  prefix?: string;
  unit?: string;
  hideFullValue?: boolean;
  obfuscate?: boolean;
  obfuscateReason?: string;
  ignoreValueColor?: boolean;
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
}: PreviewData) {
  const hasLoaded = oldValue !== undefined && newValue !== undefined;

  return <><div sx={{ justifySelf: "end" }}>
        {obfuscate ? (
          <Obfuscate>N/A</Obfuscate>
        ) : (
          <PreviewValue value={oldValue} hideFullValue={hideFullValue} />
        )}
      </div>
      <span sx={{ display: "flex", px: 2 }}>
        <Icon name="arrowRight" sx={{ mx: "auto" }} />
      </span>
      {obfuscate ? (
        <div>
          <Obfuscate reason={obfuscateReason}>N/A</Obfuscate>
        </div>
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
      )}</>
}

interface PreviewTitleProps {
  sx?: ThemeUIStyleObject;
}

function PreviewTitle({ children, ...props }: PropsWithChildren<PreviewTitleProps>) {
  return <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }} {...props}>
  {children}
</Text>
}

function PreviewRow({
  title,
  ...props
}: PropsWithChildren<PreviewData & { title?: string }>): JSX.Element {
  return (
    <>
      <PreviewTitle>{ title }</PreviewTitle>
      <PreviewData {...props}/>
    </>
  );
}

interface PreviewInfoRowProps {
  title: ReactNode;
  value: ReactNode;
}

function PreviewInfoRow({ title, value }: PropsWithChildren<PreviewInfoRowProps>): JSX.Element {
  return (
    <>
      <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }}>
        {title}
      </Text>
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
      >
        {value ?? <Skeleton />}
      </Text>
    </>
  );
}

interface PreviewRootProps {
  sx?: ThemeUIStyleObject;
}

function PreviewRoot({ children, ...props }: PropsWithChildren<PreviewRootProps>): JSX.Element {
  return (
    <Grid
      sx={{
        gridTemplateColumns: "1fr auto auto auto",
        alignItems: "center",
        fontSize: 1,
        gridColumnGap: 0,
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
export const InfoRow = PreviewInfoRow;
export const Data = PreviewData;
export const Title = PreviewTitle;