/** @jsxImportSource theme-ui */
import { PropsWithChildren } from "react";
import { Text, Flex, ThemeUIStyleObject } from "theme-ui";

import Icon from "@/components/Icon";
import Popover from "@/components/Popover";

interface TxSettingsProps {
  noTitle?: boolean;
  sx?: ThemeUIStyleObject;
}

export function TxSettings({ noTitle, children, ...props }: PropsWithChildren<TxSettingsProps>): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }} {...props}>
      {!noTitle && <Text sx={{ fontSize: 1, fontWeight: "bold" }}>Transaction Settings</Text>}
      <Popover modal={true} content={children} sx={{ width: "33rem", mt: 2 }}>
        <Flex
          sx={{
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Flex
            sx={{
              transition: "transform 0.3s",
              '[data-state="open"] &': { transform: "rotate(90deg)" },
            }}
          >
            <Icon
              name="gear"
              sx={{
                verticalAlign: "middle",
                width: "1.9rem",
                height: "1.9rem",
              }}
            />
          </Flex>
        </Flex>
      </Popover>
    </Flex>
  );
}
