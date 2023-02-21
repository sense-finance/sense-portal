/** @jsxImportSource theme-ui */
import { Flex } from "theme-ui";
import Icon from "@/components/Icon";

import * as Checkbox from "@/components/Checkbox";
import { Alert } from "@/components/Alert";

interface PromptCheckboxProps {
  title: string;
  body: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function PromptCheckbox({
  checked,
  onCheckedChange,
  title,
  body,
  label,
}: PromptCheckboxProps): JSX.Element {
  return (
    <Alert title={title} variant="warning" sx={{ mt: 2 }}>
      {body}
      <Flex sx={{ mt: 1, alignItems: "center" }}>
        <Checkbox.Root
          id={label}
          onCheckedChange={onCheckedChange}
          checked={checked}
          sx={{
            width: "2.0rem",
            height: "2.0rem",
            border: "solid 0.1rem transparent",
            "&:hover": {
              border: (theme) => `solid 0.1rem ${theme?.colors?.warning}`,
              boxShadow: "none",
            },
          }}
        >
          <Checkbox.Indicator asChild>
            <Icon name="check" sx={{ color: "warning" }} />
          </Checkbox.Indicator>
        </Checkbox.Root>
        <label htmlFor={label} sx={{ pl: 2, lineHeight: 2 }}>
          {label}
        </label>
      </Flex>
    </Alert>
  );
}
