/** @jsxImportSource theme-ui */
import { ReactNode, PropsWithChildren } from "react";
import BigNumber from "bignumber.js";
import { Text, Grid, ThemeUIStyleObject } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { bigNumberKFormat } from "@/lib/utils";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import Icon from "@/components/Icon";

interface PreviewValueProps {
  value?: BigNumber;
  unit?: string;
  sx?: ThemeUIStyleObject;
}

function PreviewValue({ value, unit, ...props }: PreviewValueProps): JSX.Element {
  return value ? (
    <FullValueTooltip value={value}>
      <PreviewText {...props}>
        {value.abs().lt(1000) && !value.eq(0) ? value.toFormat(3) : bigNumberKFormat(value)}
      </PreviewText>{" "}
      {unit}
    </FullValueTooltip>
  ) : (
    <div>
      <Skeleton width={40} /> {unit}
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
  key: string;
  title: ReactNode;
  oldValue?: BigNumber;
  newValue?: BigNumber;
  unit?: string;
}

function PreviewRow({ title, oldValue, newValue, unit }: PropsWithChildren<PreviewData>): JSX.Element {
  const hasLoaded = oldValue && newValue;
  return (
    <>
      <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }}>
        {title}
      </Text>
      <div sx={{ justifySelf: "end" }}>
        <PreviewValue value={oldValue} />
      </div>
      <Icon name="arrowRight" sx={{ mx: 2 }} />
      <PreviewValue
        value={hasLoaded ? newValue : undefined}
        unit={unit}
        sx={{
          color:
            hasLoaded && !newValue.isZero() && !newValue.isEqualTo(oldValue)
              ? newValue.gt(oldValue)
                ? "success"
                : "error"
              : "text",
        }}
      />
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

const Root = PreviewRoot;
const Row = PreviewRow;

const PreviewTx = {
  Root,
  Row,
};

export default PreviewTx;
