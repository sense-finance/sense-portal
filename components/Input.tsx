/** @jsxImportSource theme-ui */
import { forwardRef, ReactNode } from "react";
import { Box, Input, Text, ThemeUIStyleObject } from "theme-ui";
import { motion, AnimatePresence } from "framer-motion";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  onChange?: (value: unknown) => void;
  value?: string;
  message?: string;
  warning?: boolean;
  error?: boolean;
  variant?: string;
  after?: ReactNode;
  labelRight?: ReactNode;
  readOnly?: boolean;
  sx?: ThemeUIStyleObject;
}

export default forwardRef<HTMLInputElement, InputProps>(
  ({ warning, error, message, after, labelRight, ...props }: InputProps, ref): JSX.Element => {
    return (
      // FIXME: generalize this so that the label and after are always correctly positioned
      <>
        <motion.div sx={{ position: "relative" }}>
          <Input
            ref={ref}
            // FIXME: We should extend HTMLInputElement to have all the props and
            // give this component a proper arial label that comes from the
            // parent.
            data-warning={warning}
            data-error={error}
            variant="forms.input"
            {...props}
          />
          {labelRight && (
            <Box
              sx={{
                position: "absolute",
                display: "inline-flex",
                alignItems: "center",
                py: 3,
                right: 0,
                top: 0,
                bottom: 0,
                pr: 3,
                fontFamily: "body",
                fontSize: 1,
              }}
            >
              {labelRight}
            </Box>
          )}
          {after && (
            <Box
              sx={{
                position: "absolute",
                display: "inline-flex",
                alignItems: "center",
                color: "neutral",
                left: 0,
                bottom: 0,
                px: 3,
                pb: 2,
                fontSize: 1,
              }}
            >
              {after}
            </Box>
          )}
        </motion.div>
        <AnimatePresence>
          <motion.div
            key={message}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            {message && (
              <Text
                data-error={error}
                data-warning={warning}
                sx={{
                  display: "inline-block",
                  color: "text",
                  fontSize: 1,
                  pt: 2,
                  "&[data-error]": { color: "error" },
                  "&[data-warning]": { color: "warning" },
                }}
              >
                {message}
              </Text>
            )}
          </motion.div>
        </AnimatePresence>
      </>
    );
  }
);
