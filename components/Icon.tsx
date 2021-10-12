/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, ThemeUIStyleObject, jsx } from "theme-ui";
import theme from "@/lib/theme";

type IconProps = {
  name: string;
  size?: string | string[] | number | number[];
  color?: string;
  role?: string;
  focusable?: string;
  sx?: ThemeUIStyleObject;
};

const Icon = React.forwardRef<HTMLDivElement, IconProps>(
  (
    { name, size, color = "currentColor", role = "presentation", focusable = "false", sx = {}, ...rest },
    forwardedRef
  ) => {
    if (!size) size = 3;
    const icons = { ...theme.icons };

    if (!icons[name]) {
      console.error(`No icon found with name ${name}`);
      return null;
    }

    return (
      <Box
        ref={forwardedRef}
        as="svg"
        sx={{ ...sx, size: size }}
        // @ts-ignore
        viewBox={icons[name].viewBox || "0 0 24 24"}
        color={color}
        display="inline-block"
        verticalAlign="middle"
        focusable={focusable}
        role={role}
        {...rest}
      >
        {icons[name].path}
      </Box>
    );
  }
);

export default Icon;
