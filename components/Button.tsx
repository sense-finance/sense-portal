/** @jsxImportSource theme-ui */
import { forwardRef, PropsWithChildren } from "react";
import { Button, ButtonProps, Spinner, ThemeUIStyleObject } from "theme-ui";

interface CustomButtonProps extends ButtonProps {
  loading?: boolean;
  sx?: ThemeUIStyleObject;
}

export default forwardRef<HTMLButtonElement, PropsWithChildren<CustomButtonProps>>(
  ({ children, loading, ...props }: PropsWithChildren<CustomButtonProps>, ref): JSX.Element => {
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
