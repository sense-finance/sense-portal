/** @jsxImportSource theme-ui */

export default function KeyboardKey({ children, ...props }: React.PropsWithChildren<Record<never, any>>) {
  return (
    <span
      sx={{
        display: "inline-block",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'avenir next'",
        boxShadow: "0 0 0 1px #dedede, 1px 1px 0 1px #e8e8e8",
        mx: "0.4rem",
        width: "1.4rem",
        px: "0.3rem",
        py: "0.2rem",
        textAlign: "center",
        whiteSpace: "nowrap",
        borderRadius: ".25rem",
      }}
      {...props}
    >
      {children}
    </span>
  );
}
