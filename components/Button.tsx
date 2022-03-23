/** @jsxImportSource theme-ui */
import { forwardRef, PropsWithChildren } from "react";
import { Button, ButtonProps as ThemeUIButtonProps, Spinner, ThemeUIStyleObject } from "theme-ui";

export interface ButtonProps extends ThemeUIButtonProps {
  loading?: boolean;
  sx?: ThemeUIStyleObject;
}

export default forwardRef<HTMLButtonElement, PropsWithChildren<ButtonProps>>(
  ({ children, loading, ...props }: PropsWithChildren<ButtonProps>, ref): JSX.Element => {
    return (
      <Button ref={ref} sx={{ display: "inline-flex", alignItems: "center" }} {...props}>
        {loading ? (
          <>
            <span sx={{ width: 0 }}>&nbsp;</span>
            <Spinner size={16} sx={{ color: "currentColor" }} />
          </>
        ) : (
          children
        )}
      </Button>
    );
  }
);
