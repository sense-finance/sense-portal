/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject } from "theme-ui";

import Icon from "@/components/Icon";
import Popover from "@/components/Popover";

interface SettingsMenuProps {
  content: React.ReactNode;
  sx?: ThemeUIStyleObject;
}

export function SettingsMenu({ ...props }: SettingsMenuProps): JSX.Element {
  return (
    <Popover modal sx={{ width: "33rem", mt: 2 }} {...props}>
      <Flex
        sx={{
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Flex
          sx={{
            transition: "transform 0.3s",
            '[data-state="open"] > &': { transform: "rotate(90deg)" },
          }}
        >
          <Icon
            name="gear"
            data-testid="settings-menu-icon"
            sx={{
              "&:hover": {
                color: "mutedNeutral",
              },
              verticalAlign: "middle",
              width: "1.9rem",
              height: "1.9rem",
            }}
          />
        </Flex>
      </Flex>
    </Popover>
  );
}
