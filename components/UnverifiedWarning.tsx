/** @jsxImportSource theme-ui */
import { Box } from "theme-ui";
import { PromptCheckbox } from "./PromptCheckbox";

interface UnverifiedWarningProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function UnverifiedWarning({ checked, onCheckedChange }: UnverifiedWarningProps): JSX.Element {
  return (
    <Box mt={2}>
      <PromptCheckbox
        checked={checked}
        onCheckedChange={onCheckedChange}
        title="Trade at your own risk!"
        body="This is an unverified adapter. Anyone can create an adapter, including fake versions of existing
            adapters that claim to represent projects."
        label="I understand the risks."
      />
    </Box>
  );
}
