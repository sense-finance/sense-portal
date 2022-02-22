/** @jsxImportSource theme-ui */

import { ThemeUIStyleObject } from "theme-ui";

interface HeroProps {
  rotation?: number;
  sx?: ThemeUIStyleObject;
}

export default function Hero({ rotation = 0, ...props }: HeroProps): JSX.Element {
  return (
    <div
      sx={{
        top: 72,
        left: 0,
        right: 0,
        zIndex: 0,
        height: ["42rem"],
        position: "absolute",
        background: (theme) => theme?.colors?.bannerBackground,
        transform: `rotate(${rotation}deg)`,
      }}
      {...props}
    />
  );
}
