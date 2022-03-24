/** @jsxImportSource theme-ui */
import { forwardRef, PropsWithChildren } from "react";
import { Button, ButtonProps as ThemeUIButtonProps, Spinner, ThemeUIStyleObject } from "theme-ui";

export interface ButtonProps extends ThemeUIButtonProps {
  error?: boolean;
  loading?: boolean;
  sx?: ThemeUIStyleObject;
}

export default forwardRef<HTMLButtonElement, PropsWithChildren<ButtonProps>>(
  ({ children, loading, error, ...props }: PropsWithChildren<ButtonProps>, ref): JSX.Element => {
    return (
      <Button
        ref={ref}
        sx={{ display: "inline-flex", alignItems: "center" }}
        {...props}
        variant={error ? "errorOutline" : props.variant}
      >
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
