/** @jsxImportSource theme-ui */
import { ThemeUIStyleObject } from "theme-ui";

const HEXAGON_PATH = "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)";

type IconClipperProps = {
  path?: string;
  sx?: ThemeUIStyleObject;
};

export function IconClipper({
  path = HEXAGON_PATH,
  children,
}: React.PropsWithChildren<IconClipperProps>): JSX.Element {
  return (
    <div
      sx={{
        clipPath: path,
        "-webkit-clip-path": path,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}
