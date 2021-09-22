/** @jsxImportSource theme-ui */
import { Box, useThemeUI, ThemeUIContextValue, jsx } from 'theme-ui';

type IconProps = {
  name: string;
  size?: string | string[] | number | number[];
  color?: string;
  role?: string;
  focusable?: string;
  sx?: any;
};

export default function Icon({
  name,
  size,
  color = 'currentColor',
  role = 'presentation',
  focusable = 'false',
  sx = {},
  ...rest
}: IconProps) {
  if (!size) size = 3;
  const themeCtx = useThemeUI();
  const theme = themeCtx as ThemeUIContextValue & { icons: { [name: string]: any } };
  const icons = { ...theme.icons };

  if (!icons[name]) {
    console.error(`No icon found with name ${name}`);
    return null;
  }

  return (
    <Box
      as="svg"
      sx={{ ...sx, size: size }}
      // @ts-ignore
      viewBox={icons[name].viewBox || '0 0 24 24'}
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
