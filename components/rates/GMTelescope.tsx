/** @jsxImportSource theme-ui */
import { useState } from "react";
import { IconButton, Text } from "theme-ui";
import useSound from "use-sound";

import Icon from "@/components/Icon";
import Sparkles from "@/components/Sparkles";
import { fadeIn } from "@/lib/animation/keyframes";

export default function GMTelescope(): JSX.Element {
  const [gm, setGm] = useState(false);
  const [playSparkles] = useSound("/audio/sparkles.mp3", { volume: 1 });

  // TODO: experiment with different colors & sounds

  return gm ? (
    <Sparkles>
      <Text sx={{ fontWeight: 300, animation: `${fadeIn} 1s ease-in-out` }}>GM</Text>
    </Sparkles>
  ) : (
    <IconButton
      aria-label="Telescope"
      sx={{ animation: `${fadeIn} 1s ease-in-out` }}
      onClick={() => {
        setGm(true);
        playSparkles();
        setTimeout(() => setGm(false), 5000);
      }}
    >
      <Icon name="telescope" />
    </IconButton>
  );
}
