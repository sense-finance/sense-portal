/** @jsxImportSource theme-ui */
import { jsx } from "theme-ui";

type Props = {
  children: React.ReactChild;
  sidebar: React.ReactNode;
  sticky?: boolean;
};

// right-side sidebar – optionally sticky
// (think robinhood)
export default function Sidebar({ children, sidebar, sticky = false, ...props }: Props) {
  const stickyProps = { position: "sticky", top: 0, height: "100%" };
  return (
    <div
      sx={{
        display: "flex",
        flexWrap: "wrap",
      }}
      {...props}
    >
      <main
        sx={{
          flexGrow: 99999,
          flexBasis: 0,
          minWidth: 600,
        }}
      >
        {children}
      </main>
      <aside
        // @ts-ignore
        sx={{
          ...(sticky ? stickyProps : {}),
          ml: 4,
          pt: 4,
          flexGrow: 1,
          flexBasis: "sidebar",
        }}
      >
        {sidebar}
      </aside>
    </div>
  );
}
