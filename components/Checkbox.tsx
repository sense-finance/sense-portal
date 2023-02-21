/** @jsxImportSource theme-ui */
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";

export function Root({ children, ...props }: CheckboxPrimitive.CheckboxProps): JSX.Element {
  return (
    <CheckboxPrimitive.Root
      {...props}
      sx={{
        all: "unset",
        backgroundColor: "background",
        width: 24,
        height: 24,
        borderRadius: "small",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        "&:hover": { boxShadow: (theme) => `0 0 0 2px ${theme?.colors?.border}` },
      }}
    >
      {children}
    </CheckboxPrimitive.Root>
  );
}

export const Indicator = CheckboxPrimitive.Indicator;
