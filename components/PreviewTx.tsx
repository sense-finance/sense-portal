/** @jsxImportSource theme-ui */
import { ReactNode, Fragment } from "react";
import BigNumber from "bignumber.js";
import { Text, Grid, ThemeUICSSObject } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { bigNumberKFormat } from "@/lib/utils";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import Icon from "@/components/Icon";

export interface Preview {
  title: ReactNode;
  oldValue?: BigNumber;
  newValue?: BigNumber;
  unit?: string;
}

interface PreviewTxProps {
  previews: Preview[];
  sx?: ThemeUICSSObject;
}

export default function PreviewTx({ previews, ...props }: PreviewTxProps): JSX.Element {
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
      {previews.map(({ oldValue, newValue, title, unit }, index) => (
        <Fragment key={index}>
          <Text variant="caps" sx={{ color: "highlightNeutral", whiteSpace: "nowrap" }}>
            {title}
          </Text>
          <div sx={{ justifySelf: "end" }}>
            {oldValue ? (
              <FullValueTooltip value={oldValue}>
                <Text
                  sx={{
                    lineHeight: "1",
                    textOverflow: "ellipsis",
                    overflow: "hidden",
                    maxWidth: "7.3rem",
                    display: "inline-block",
                    verticalAlign: "middle",
                  }}
                >
                  {oldValue.abs().lt(1000) && !oldValue.eq(0)
                    ? oldValue.toFormat(3)
                    : bigNumberKFormat(oldValue)}
                </Text>
              </FullValueTooltip>
            ) : (
              <Skeleton width={40} />
            )}
          </div>
          <Icon name="arrowRight" sx={{ mx: 2 }} />
          {newValue && oldValue ? (
            <FullValueTooltip value={newValue}>
              <Text
                sx={{
                  textOverflow: "ellipsis",
                  overflow: "hidden",
                  maxWidth: "7.3rem",
                  display: "inline-block",
                  color:
                    newValue.isZero() || newValue.isEqualTo(oldValue)
                      ? "text"
                      : newValue.gt(oldValue)
                      ? "success"
                      : "error",
                  lineHeight: "1",
                  verticalAlign: "middle",
                }}
              >
                {newValue.abs().lt(1000) && !newValue.eq(0)
                  ? newValue.toFormat(3)
                  : bigNumberKFormat(newValue)}
              </Text>{" "}
              {unit}
            </FullValueTooltip>
          ) : (
            <div>
              <Skeleton width={40} /> {unit}
            </div>
          )}
        </Fragment>
      ))}
    </Grid>
  );
}
