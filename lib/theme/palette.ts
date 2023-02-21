export enum ColorModes {
  DARK = "dark",
  LIGHT = "light",
}

export const palette = {
  gray0: "#FCFCFD",
  gray1: "#EAEBED",
  gray2: "#D6D8DA",
  gray3: "#ADB0B5",
  gray4: "#838991",
  gray5: "#5A616C",
  gray6: "#313A47",
  gray7: "#272E39",

  coolGray1: "#E5E8E9",
  coolGray2: "#CCD0D2",
  coolGray3: "#99A1A6",
  coolGray4: "#667379",
  coolGray5: "#33444D",
  coolGray6: "#001520",
  coolGray7: "#00111A",

  blue1: "#ECF6FF",
  blue2: "#DAEDFF",
  blue3: "#B5DBFF",
  blue4: "#8FCAFF",
  blue5: "#45A6FF",
  blue6: "#3785CC",
  blue7: "#002E58",
  blue8: "#002218",

  green1: "#E7FBF5",
  green2: "#D0F8EC",
  green3: "#A1F0D8",
  green4: "#71E9C5",
  green5: "#13DA9E",
  green6: "#11C48E",
  green7: "#096D4F",

  orange1: "#FFF0E5",
  orange2: "#FFE1CC",
  orange3: "#FFC499",
  orange4: "#FFA666",
  orange5: "#FF6B00",
  orange6: "#CC5600",

  yellow1: "#FFFBE5",
  yellow2: "#FFF7CC",
  yellow3: "#FFEF99",
  yellow4: "#FFE766",
  yellow5: "#FFD600",
  yellow6: "#CCAB00",

  red1: "#FFEAEA",
  red2: "#FED5D5",
  red3: "#FDACAC",
  red4: "#FC8282",
  red5: "#FB2F2F",
  red6: "#C92626",

  purple1: "#F1ECFE",
  purple2: "#E3D9FE",
  purple3: "#C6B3FD",
  purple4: "#AA8EFB",
  purple5: "#7142F9",
  purple6: "#5A35C7",

  navy1: "#E9EFFF",
  navy2: "#D4E0FF",
  navy3: "#A8C0FF",
  navy4: "#7DA1FF",
  navy5: "#2662FF",
  navy6: "#1E4ECC",
};

export const light = {
  ...palette,

  mutedPrimary: palette.navy5,
  primary: palette.blue5,
  highlightPrimary: palette.blue1,

  accent: palette.purple5,
  muted: palette.gray0,

  background: "white",
  backgroundHighlight: palette.green1,

  success: palette.green6,
  disabled: palette.gray1,

  mutedWarning: palette.orange6,
  warning: palette.orange5,
  highlightWarning: palette.orange1,

  mutedError: palette.red5,
  error: palette.red6,
  highlightError: palette.red1,

  text: palette.coolGray6,
  border: palette.gray1,

  mutedNeutral: palette.gray5,
  neutral: palette.gray4,
  highlightNeutral: palette.gray4,

  gradientBackground:
    "linear-gradient(171.99deg, rgba(137, 196, 253, 0.084) 28.41%, rgba(255, 255, 255, 0.084) 55.2%, rgba(246, 233, 243, 0.42) 86.2%), #FFFFFF",
  bannerBackground:
    "linear-gradient(171.99deg, rgba(137, 196, 253, 0.2) 28.41%, rgba(255, 255, 255, 0.2) 55.2%, #F6E9F3 86.2%), #FFFFFF",
  poolBannerBackground:
    "linear-gradient(123.04deg, rgba(137, 196, 253, 0.2) 55.48%, rgba(255, 255, 255, 0.2) 69.17%, #F6E9F3 85%), #FFFFFF;",
  switchBackground: palette.gray2,
  dialogBackground: "rgba(0, 0, 0, 0.2)",
};

export const dark = {
  ...palette,

  mutedPrimary: palette.navy5,
  primary: palette.blue5,
  highlightPrimary: palette.blue7,

  accent: palette.purple5,
  muted: palette.coolGray6,

  background: palette.coolGray7,
  backgroundHighlight: palette.blue8,
  disabled: palette.gray6,

  success: palette.green6,

  mutedWarning: palette.orange6,
  warning: palette.orange5,
  highlightWarning: palette.orange3,

  mutedError: palette.red5,
  error: palette.red6,
  highlightError: palette.red3,

  text: palette.coolGray1,
  border: palette.gray6,

  mutedNeutral: palette.gray5,
  neutral: palette.gray3,
  highlightNeutral: palette.coolGray2,

  gradientBackground:
    "linear-gradient(179.75deg, rgba(54, 137, 220, 0.16) -1.3%, rgba(0, 0, 0, 0.04) 49.42%, rgba(106, 26, 96, 0.2) 86.14%), #00111A",
  bannerBackground:
    "linear-gradient(171.99deg, #89C4FD 28.41%, rgba(0, 17, 26, 0.2) 55.2%, #811568 86.2%), #00111A",
  poolBannerBackground:
    "linear-gradient(123.04deg, #89C4FD 28.41%, rgba(0, 17, 26, 0.2) 55.2%, #811568 86.2%), #00111A;",
  switchBackground: palette.blue7,
  dialogBackground: "rgba(255, 255, 255, 0.2)",
};
