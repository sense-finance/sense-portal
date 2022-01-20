/** @jsxImportSource theme-ui */
import { useState } from "react";
import { IconButton, Text } from "theme-ui";
import useSound from "use-sound";

import Icon from "@/components/Icon";
import Sparkles from "@/components/Sparkles";
import { fadeIn } from "@/lib/animation/keyframes";

export default function GMTelescope(): JSX.Element {
  const [gm, setGm] = useState(false);
  const [playSparkles] = useSound("/audio/sparkles.mp3", { volume: 0.5 });

  const hours = new Date().getHours();
  const isDayTime = hours > 6 && hours < 20;

  return gm ? (
    <Sparkles>
      <Text sx={{ fontWeight: "bold", animation: `${fadeIn} 1s ease-in-out` }}>
        {isDayTime ? "GM" : "GN"}
      </Text>
    </Sparkles>
  ) : (
    <IconButton
      aria-label="Telescope"
      sx={{ animation: `${fadeIn} 1s ease-in-out` }}
      onClick={() => {
        setGm(true);
        playSparkles();
        setTimeout(() => setGm(false), 6000);
      }}
    >
      <Icon name="telescope" />
    </IconButton>
  );
}
