/** @jsxImportSource theme-ui */
import { forwardRef, ReactNode } from "react";
import { Box, Input, Text, ThemeUIStyleObject } from "theme-ui";

interface InputProps {
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  onChange?: (value: unknown) => void;
  value?: string;
  error?: string;
  variant?: string;
  after?: ReactNode;
  labelRight?: ReactNode;
  readOnly?: boolean;
  sx?: ThemeUIStyleObject;
}

export default forwardRef<HTMLInputElement, InputProps>(
  ({ error, after, labelRight, ...props }: InputProps, ref): JSX.Element => {
    return (
      // FIXME: generalize this so that the label and after are always correctly
      // positioned
      <Box sx={{ position: "relative" }}>
        <Input
          ref={ref}
          // FIXME: We should extend HTMLInputElement to have all the props and
          // give this component a proper arial label that comes from the
          // parent.
          {...props}
        />
        {labelRight && (
          <Box
            sx={{
              position: "absolute",
              display: "inline-flex",
              alignItems: "flex-start",
              py: 3,
              right: 0,
              top: 0,
              bottom: 0,
              pr: 4,
              fontFamily: "body",
              fontSize: 3,
            }}
          >
            {labelRight}
          </Box>
        )}
        {error && <Text sx={{ color: "error", fontSize: 2 }}>{error}</Text>}
        {after && (
          <Box
            sx={{
              position: "absolute",
              display: "inline-flex",
              alignItems: "center",
              color: "borderGray",
              left: 0,
              bottom: 0,
              pr: 4,
              pb: 2,
              pl: 4,
              fontSize: 1,
            }}
          >
            {after}
          </Box>
        )}
      </Box>
    );
  }
);
