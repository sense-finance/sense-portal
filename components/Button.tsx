/** @jsxImportSource theme-ui */
import { forwardRef, PropsWithChildren } from "react";
import { Button, ButtonProps, Spinner, ThemeUIStyleObject } from "theme-ui";

interface CustomButtonProps extends ButtonProps {
  loading?: boolean;
}

export default forwardRef<HTMLButtonElement, PropsWithChildren<CustomButtonProps>>(
  ({ children, sx, loading, ...props }: PropsWithChildren<CustomButtonProps>, ref): JSX.Element => {
    return (
      <Button sx={sx} {...props} ref={ref}>
        {loading ? <Spinner size={16} /> : children}
      </Button>
    );
  }
);
