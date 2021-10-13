/** @jsxImportSource theme-ui */

export default function KeyboardKey({
  children,
  ...props
}: React.PropsWithChildren<Record<never, unknown>>): JSX.Element {
  return (
    <span
      sx={{
        display: "inline-block",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'avenir next'",
        boxShadow: "keyboardKey",
        mx: 1,
        width: 3,
        px: 1,
        py: "0.2rem",
        textAlign: "center",
        whiteSpace: "nowrap",
        fontWeight: "bold",
        borderRadius: "xs",
      }}
      {...props}
    >
      {children}
    </span>
  );
}
