/** @jsxImportSource theme-ui */

export default function KeyboardKey({
  children,
  ...props
}: React.PropsWithChildren<Record<never, unknown>>): JSX.Element {
  return (
    <span
      sx={{
        display: "inline-block",
        fontFamily: "mono",
        boxShadow: "keyboardKey",
        mx: 1,
        width: 3,
        px: 1,
        py: "0.3rem",
        textAlign: "center",
        whiteSpace: "nowrap",
        borderRadius: "xs",
      }}
      {...props}
    >
      {children}
    </span>
  );
}
