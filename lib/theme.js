import { system } from "@theme-ui/presets";

import {
  slideDownAndFade,
  slideLeftAndFade,
  slideRightAndFade,
  slideUpAndFade,
} from "@/lib/animation/keyframes";
import { ColorModes, light, dark } from "@/lib/theme/palette";

const sizes = [0, "0.4rem", "0.8rem", "1.6rem", "3.2rem", "6.4rem", "12.8rem", "25.6rem", "51.2rem"];

// https://primer.style/css/support/color-system to see color palette
const theme = {
  ...system,
  config: {
    initialColorModeName: ColorModes.LIGHT,
  },

  colors: {
    ...light,
    modes: {
      [ColorModes.DARK]: dark,
    },
  },

  breakpoints: ["544px", "768px", "1012px", "1280px"],

  fonts: {
    body: '"Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"',
    heading:
      '"TT Hoves", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"',
    mono: "'Roboto Mono', monospace",
  },

  shadows: {
    keyboardKey: "0 0 0 0.1rem #dedede, 0.1rem 0.1rem 0 0.1rem #e8e8e8",
    lightPrimary:
      "0 1.5rem 2rem -0.5rem rgba(190, 189, 189, 0.25), 0 0.25rem 2rem 0 rgba(190, 189, 189, 0.25)",
    primary: "0.0rem 0.4rem 2.0rem 0.6rem rgba(190, 189, 189, 0.25)",
    notification: "0rem 0.4rem 0.8rem rgba(0, 0, 0, 0.1)",
    tableRow: "0 0.4rem 2.4rem 0 rgba(218, 218, 218, 0.3)",
  },

  radii: {
    xs: "0.2rem",
    small: "0.4rem",
    medium: "0.8rem",
    roundish: "1.2rem",
    round: "2.4rem",
    roundedFull: "999rem",
  },

  fontWeights: {
    light: 300,
    body: 400,
    semiBold: 500,
    bold: 600,
    heavy: 700,
    heading: 800,
  },

  fontSizes: ["1.2rem", "1.4rem", "1.6rem", "2.0rem", "2.4rem", "3.2rem", "4.0rem", "4.8rem", "6.4rem"],
  space: [
    "0rem",
    "0.4rem",
    "0.8rem",
    "1.6rem",
    "2.4rem",
    "3.2rem",
    "4.0rem",
    "4.8rem",
    "6.4rem",
    "12.8rem",
    "25.6rem",
  ],
  sizes: {
    ...sizes,
    coinSmall: "2.2rem",
    buttonMed: "11.2rem",
    ctaCard: "41.6rem",
    sidebar: "51.2rem",
    cart: "51.2rem",
    title: "63.0rem",
    page: "120.0rem",
    dashboard: "138.0rem",
  },
  lineHeights: {
    condensedUltra: 1,
    condensed: 1.25,
    default: 1.5,
  },

  layout: {
    modal: {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      backgroundColor: "background",
      zIndex: 1000,
      p: 4,
    },
  },

  dialog: {
    mobile: {
      width: "100vw",
      position: "absolute",
      bottom: 0,
      mb: 0,
      borderTopLeftRadius: "roundish",
      borderTopRightRadius: "roundish",
      border: "0.1rem solid #D4D9E1",
      px: 3,
      py: 4,
    },
    desktop: {
      borderRadius: "0.8rem",
      boxShadow: "lightPrimary",
      backgroundColor: "background",
      maxWidth: "46rem",
      width: "100%",
    },
  },

  text: {
    default: {
      lineHeight: "default",
      color: "text",
    },
    heading: {
      variant: "text.default",
      fontFamily: "heading",
      fontWeight: "heading",
      fontSize: [5, 6],
    },
    faded: {
      variant: "text.default",
      // color: alpha("text", 0.75),
      fontWeight: "semiBold",
    },
    caps: {
      textTransform: "uppercase",
      color: "text",
      fontWeight: "heading",
      letterSpacing: "0.075rem",
      fontSize: 0,
    },
  },

  cards: {
    flat: {
      border: "0.1rem solid",
      borderColor: "border",
      borderRadius: "medium",
      bg: "background",
      p: 3,
    },
    primary: {
      variant: "cards.flat",
      p: [3, 4],
      boxShadow: "lightPrimary",
    },
    page: {
      variant: "cards.primary",
      flex: 1,
      maxWidth: "128.0rem",
      px: [2, 4, 6, 7, 7],
      py: [3, 8, 8, 8, 8],
      mx: [0, 0, 0, 7, 7],
      zIndex: 1,
    },
  },

  buttons: {
    shared: {
      cursor: "pointer",
      appearance: "none",
      lineHeight: "default",
      fontWeight: "body",
      fontFamily: "body",
      transition: "border 0.15s ease, background 0.15s ease, color 0.15s ease",
      whiteSpace: "nowrap",
      borderRadius: "0",
      "&:hover": {
        textDecoration: "none",
      },
      "&:disabled": {
        cursor: "default",
      },
    },
    primary: {
      variant: "buttons.shared",
      borderRadius: "small",
      color: "background",
      bg: "primary",
      display: "inline-block",
      verticalAlign: "middle",
      p: "0.8rem 1.6rem",
      "&:hover": {
        backgroundColor: "mutedPrimary",
        // bg: darken("primary", 0.04),
      },
      "&:active": {
        // bg: darken("primary", 0.08),
        transition: "none",
      },
      "&:disabled": {
        backgroundColor: "transparent",
        color: "neutral",
        cursor: "default",
        border: (theme) => `0.1rem solid ${theme?.colors?.border}`,
      },
    },
    primaryLarge: {
      variant: "buttons.primary",
      borderRadius: "small",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      p: 3,
      fontSize: 2,
      lineHeight: "2rem",
    },
    primaryOutline: {
      variant: "buttons.shared",
      borderRadius: "small",
      display: "flex",
      color: "primary",
      backgroundColor: "background",
      border: "thin solid",
      borderColor: "primary",
      py: 2,
      px: 3,
      "&:hover": {
        backgroundColor: "highlightPrimary",
      },
      "&:disabled": {
        borderColor: "disabled",
        backgroundColor: "transparent",
        color: "highlightNeutral",
        cursor: "default",
      },
    },
    secondary: {
      variant: "buttons.shared",
      borderRadius: "small",
      color: "text",
      backgroundColor: "background",
      border: "thin solid",
      borderColor: "border",
      "&:hover": {
        borderColor: "border",
        backgroundColor: "muted",
      },
      "&:disabled": {
        backgroundColor: "disabled",
        color: "neutral",
        cursor: "default",
      },
    },
    secondaryOutline: {
      variant: "buttons.shared",
      borderRadius: "small",
      color: "text",
      backgroundColor: "transparent",
      border: "thin solid",
      borderColor: "border",
      "&:hover": {
        borderColor: "border",
        backgroundColor: "muted",
      },
      "&:disabled": {
        opacity: 0.5,
      },
    },
    errorOutline: {
      variant: "buttons.shared",
      p: 3,
      fontSize: 2,
      lineHeight: "2rem",
      justifyContent: "center",
      width: "100%",
      borderRadius: "small",
      backgroundColor: "background",
      border: "thin solid",
      borderColor: "error",
      color: "error",
    },
    link: {
      cursor: "pointer",
      bg: "transparent",
      color: "primary",
      p: 0,
      "&:hover": {
        color: "mutedPrimary",
      },
    },
    nostyle: {
      variant: "buttons.shared",
    },
    icon: {
      cursor: "pointer",
    },
  },
  forms: {
    label: {
      fontSize: 3,
      fontWeight: "semiBold",
      py: 2,
    },
    input: {
      outline: "none",
      borderRadius: "small",
      border: "0.1rem solid",
      borderColor: "border",
      fontFamily: "body",
      color: "text",
      backgroundColor: "background",
      p: 2,
      transition: "borderColor 0.2s ease-in-out",
      "&::placeholder": {
        color: "neutral",
      },
      "&:read-only": {
        color: "neutral",
      },
      "&:focus": {
        borderColor: "neutral",
      },
      transition: "borderColor 0.2s ease-in-out",
      "&[data-warning=true]": {
        borderColor: "warning",
      },
      "&[data-error=true]": {
        borderColor: "error",
      },
      "&:disabled": {
        opacity: 0.5,
      },
    },
    inputError: {
      variant: "forms.input",
      borderColor: "red5",
      color: "onSurface",
      "&:focus": {
        borderColor: "red5",
        color: "text",
      },
    },
    large: {
      variant: "forms.input",
      fontSize: 3,
      borderColor: "border",
      borderRadius: "medium",
      px: 3,
      py: 3,
    },
    textarea: { variant: "forms.input", fontFamily: "body" },
    textareaError: { variant: "forms.inputError", fontFamily: "body" },
    select: {
      default: {
        variant: "forms.input",
        all: "unset",
      },
      filter: {
        variant: "forms.select.default",
        display: "inline-flex",
        gap: 2,
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 1,
        color: "mutedPrimary",
        outline: "none",
        cursor: "pointer",
        "&:hover": { backgroundColor: "muted" },
        "&[data-disabled]": { cursor: "default" },
      },
      item: {
        all: "unset",
        position: "relative",
        p: 2,
        pl: 5,
        display: "flex",
        alignItems: "center",
        color: "highlightNeutral",
        fontWeight: "body",
        outline: "none",
        userSelect: "none",
        "&:focus": {
          backgroundColor: "highlightPrimary",
        },
        "&[data-disabled]": {
          color: "mutedNeutral",
          pointerEvents: "none",
        },
        '&[data-state="active"]': {
          color: "primary",
        },
      },
    },
    combobox: {
      options: {
        position: "absolute",
        zIndex: 3,
        width: "100%",
        marginBlockStart: 0,
        paddingInlineStart: 0,
        borderRadius: "medium",
        border: "0.1rem solid",
        borderColor: "border",
        overflow: "hidden",
        mt: 2,
        boxShadow: "lightPrimary",
      },
      option: {
        p: 2,
        pl: 3,
        color: "highlightNeutral",
        cursor: "pointer",
        backgroundColor: "background",
        '&[data-headlessui-state*="selected"]': {
          color: "primary",
          backgroundColor: "highlightPrimary",
        },
        '&[data-headlessui-state*="active"]': {
          backgroundColor: "highlightPrimary",
        },
      },
    },
    switch: {
      backgroundColor: "switchBackground",
      "& > div": {
        backgroundColor: "muted",
      },
      "input ~ &": {
        marginRight: 0,
      },
    },
    small: {
      variant: "forms.switch",
      "input ~ &": {
        height: "16px",
        width: "28px",
      },
      "input ~ & > div": {
        height: "12px",
        width: "12px",
      },
    },
  },

  links: {
    primary: {
      color: "inherit",
      textDecoration: "underline",
      cursor: "pointer",
    },
    nav: {
      px: 3,
      py: 2,
      fontWeight: "bold",
      fontSize: 2,
      display: "flex",
      alignItems: "end",
      justifyContent: "center",
      textTransform: "uppercase",
      border: "none",
      borderBottom: "normal",
      borderBottomColor: "transparent",
      textDecoration: "none",
      color: "text",
      cursor: "pointer",
      transition: "color 0.2s ease, background 0.2s ease",
      "&:hover": {
        color: "primary",
        borderBottomColor: "primary",
        bg: "muted",
      },
    },
    footer: {
      fontSize: 4,
      fontWeight: "semiBold",
      color: "text",
      cursor: "pointer",
    },
    nostyle: {
      textDecoration: "none",
      color: "inherit",
    },
  },
  styles: {
    ...system.styles,
    h1: {
      variant: "text.default",
      fontFamily: "heading",
      fontWeight: "heading",
      fontSize: [7, 8],
      my: 1,
    },
    h3: {
      variant: "text.default",
      fontFamily: "heading",
      fontWeight: "light",
      fontSize: 3,
      my: 1,
    },
    h5: {
      variant: "text.default",
      fontFamily: "body",
      fontWeight: "light",
      my: 1,
    },
    ul: {
      m: 0,
      p: 0,
      outline: 0,
    },
  },

  tab: {
    group: {
      borderBottom: "0.1rem solid",
      borderColor: "border",
      display: "flex",
      backgroundColor: "transparent",
    },
    item: {
      cursor: "pointer",
      backgroundColor: "transparent",
      fontFamily: "body",
      fontSize: 2,
      px: 2,
      py: 0,
      transition: "color 0.2s ease",
      "&:first-of-type": {
        pl: 0,
      },
    },
  },

  radio: {
    shared: {
      fontWeight: "semiBold",
      border: "none",
      borderRadius: 0,
      transition: "color 0.2s, background 0.2s",
      backgroundColor: "transparent",
      color: "neutral",
      "&:disabled": {
        opacity: 0.4,
      },
      "&:hover:not(:disabled)": {
        cursor: "pointer",
      },
      "&:first-of-type": {
        borderTopLeftRadius: "small",
        borderBottomLeftRadius: "small",
      },
      "&:last-of-type": {
        borderTopRightRadius: "small",
        borderBottomRightRadius: "small",
      },
    },
    small: {
      variant: "radio.shared",
      py: 2,
      px: 3,
      fontSize: 0,
      "&:hover:not(:disabled)": {
        variant: "radio.shared",
        color: "primary",
      },
      "&[data-state=checked]": {
        color: "text",
        backgroundColor: "highlightPrimary",
        "&:hover": {
          backgroundColor: "highlightPrimary",
        },
      },
    },
    large: {
      variant: "radio.shared",
      py: 2,
      px: 4,
      fontSize: 2,
      "&:hover:not(:disabled)": {
        variant: "radio.shared",
        color: "primary",
        backgroundColor: "highlightPrimary",
      },
      "&[data-state=checked]": { backgroundColor: "highlightPrimary" },
    },
  },

  popover: {
    primary: {
      position: "relative",
      boxShadow: "0px 0.4rem 0.4rem rgba(0, 0, 0, 0.1)",
      backgroundColor: "background",
      color: "primary",
      fontSize: 2,
      zIndex: 1,
      borderRadius: "small",
      mt: 1,
      overflow: "hidden",
    },
    item: {
      primary: {
        px: 3,
        py: 2,
        fontSize: 2,
        color: "text",
        cursor: "pointer",
        transition: "background 0.2s ease",
        "&:hover": {
          border: "transparent",
          outline: "none",
          backgroundColor: "highlightPrimary",
        },
        "&:focus": {
          outline: "none",
        },
      },
    },
  },

  alert: {
    shared: {
      color: "text",
      fontSize: 0,
      p: 3,
      borderRadius: "small",
    },
    error: {
      variant: "alert.shared",
      backgroundColor: "highlightError",
      color: "mutedError",
    },
    warning: {
      variant: "alert.shared",
      backgroundColor: "highlightWarning",
      color: "warning",
    },
    info: {
      variant: "alert.shared",
      backgroundColor: "highlightPrimary",
      color: "mutedPrimary",
    },
  },

  tooltips: {
    default: {
      p: 3,
      lineHeight: "default",
      maxWidth: "title",
      borderRadius: "medium",
      overflowWrap: "break-word",
      fontSize: 1,
      color: "text",
      backgroundColor: "background",
      boxShadow: "primary",
      "@media (prefers-reduced-motion: no-preference)": {
        animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        willChange: "transform, opacity",
        '&[data-state="delayed-open"]': {
          '&[data-side="top"]': { animation: `${slideDownAndFade} 200ms` },
          '&[data-side="right"]': { animation: `${slideLeftAndFade} 200ms` },
          '&[data-side="bottom"]': { animation: `${slideUpAndFade} 200ms` },
          '&[data-side="left"]': { animation: `${slideRightAndFade} 200ms` },
        },
      },
    },
    small: {
      variant: "tooltips.default",
      fontFamily: "heading",
      p: 1,
      lineHeight: "condensedUltra",
      borderRadius: "small",
    },
  },

  definitionList: {
    default: {
      fontSize: 1,
      "& dt": {
        fontWeight: "bold",
      },
      "& dd": {
        marginInlineStart: 0,
        mt: 2,
      },
      "& a": {
        variant: "links.primary",
      },
    },
  },

  icons: {
    // Branding --------------------------------------------------------------------------------
    logoWithText: {
      path: (
        <g>
          <path
            d="M73.0244 16.9531C70.9294 16.9531 69.2696 17.4973 67.9908 18.5584C66.7392 19.6196 66.1134 21.0072 66.1134 22.7214C66.1134 25.5783 67.8548 27.2925 71.3375 27.9727L74.3849 28.5713C76.2079 28.925 77.1058 29.6324 77.1058 30.8568C77.1058 32.4077 75.7453 33.36 73.487 33.36C70.7389 33.36 68.9159 31.9996 68.5894 29.8229H65.3516C65.5148 31.8091 66.3039 33.3872 67.7187 34.53C69.1608 35.7 71.011 36.2441 73.2965 36.2441C75.446 36.2441 77.1602 35.7272 78.4662 34.666C79.7994 33.6049 80.4524 32.19 80.4524 30.4759C80.4524 27.619 78.6022 26.1225 74.9018 25.3878L72.5619 24.9253C70.5212 24.5172 69.5689 23.8369 69.5689 22.4493C69.5689 20.7896 70.9838 19.7556 73.2421 19.7556C75.6093 19.7556 76.9697 20.7896 77.2962 22.8302H80.5341C80.0715 18.368 76.3167 16.9531 73.0244 16.9531Z"
            fill="currentColor"
          />
          <path
            d="M90.0323 20.6605C90.0323 20.5064 90.1572 20.3814 90.3113 20.3814H100.208V17.3613H87.4648C87.0795 17.3613 86.7672 17.6736 86.7672 18.0589V35.1656C86.7672 35.5509 87.0795 35.8632 87.4648 35.8632H100.208V32.8431H90.3113C90.1572 32.8431 90.0323 32.7181 90.0323 32.564V28.2448H98.4434V25.2246H90.0323V20.6605Z"
            fill="currentColor"
          />
          <path
            d="M122.633 17.3613H119.396V30.1222L109.259 17.9634C108.941 17.5819 108.47 17.3613 107.973 17.3613H106.281V35.8632H109.546V23.4016L119.574 35.2696C119.892 35.646 120.36 35.8632 120.853 35.8632H122.633V17.3613Z"
            fill="currentColor"
          />
          <path
            d="M136.535 16.9531C134.44 16.9531 132.78 17.4973 131.501 18.5584C130.249 19.6196 129.624 21.0072 129.624 22.7214C129.624 25.5783 131.365 27.2925 134.848 27.9727L137.895 28.5713C139.718 28.925 140.616 29.6324 140.616 30.8568C140.616 32.4077 139.256 33.36 136.997 33.36C134.249 33.36 132.426 31.9996 132.1 29.8229H128.862C129.025 31.8091 129.814 33.3872 131.229 34.53C132.671 35.7 134.521 36.2441 136.807 36.2441C138.956 36.2441 140.67 35.7272 141.976 34.666C143.31 33.6049 143.963 32.19 143.963 30.4759C143.963 27.619 142.112 26.1225 138.412 25.3878L136.072 24.9253C134.031 24.5172 133.079 23.8369 133.079 22.4493C133.079 20.7896 134.494 19.7556 136.752 19.7556C139.119 19.7556 140.48 20.7896 140.806 22.8302H144.044C143.582 18.368 139.827 16.9531 136.535 16.9531Z"
            fill="currentColor"
          />
          <path
            d="M153.542 20.6605C153.542 20.5064 153.667 20.3814 153.821 20.3814H163.719V17.3613H150.975C150.59 17.3613 150.277 17.6736 150.277 18.0589V35.1656C150.277 35.5509 150.59 35.8632 150.975 35.8632H163.719V32.8431H153.821C153.667 32.8431 153.542 32.7181 153.542 32.564V28.2448H161.954V25.2246H153.542V20.6605Z"
            fill="currentColor"
          />
          <path
            d="M0.669922 19.1577L14.7941 27.3159C17.871 29.0923 19.7592 32.3825 19.7408 35.9355L19.7008 43.6427C22.2043 45.0946 24.9614 46.0503 27.8096 46.4662L27.8638 35.9776C27.8974 29.5075 24.4589 23.5161 18.8556 20.2811L3.09906 11.1833C1.94665 13.6788 1.11889 16.355 0.669922 19.1577Z"
            fill="#45A6FF"
          />
          <path
            d="M41.9532 52.805C39.3926 53.7788 36.6682 54.4204 33.8326 54.677L33.8332 36.4899C33.8332 30.0198 37.3027 24.0463 42.9227 20.8403L52.0332 15.643C53.0971 18.3175 53.648 21.1831 53.6424 24.0772L46.9478 27.8961C43.8616 29.6567 41.9563 32.937 41.9563 36.4899L41.9532 52.805Z"
            fill="#45A6FF"
          />
          <path
            d="M56.1736 6.36636L40.4694 15.4325C34.8661 18.6676 27.9582 18.6497 22.3717 15.3856L13.3154 10.0943C15.0997 7.83569 17.3059 5.9258 19.815 4.48363L26.4696 8.3719C29.5374 10.1644 33.3309 10.1742 36.4078 8.39773L50.4992 0.265625C52.6544 2.03161 54.5654 4.08465 56.1736 6.36636Z"
            fill="#45A6FF"
          />
          <path
            d="M19.742 35.9348C19.7599 32.4643 17.9588 29.2446 15.0078 27.4414L18.8111 29.6374C24.3226 32.8194 27.7395 38.6681 27.8182 45.0161L27.8107 46.4654C24.9625 46.0495 22.2054 45.0938 19.7019 43.6419L19.742 35.9348Z"
            fill="url(#paint0_linear)"
          />
          <path
            d="M36.1912 8.51944C33.154 10.1735 29.4652 10.1234 26.4686 8.37264L19.8141 4.48438C17.3049 5.92655 15.0987 7.83644 13.3145 10.0951L14.5659 10.8262C20.1027 13.9321 26.8763 13.8972 32.3877 10.7152L36.1912 8.51944Z"
            fill="url(#paint1_linear)"
          />
          <path
            d="M41.959 36.2441C42.0451 32.7869 43.9329 29.6173 46.9474 27.8976L53.642 24.0787C53.6476 21.1846 53.0967 18.319 52.0328 15.6445L50.7739 16.3627C45.3157 19.6048 41.9591 25.4883 41.9591 31.8524L41.959 36.2441Z"
            fill="url(#paint2_linear)"
          />
          <defs>
            <linearGradient
              id="paint0_linear"
              x1="23.081"
              y1="30.8527"
              x2="23.081"
              y2="45.1973"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#0066FF" />
              <stop offset="1" stopColor="#0066FF" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient
              id="paint1_linear"
              x1="27.0612"
              y1="12.7162"
              x2="16.4756"
              y2="6.86404"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#0066FF" />
              <stop offset="1" stopColor="#0066FF" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient
              id="paint2_linear"
              x1="41.959"
              y1="26.4925"
              x2="53.6438"
              y2="19.3971"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#0066FF" />
              <stop offset="1" stopColor="#0066FF" stopOpacity="0.3" />
            </linearGradient>
          </defs>
        </g>
      ),
      viewBox: "0 0 164 55",
    },

    // Wallets --------------------------------------------------------------------------------
    metaMask: {
      path: (
        <g clipPath="url(#clip0)">
          <path d="M20.6123 2.44336L13.1533 8.03883L14.524 4.73095L20.6123 2.44336Z" fill="#E2761B" />
          <path d="M3.38867 2.44336L10.7839 8.09252L9.47699 4.73095L3.38867 2.44336Z" fill="#E4761B" />
          <path
            d="M17.9244 15.4277L15.9375 18.4993L20.1876 19.6807L21.4096 15.4922L17.9244 15.4277Z"
            fill="#E4761B"
          />
          <path
            d="M2.5918 15.4922L3.81371 19.6807L8.06385 18.4993L6.07691 15.4277L2.5918 15.4922Z"
            fill="#E4761B"
          />
          <path
            d="M7.82004 10.2299L6.64062 12.0342L10.8589 12.2275L10.7101 7.6416L7.82004 10.2299Z"
            fill="#E4761B"
          />
          <path
            d="M16.1709 10.2299L13.2489 7.58789L13.1533 12.2275L17.361 12.0342L16.1709 10.2299Z"
            fill="#E4761B"
          />
          <path d="M8.06445 18.4994L10.5933 17.2535L8.40446 15.5244L8.06445 18.4994Z" fill="#E4761B" />
          <path d="M13.3984 17.2535L15.9379 18.4994L15.5873 15.5244L13.3984 17.2535Z" fill="#E4761B" />
          <path
            d="M15.9379 18.4997L13.3984 17.2539L13.6003 18.9293L13.5791 19.6382L15.9379 18.4997Z"
            fill="#D7C1B3"
          />
          <path
            d="M8.06445 18.4997L10.4233 19.6382L10.4127 18.9293L10.5933 17.2539L8.06445 18.4997Z"
            fill="#D7C1B3"
          />
          <path d="M10.465 14.4187L8.35059 13.785L9.83813 13.0977L10.465 14.4187Z" fill="#233447" />
          <path d="M13.5254 14.4187L14.1523 13.0977L15.6505 13.785L13.5254 14.4187Z" fill="#233447" />
          <path d="M8.06409 18.4993L8.42535 15.4277L6.07715 15.4922L8.06409 18.4993Z" fill="#CD6116" />
          <path d="M15.5762 15.4277L15.9374 18.4993L17.9244 15.4922L15.5762 15.4277Z" fill="#CD6116" />
          <path
            d="M17.361 12.0342L13.1533 12.2275L13.5358 14.4184L14.1627 13.0974L15.6609 13.7848L17.361 12.0342Z"
            fill="#CD6116"
          />
          <path
            d="M8.35131 13.7848L9.84948 13.0974L10.4657 14.4184L10.8589 12.2275L6.64062 12.0342L8.35131 13.7848Z"
            fill="#CD6116"
          />
          <path
            d="M6.64062 12.0342L8.40443 15.5246L8.35131 13.7848L6.64062 12.0342Z"
            fill="#E4751F"
            stroke="#E4751F"
            strokeWidth="0.07"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.6613 13.7848L15.5869 15.5246L17.3613 12.0342L15.6613 13.7848Z"
            fill="#E4751F"
            stroke="#E4751F"
            strokeWidth="0.07"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.859 12.2275L10.4658 14.4185L10.9546 17.0068L11.0715 13.6022L10.859 12.2275Z"
            fill="#E4751F"
          />
          <path
            d="M13.154 12.2275L12.9521 13.5915L13.0372 17.0068L13.5365 14.4185L13.154 12.2275Z"
            fill="#E4751F"
          />
          <path
            d="M13.5365 14.4178L13.0371 17.0061L13.3984 17.2532L15.5872 15.524L15.6616 13.7842L13.5365 14.4178Z"
            fill="#F6851B"
          />
          <path
            d="M8.35059 13.7842L8.40371 15.524L10.5925 17.2532L10.9538 17.0061L10.465 14.4178L8.35059 13.7842Z"
            fill="#F6851B"
          />
          <path
            d="M13.579 19.6374L13.6003 18.9286L13.409 18.7568H10.5827L10.4127 18.9286L10.4233 19.6374L8.06445 18.499L8.89323 19.1864L10.5614 20.357H13.4303L15.1091 19.1864L15.9378 18.499L13.579 19.6374Z"
            fill="#C0AD9E"
          />
          <path
            d="M13.3978 17.2539L13.0366 17.0068H10.954L10.5927 17.2539L10.4121 18.9293L10.5821 18.7574H13.4085L13.5997 18.9293L13.3978 17.2539Z"
            fill="#161616"
          />
          <path
            d="M20.9212 8.40398L21.5693 5.3109L20.613 2.44336L13.3984 7.85625L16.1717 10.2298L20.0924 11.3897L20.9637 10.3586L20.5918 10.0901L21.1868 9.53166L20.7299 9.16651L21.3249 8.7047L20.9212 8.40398Z"
            fill="#763D16"
          />
          <path
            d="M2.44336 5.3109L3.08088 8.40398L2.66649 8.7047L3.27214 9.16651L2.81525 9.53166L3.41027 10.0901L3.03838 10.3586L3.89903 11.3897L7.81978 10.2298L10.593 7.85625L3.38902 2.44336L2.44336 5.3109Z"
            fill="#763D16"
          />
          <path
            d="M20.0921 11.3894L16.1713 10.2295L17.3613 12.0338L15.5869 15.5242L17.9245 15.492H21.4096L20.0921 11.3894Z"
            fill="#F6851B"
          />
          <path
            d="M7.81947 10.2295L3.89871 11.3894L2.5918 15.492H6.07691L8.40386 15.5242L6.64005 12.0338L7.81947 10.2295Z"
            fill="#F6851B"
          />
          <path
            d="M13.1539 12.2269L13.3983 7.85577L14.5352 4.73047H9.47754L10.5932 7.85577L10.8588 12.2269L10.9545 13.6016V17.0061H13.037L13.0477 13.6016L13.1539 12.2269Z"
            fill="#F6851B"
          />
        </g>
      ),
      viewBox: "0 0 24 24",
    },
    tally: {
      path: (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none">
          <circle cx="150" cy="150" r="150" fill="#D08E39" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M241.377 139.857C243.536 141.62 244.989 144.099 245.473 146.844C245.59 147.663 245.58 148.496 245.443 149.313C245.406 149.889 245.335 150.462 245.232 151.029C245.066 152.149 244.825 153.255 244.509 154.342C243.832 156.572 242.816 158.685 241.498 160.606C241.248 160.968 240.931 161.382 240.712 161.667C240.64 161.761 240.579 161.841 240.534 161.901V162.051C240.538 162.077 240.542 162.107 240.546 162.142C240.58 162.385 240.643 162.837 240.775 163.497C241.138 165.685 241.249 167.908 241.106 170.122C240.818 174.429 239.8 178.655 238.095 182.62C236.418 186.749 233.774 190.416 230.385 193.31L229.994 193.672L229.452 193.852C225.246 195.431 220.928 196.689 216.533 197.617C212.031 198.645 207.416 199.091 202.8 198.942H202.409H202.017C192.44 195.859 182.554 193.84 172.535 192.919C169.811 192.717 167.104 192.325 164.434 191.744C161.817 191.079 159.242 190.255 156.725 189.275C152.705 187.812 148.59 186.624 144.408 185.721C142.442 188.461 141.532 191.82 141.848 195.177C142.479 199.975 144.001 204.612 146.335 208.85C149.27 213.457 151.683 218.376 153.533 223.515C155.31 229.024 155.764 234.874 154.858 240.59L154.045 245.8L149.648 242.789C149.119 242.336 148.127 241.735 147.182 241.163C146.997 241.051 146.814 240.94 146.636 240.831L143.625 239.175C144.695 243.117 145.4 247.15 145.733 251.221C145.934 254.744 145.864 258.278 145.522 261.791C145.251 265.286 144.48 268.724 143.233 272C130.749 253.03 120.56 247.596 111.635 242.836C105.641 239.639 100.216 236.746 95.05 230.261C87.4008 219.39 85.4736 206.892 96.1342 183.252C99.0857 175.947 100.907 167.935 102.396 161.383C103.658 155.835 104.681 151.333 105.951 149.192V149.373C105.086 154.355 105.086 159.449 105.951 164.43C106.332 166.775 107.204 169.012 108.511 170.995C109.887 172.794 111.731 174.18 113.842 175.001C118.39 176.752 123.188 177.769 128.056 178.012C130.525 178.404 133.025 178.404 135.584 178.404C136.911 178.382 138.238 178.433 139.56 178.554C140.915 178.675 142.24 178.855 143.565 179.036C148.82 179.887 153.997 181.166 159.044 182.861C163.598 184.606 168.413 185.573 173.288 185.721C183.645 186.548 193.871 188.569 203.764 191.744C207.67 191.869 211.578 191.566 215.418 190.841C216.804 190.6 218.189 190.269 219.574 189.938C226.38 187.95 234.029 176.386 225.175 177.35C222.717 177.465 220.27 177.767 217.858 178.253C216.476 178.58 215.108 179.098 213.658 179.647C212.169 180.21 210.593 180.807 208.823 181.265C205.481 182.024 202.002 181.93 198.705 180.994C195.822 179.824 192.773 179.112 189.67 178.885C191.122 178.064 192.736 177.571 194.398 177.44C195.616 177.318 196.696 177.36 197.732 177.401C198.234 177.421 198.725 177.44 199.217 177.44C202.026 177.826 204.882 177.704 207.649 177.079C209.07 176.677 210.509 175.905 212.055 175.075C213.294 174.411 214.601 173.71 216.021 173.134C219.163 171.82 222.523 171.105 225.928 171.026H225.868C227.1 170.919 228.34 170.919 229.572 171.026C230.713 169.757 231.571 168.261 232.09 166.636C232.61 165.011 232.778 163.294 232.584 161.6C231.721 160.293 230.417 159.342 228.91 158.919C228.305 158.786 227.535 158.636 226.654 158.466C222.184 157.599 214.868 156.181 211.925 153.439C209.907 151.481 208.823 145.609 215.93 143.983C219.699 143.329 223.541 143.207 227.344 143.621L227.489 143.635C229.194 143.797 233.426 144.198 234.421 143.35C233.939 143.029 233.51 142.708 233.082 142.386C232.868 142.226 232.654 142.065 232.433 141.905L223.098 134.798C222.454 134.345 221.829 133.887 221.216 133.438C220.279 132.752 219.37 132.085 218.46 131.485C218.152 131.264 217.83 131.063 217.496 130.883C217.168 130.704 216.825 130.553 216.472 130.431C215.443 130.037 214.438 129.585 213.461 129.076C209.819 127.2 206.504 124.749 203.643 121.818C195.002 112.991 187.742 102.909 182.112 91.9143C179.813 87.4495 175.971 83.9715 171.3 82.1271C173.726 81.9812 176.155 82.3334 178.439 83.1621C180.723 83.9907 182.813 85.2783 184.581 86.9454C185.184 87.4456 185.953 88.8206 186.938 90.5821C189.689 95.5025 194.126 103.439 201.355 103.749C202.601 103.649 203.828 103.375 204.999 102.936C201.41 99.5388 198.98 95.4475 196.706 91.6175C193.256 85.8064 190.162 80.597 183.918 79.3264C182.352 78.7543 180.967 78.1821 179.341 77.369L175.125 75.2911L166.693 71.1654C161.118 68.4991 155.386 66.176 149.527 64.2089C143.726 62.3015 137.741 61.0095 131.669 60.3542C130.231 60.1642 128.783 60.0535 127.333 60.0229C126.163 60.0194 125.009 60.2875 123.96 60.8059C123.35 61.0674 122.663 61.434 121.956 61.811C121.197 62.2156 120.416 62.6323 119.684 62.9441C118.268 63.5463 116.883 64.1788 115.498 64.8714C110.01 67.5304 104.829 70.7821 100.049 74.5684C96.4586 77.1021 93.3052 80.2044 90.7134 83.7533C95.2321 83.4475 99.7667 84.0411 104.054 85.4999C98.6259 85.3998 93.2167 86.1725 88.0334 87.7886C85.4913 88.5223 83.0054 89.4381 80.595 90.5291C78.1856 91.5624 75.8598 92.7806 73.6385 94.1729C71.4495 95.4323 69.4262 96.9599 67.6156 98.7203C66.8844 99.4609 66.3107 100.342 65.9291 101.31C65.4178 102.453 64.9666 103.686 64.5153 104.92L64.5138 104.924C62.7634 109.981 61.3647 115.153 60.3279 120.403C58.1656 130.887 57.356 141.605 57.9187 152.294C58.3674 160.915 60.6138 169.347 64.5138 177.049C68.2179 172.17 71.8316 167.201 75.3249 162.202C79.8298 155.723 84.0012 149.019 87.8226 142.115C89.807 138.556 91.569 134.832 93.3498 131.068C94.9742 127.635 96.6142 124.169 98.4529 120.764C100.299 117.094 102.487 113.605 104.988 110.344C106.257 108.668 107.735 107.161 109.385 105.857C111.02 104.496 113.043 103.684 115.167 103.539C108.421 109.592 103.181 125.854 97.941 144.073C93.725 158.859 79.3905 192.558 70.3561 193.401C66.8628 193.581 65.5679 191.925 63.1888 188.492L61.2011 185.782C57.7327 180.949 55.0872 175.577 53.3714 169.881C51.7471 164.306 50.7373 158.57 50.3599 152.776C50.0829 147.082 50.2137 141.376 50.7514 135.701C51.4198 130.075 52.4254 124.493 53.7629 118.987C55.0175 113.459 56.6577 108.025 58.6716 102.725C59.2137 101.37 59.7556 100.045 60.4181 98.6901C60.7818 97.9412 61.1944 97.2168 61.6529 96.5219C62.1785 95.811 62.752 95.137 63.3695 94.5042C65.5568 92.4249 68.0314 90.6704 70.7175 89.2944C74.6718 87.2266 78.885 85.6972 83.2451 84.747C84.6096 81.6745 86.483 78.8543 88.7862 76.4053C91.0908 74.006 93.5887 71.8002 96.2546 69.8102C101.367 65.7735 106.9 62.3003 112.757 59.4507C113.686 58.9865 114.817 58.4818 115.816 58.0361C116.307 57.8169 116.767 57.6119 117.154 57.4331C117.674 57.1933 118.229 56.9063 118.83 56.5956C119.587 56.2041 120.417 55.7749 121.34 55.3552C123.148 54.4935 125.12 54.0313 127.122 54C128.696 54 129.855 54.1209 131.045 54.245C131.426 54.2848 131.81 54.3248 132.212 54.3614C138.682 55.0693 145.061 56.4521 151.244 58.4871C157.342 60.5331 163.306 62.957 169.102 65.7447L177.685 69.9005L181.931 72.0086C182.968 72.569 184.291 73.0773 185.732 73.6304C185.839 73.6718 185.948 73.7133 186.057 73.7552C187.622 74.3575 189.038 74.9598 190.634 75.7729C191.481 76.2069 192.296 76.7 193.073 77.2485C193.814 77.8479 194.518 78.4916 195.181 79.1759C197.501 81.6732 199.522 84.4322 201.204 87.3971C201.421 87.774 201.637 88.1497 201.851 88.5236C204.789 93.6485 207.538 98.4432 211.805 101.25L214.816 103.237C214.77 103.403 214.709 103.564 214.635 103.719L214.003 104.864L210.991 106.399C210.694 106.532 210.426 106.723 210.204 106.961C209.981 107.199 209.809 107.479 209.696 107.785C209.585 108.073 209.523 108.379 209.516 108.688V110.616C209.531 111.633 209.399 112.647 209.124 113.627C208.999 114.015 208.848 114.361 208.714 114.668C208.526 115.1 208.371 115.453 208.371 115.735C208.276 116.049 208.276 116.385 208.371 116.699C210.764 119.129 213.529 121.162 216.563 122.722L218.972 123.836C219.539 124.04 220.093 124.281 220.628 124.559L222.164 125.492C223.511 126.347 224.615 127.187 225.713 128.023C226.162 128.364 226.61 128.705 227.073 129.046L236.438 136.183L238.667 137.839C239.611 138.455 240.516 139.129 241.377 139.857ZM167.384 112.061C167.685 115.795 163.228 118.716 157.778 119.319C150.911 120.011 147.237 116.036 148.201 111.429C150.008 103.719 146.033 106.339 143.383 109.351C143.339 109.426 143.269 109.483 143.187 109.511C143.104 109.539 143.014 109.536 142.934 109.503C142.853 109.47 142.787 109.409 142.748 109.331C142.708 109.254 142.699 109.164 142.72 109.08C143.834 101.129 148.502 100.798 150.58 100.798C156.873 101.231 163.108 102.291 169.191 103.96C169.359 103.997 169.513 104.081 169.635 104.202C169.757 104.323 169.841 104.476 169.879 104.643C169.917 104.811 169.907 104.986 169.849 105.147C169.791 105.309 169.688 105.451 169.552 105.556C168.645 106.35 167.966 107.371 167.585 108.514C167.204 109.658 167.134 110.882 167.384 112.061Z"
            fill="#002522"
          />
        </svg>
      ),
      viewBox: "0 0 300 300",
    },
    ledger: {
      path: (
        <g>
          <path d="M5 2C3.34315 2 2 3.34315 2 5V7H7V2H5Z" fill="currentColor" />
          <path d="M10 2V14H22V5C22 3.34315 20.6569 2 19 2H10Z" fill="currentColor" />
          <path d="M22 17H17V22H19C20.6569 22 22 20.6569 22 19V17Z" fill="currentColor" />
          <path d="M14 22V17H10V22H14Z" fill="currentColor" />
          <path d="M7 22V17H2V19C2 20.6569 3.34315 22 5 22H7Z" fill="currentColor" />
          <path d="M2 14H7V10H2V14Z" fill="currentColor" />
        </g>
      ),
      viewBox: "0 0 24 24",
    },
    trezor: {
      path: (
        <g>
          <path
            d="M16.952 8.14404H19V18.7917H18.9859L12.0002 22L5.01409 18.7917H5V8.14404H7.04892V6.64921C7.04892 4.08589 9.27077 2 12.0012 2C14.7302 2 16.952 4.08589 16.952 6.64921V8.14404ZM16.1826 17.0209V10.6424H7.81739V17.0209L12.0002 18.9373L16.1826 17.0209ZM9.58895 6.64921V8.14404H14.412V6.64921C14.412 5.4628 13.3298 4.49743 12.0012 4.49743C10.6712 4.49743 9.58895 5.4628 9.58895 6.64921Z"
            fill="currentColor"
          />
        </g>
      ),
      viewBox: "0 0 24 24",
    },
    walletConnect: {
      path: (
        <path
          d="M4.09631 2.54825C7.35706 -0.816865 12.6438 -0.816865 15.9045 2.54825L16.297 2.95325C16.46 3.1215 16.46 3.3943 16.297 3.56255L14.9545 4.94797C14.873 5.0321 14.7408 5.0321 14.6593 4.94797L14.1193 4.39064C11.8445 2.04306 8.15635 2.04306 5.88157 4.39064L5.30323 4.98749C5.22171 5.07162 5.08954 5.07162 5.00802 4.98749L3.66558 3.60208C3.50254 3.43382 3.50254 3.16103 3.66558 2.99277L4.09631 2.54825ZM18.6808 5.41343L19.8756 6.64646C20.0387 6.81471 20.0387 7.08751 19.8756 7.25576L14.4883 12.8156C14.3252 12.9839 14.0609 12.9839 13.8979 12.8156C13.8979 12.8156 13.8979 12.8156 13.8979 12.8156L10.0742 8.86963C10.0335 8.82757 9.9674 8.82757 9.92665 8.86963C9.92665 8.86963 9.92664 8.86963 9.92664 8.86963L6.10312 12.8156C5.94008 12.9839 5.67574 12.9839 5.51271 12.8156C5.5127 12.8156 5.5127 12.8156 5.5127 12.8156L0.125208 7.25569C-0.0378297 7.08744 -0.0378297 6.81464 0.125208 6.64638L1.31999 5.41336C1.48303 5.24511 1.74736 5.24511 1.9104 5.41336L5.73407 9.35941C5.77483 9.40148 5.84091 9.40148 5.88167 9.35941C5.88167 9.35941 5.88167 9.35941 5.88167 9.35941L9.70514 5.41336C9.86818 5.2451 10.1325 5.2451 10.2956 5.41335C10.2956 5.41335 10.2956 5.41335 10.2956 5.41335L14.1192 9.35941C14.16 9.40147 14.2261 9.40147 14.2668 9.35941L18.0904 5.41343C18.2535 5.24518 18.5178 5.24518 18.6808 5.41343Z"
          fill="#3B99FC"
        />
      ),
      viewBox: "0 0 20 13",
    },
    walletLink: {
      path: (
        <g>
          <rect width="20" height="20" rx="2" fill="#5410F5" />
          <path
            d="M2.95788 11.2887L2.48242 9.08299H2.8723L3.13539 10.3812C3.15863 10.503 3.17131 10.5734 3.17342 10.5923C3.17976 10.5461 3.19456 10.4757 3.2178 10.3812L3.54428 9.08299H3.8676L4.20042 10.378C4.22155 10.4537 4.23634 10.524 4.2448 10.5892C4.25325 10.5282 4.26593 10.4589 4.28283 10.3812L4.54592 9.08299H4.92946L4.45083 11.2887H4.10216L3.74398 9.9243C3.72073 9.84238 3.70594 9.77411 3.6996 9.71949C3.69326 9.76991 3.67953 9.83713 3.65839 9.92115L3.30655 11.2887H2.95788Z"
            fill="white"
          />
          <path
            d="M6.10355 11.2887V11.1595C5.99578 11.2708 5.85208 11.3265 5.67246 11.3265C5.49919 11.3265 5.3576 11.2803 5.24772 11.1878C5.13995 11.0933 5.08606 10.961 5.08606 10.7908C5.08606 10.6165 5.14734 10.4841 5.26991 10.3938C5.39458 10.3035 5.54462 10.2583 5.72001 10.2583C5.87427 10.2583 6.00212 10.2867 6.10355 10.3434V10.2583C6.10355 10.1554 6.07713 10.0808 6.0243 10.0346C5.97359 9.98837 5.89435 9.96527 5.78657 9.96527C5.61118 9.96527 5.45058 10.0157 5.30477 10.1165L5.19066 9.81717C5.36606 9.69953 5.57737 9.64072 5.82461 9.64072C5.90914 9.64072 5.9831 9.64807 6.04649 9.66277C6.112 9.67538 6.17857 9.70164 6.24619 9.74155C6.31592 9.78146 6.36981 9.84448 6.40784 9.93061C6.44588 10.0167 6.4649 10.1239 6.4649 10.252V11.2887H6.10355ZM5.7422 11.0019C5.88378 11.0019 6.00423 10.9505 6.10355 10.8475V10.6396C6.01057 10.5955 5.9028 10.5734 5.78023 10.5734C5.68092 10.5734 5.60062 10.5913 5.53934 10.627C5.47805 10.6627 5.44741 10.7173 5.44741 10.7908C5.44741 10.8559 5.47277 10.9074 5.52349 10.9452C5.5742 10.983 5.64711 11.0019 5.7422 11.0019Z"
            fill="white"
          />
          <path d="M6.92426 11.2887V9.18698L7.29512 9.01367V11.2887H6.92426Z" fill="white" />
          <path d="M7.80337 11.2887V9.18698L8.17423 9.01367V11.2887H7.80337Z" fill="white" />
          <path
            d="M9.33544 11.3265C9.10511 11.3265 8.92232 11.2519 8.78708 11.1028C8.65395 10.9515 8.58738 10.7446 8.58738 10.482C8.58738 10.2215 8.655 10.0167 8.79025 9.86759C8.92549 9.71634 9.10722 9.64072 9.33544 9.64072C9.54253 9.64072 9.71158 9.70479 9.8426 9.83293C9.97573 9.96107 10.0423 10.1491 10.0423 10.397C10.0423 10.4831 10.0381 10.5587 10.0296 10.6238H8.95507C8.96141 10.7373 9.0005 10.8286 9.07235 10.898C9.14631 10.9673 9.23401 11.0019 9.33544 11.0019C9.47914 11.0019 9.59325 10.9463 9.67777 10.8349L9.91233 11.0744C9.77075 11.2425 9.57845 11.3265 9.33544 11.3265ZM8.95824 10.3182H9.6746C9.66615 10.2026 9.63023 10.1155 9.56683 10.0566C9.50344 9.99573 9.42631 9.96527 9.33544 9.96527C9.22978 9.96527 9.14209 9.99468 9.07235 10.0535C9.00473 10.1102 8.96669 10.1984 8.95824 10.3182Z"
            fill="white"
          />
          <path
            d="M10.8724 11.3265C10.621 11.3265 10.4952 11.1889 10.4952 10.9137V9.99993H10.2543V9.67853H10.4952V9.19013L10.8661 9.01367V9.67853H11.2401V9.99993H10.8661V10.8412C10.8661 10.9442 10.9115 10.9956 11.0024 10.9956C11.0848 10.9956 11.1693 10.9715 11.256 10.9232L11.2116 11.254C11.1186 11.3023 11.0056 11.3265 10.8724 11.3265Z"
            fill="white"
          />
          <path d="M11.6514 11.2887V9.08299H12.0317V10.9263H13.1095V11.2887H11.6514Z" fill="white" />
          <path
            d="M13.7574 9.39494C13.7152 9.43695 13.6634 9.45796 13.6021 9.45796C13.5408 9.45796 13.488 9.43695 13.4436 9.39494C13.4014 9.35083 13.3802 9.29831 13.3802 9.23739C13.3802 9.17647 13.4014 9.12501 13.4436 9.08299C13.488 9.04098 13.5408 9.01997 13.6021 9.01997C13.6634 9.01997 13.7152 9.04098 13.7574 9.08299C13.7997 9.12501 13.8208 9.17647 13.8208 9.23739C13.8208 9.29831 13.7997 9.35083 13.7574 9.39494ZM13.4151 11.2887V9.67853H13.786V11.2887H13.4151Z"
            fill="white"
          />
          <path
            d="M15.2648 11.2887V10.3654C15.2648 10.1155 15.1645 9.99047 14.9637 9.99047C14.7439 9.99047 14.6341 10.1134 14.6341 10.3591V11.2887H14.2632V9.67853H14.6341V9.82978C14.7397 9.70374 14.8823 9.64072 15.062 9.64072C15.231 9.64072 15.3684 9.69323 15.474 9.79827C15.5818 9.9033 15.6357 10.0703 15.6357 10.2993V11.2887H15.2648Z"
            fill="white"
          />
          <path
            d="M17.5157 11.2887H17.11L16.6472 10.4001L16.4666 10.5766V11.2887H16.0957V9.18698L16.4666 9.01367V10.1449L16.923 9.67853H17.3731L16.9135 10.1354L17.5157 11.2887Z"
            fill="white"
          />
        </g>
      ),
      viewBox: "0 0 20 20",
    },

    // Social --------------------------------------------------------------------------------
    twitter: {
      path: (
        <path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z" />
      ),
      viewBox: "0 0 24 24",
    },
    discord: {
      path: (
        <g>
          <g clipPath="url(#clip0)">
            <path
              d="M60.1045 4.8978C55.5792 2.8214 50.7265 1.2916 45.6527 0.41542C45.5603 0.39851 45.468 0.440769 45.4204 0.525289C44.7963 1.6353 44.105 3.0834 43.6209 4.2216C38.1637 3.4046 32.7345 3.4046 27.3892 4.2216C26.905 3.0581 26.1886 1.6353 25.5617 0.525289C25.5141 0.443589 25.4218 0.40133 25.3294 0.41542C20.2584 1.2888 15.4057 2.8186 10.8776 4.8978C10.8384 4.9147 10.8048 4.9429 10.7825 4.9795C1.57795 18.7309 -0.943561 32.1443 0.293408 45.3914C0.299005 45.4562 0.335386 45.5182 0.385761 45.5576C6.45866 50.0174 12.3413 52.7249 18.1147 54.5195C18.2071 54.5477 18.305 54.5139 18.3638 54.4378C19.7295 52.5728 20.9469 50.6063 21.9907 48.5383C22.0523 48.4172 21.9935 48.2735 21.8676 48.2256C19.9366 47.4931 18.0979 46.6 16.3292 45.5858C16.1893 45.5041 16.1781 45.304 16.3068 45.2082C16.679 44.9293 17.0513 44.6391 17.4067 44.3461C17.471 44.2926 17.5606 44.2813 17.6362 44.3151C29.2558 49.6202 41.8354 49.6202 53.3179 44.3151C53.3935 44.2785 53.4831 44.2898 53.5502 44.3433C53.9057 44.6363 54.2779 44.9293 54.6529 45.2082C54.7816 45.304 54.7732 45.5041 54.6333 45.5858C52.8646 46.6197 51.0259 47.4931 49.0921 48.2228C48.9662 48.2707 48.9102 48.4172 48.9718 48.5383C50.038 50.6034 51.2554 52.5699 52.5959 54.435C52.6519 54.5139 52.7526 54.5477 52.845 54.5195C58.6464 52.7249 64.529 50.0174 70.6019 45.5576C70.6551 45.5182 70.6887 45.459 70.6943 45.3942C72.1747 30.0791 68.2147 16.7757 60.1968 4.9823C60.1772 4.9429 60.1437 4.9147 60.1045 4.8978ZM23.7259 37.3253C20.2276 37.3253 17.3451 34.1136 17.3451 30.1693C17.3451 26.225 20.1717 23.0133 23.7259 23.0133C27.308 23.0133 30.1626 26.2532 30.1066 30.1693C30.1066 34.1136 27.28 37.3253 23.7259 37.3253ZM47.3178 37.3253C43.8196 37.3253 40.9371 34.1136 40.9371 30.1693C40.9371 26.225 43.7636 23.0133 47.3178 23.0133C50.9 23.0133 53.7545 26.2532 53.6986 30.1693C53.6986 34.1136 50.9 37.3253 47.3178 37.3253Z"
              fill="#5865F2"
            />
          </g>
          <defs>
            <clipPath id="clip0">
              <rect width="71" height="55" fill="white" />
            </clipPath>
          </defs>
        </g>
      ),
      viewBox: "0 0 71 55",
    },
    medium: {
      path: (
        <path d="M2.846 6.887c.03-.295-.083-.586-.303-.784l-2.24-2.7v-.403h6.958l5.378 11.795 4.728-11.795h6.633v.403l-1.916 1.837c-.165.126-.247.333-.213.538v13.498c-.034.204.048.411.213.537l1.871 1.837v.403h-9.412v-.403l1.939-1.882c.19-.19.19-.246.19-.537v-10.91l-5.389 13.688h-.728l-6.275-13.688v9.174c-.052.385.076.774.347 1.052l2.521 3.058v.404h-7.148v-.404l2.521-3.058c.27-.279.39-.67.325-1.052v-10.608z" />
      ),
      viewBox: "0 0 24 24",
    },

    // Tokens/Chains --------------------------------------------------------------------------------
    ethereumOutline: {
      path: (
        <path
          fill="currentColor"
          d="M297.9,367.9l-138.1-81.5l138,194.6L436,286.4L297.9,367.9L297.9,367.9z M299.9,31L161.9,260.2l138.1,81.7l138.1-81.6
        L299.9,31z"
        />
      ),
      viewBox: "0 0 512 512",
    },

    // Misc --------------------------------------------------------------------------------
    info: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M7.3335 5.33337C7.3335 4.96537 7.63216 4.66671 8.00016 4.66671C8.36816 4.66671 8.66683 4.96537 8.66683 5.33337C8.66683 5.70137 8.36816 6.00004 8.00016 6.00004C7.63216 6.00004 7.3335 5.70137 7.3335 5.33337ZM7.3335 7.33337C7.3335 6.96537 7.63216 6.66671 8.00016 6.66671C8.36816 6.66671 8.66683 6.96537 8.66683 7.33337V10.6667C8.66683 11.0347 8.36816 11.3334 8.00016 11.3334C7.63216 11.3334 7.3335 11.0347 7.3335 10.6667V7.33337ZM8.00016 13.3334C5.0595 13.3334 2.66683 10.9407 2.66683 8.00004C2.66683 5.05937 5.0595 2.66671 8.00016 2.66671C10.9408 2.66671 13.3335 5.05937 13.3335 8.00004C13.3335 10.9407 10.9408 13.3334 8.00016 13.3334M8.00016 1.33337C4.31816 1.33337 1.3335 4.31804 1.3335 8.00004C1.3335 11.682 4.31816 14.6667 8.00016 14.6667C11.6815 14.6667 14.6668 11.682 14.6668 8.00004C14.6668 4.31804 11.6815 1.33337 8.00016 1.33337"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 16 16",
    },
    filledInfo: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M8.00016 6.00004C7.63216 6.00004 7.3335 5.70137 7.3335 5.33337C7.3335 4.96537 7.63216 4.66671 8.00016 4.66671C8.36816 4.66671 8.66683 4.96537 8.66683 5.33337C8.66683 5.70137 8.36816 6.00004 8.00016 6.00004V6.00004ZM8.66683 10.6667C8.66683 11.0347 8.36816 11.3334 8.00016 11.3334C7.63216 11.3334 7.3335 11.0347 7.3335 10.6667V7.33337C7.3335 6.96537 7.63216 6.66671 8.00016 6.66671C8.36816 6.66671 8.66683 6.96537 8.66683 7.33337V10.6667ZM8.00016 1.33337C4.31816 1.33337 1.3335 4.31804 1.3335 8.00004C1.3335 11.682 4.31816 14.6667 8.00016 14.6667C11.6815 14.6667 14.6668 11.682 14.6668 8.00004C14.6668 4.31804 11.6815 1.33337 8.00016 1.33337V1.33337Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 16 16",
    },
    linkExternal: {
      path: (
        <path
          fillRule="evenodd"
          d="M10.604 1h4.146a.25.25 0 01.25.25v4.146a.25.25 0 01-.427.177L13.03 4.03 9.28 7.78a.75.75 0 01-1.06-1.06l3.75-3.75-1.543-1.543A.25.25 0 0110.604 1zM3.75 2A1.75 1.75 0 002 3.75v8.5c0 .966.784 1.75 1.75 1.75h8.5A1.75 1.75 0 0014 12.25v-3.5a.75.75 0 00-1.5 0v3.5a.25.25 0 01-.25.25h-8.5a.25.25 0 01-.25-.25v-8.5a.25.25 0 01.25-.25h3.5a.75.75 0 000-1.5h-3.5z"
        ></path>
      ),
      viewBox: "0 0 16 16",
    },
    arrowTopRight: {
      path: (
        <g>
          <path d="M3 1.5C3 1.22386 3.22386 1 3.5 1H9V2H3.5C3.22386 2 3 1.77614 3 1.5Z" fill="currentColor" />
          <path
            d="M8.5 7C8.22386 7 8 6.77614 8 6.5L8 1L9 1V6.5C9 6.77614 8.77614 7 8.5 7Z"
            fill="currentColor"
          />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8.35355 1.64645C8.54882 1.84171 8.54882 2.15829 8.35355 2.35355L1.85355 8.85355C1.65829 9.04882 1.34171 9.04882 1.14645 8.85355C0.951184 8.65829 0.951184 8.34171 1.14645 8.14645L7.64645 1.64645C7.84171 1.45118 8.15829 1.45118 8.35355 1.64645Z"
            fill="currentColor"
          />
          <path
            d="M9 1H9.25V0.75H9V1ZM9 2V2.25H9.25V2H9ZM8 1V0.75L7.75 0.75V1L8 1ZM9 6.5H8.75H9ZM8 6.5H8.25H8ZM8.35355 2.35355L8.17678 2.17678L8.17678 2.17678L8.35355 2.35355ZM8.35355 1.64645L8.17678 1.82322L8.17678 1.82322L8.35355 1.64645ZM1.85355 8.85355L1.67678 8.67678L1.67678 8.67678L1.85355 8.85355ZM1.14645 8.85355L1.32322 8.67678L1.32322 8.67678L1.14645 8.85355ZM1.14645 8.14645L1.32322 8.32322H1.32322L1.14645 8.14645ZM7.64645 1.64645L7.82322 1.82322V1.82322L7.64645 1.64645ZM3.5 1.25H9V0.75H3.5V1.25ZM8.75 1V2H9.25V1H8.75ZM9 1.75H3.5V2.25H9V1.75ZM3.5 1.75C3.36193 1.75 3.25 1.63807 3.25 1.5H2.75C2.75 1.91421 3.08579 2.25 3.5 2.25V1.75ZM3.5 0.75C3.08579 0.75 2.75 1.08579 2.75 1.5H3.25C3.25 1.36193 3.36193 1.25 3.5 1.25V0.75ZM8.25 6.5L8.25 1L7.75 1L7.75 6.5H8.25ZM8 1.25L9 1.25V0.75L8 0.75V1.25ZM8.75 1V6.5H9.25V1H8.75ZM8.75 6.5C8.75 6.63807 8.63807 6.75 8.5 6.75V7.25C8.91421 7.25 9.25 6.91421 9.25 6.5H8.75ZM7.75 6.5C7.75 6.91421 8.08579 7.25 8.5 7.25V6.75C8.36193 6.75 8.25 6.63807 8.25 6.5H7.75ZM8.53033 2.53033C8.82322 2.23744 8.82322 1.76256 8.53033 1.46967L8.17678 1.82322C8.27441 1.92085 8.27441 2.07915 8.17678 2.17678L8.53033 2.53033ZM2.03033 9.03033L8.53033 2.53033L8.17678 2.17678L1.67678 8.67678L2.03033 9.03033ZM0.96967 9.03033C1.26256 9.32322 1.73744 9.32322 2.03033 9.03033L1.67678 8.67678C1.57915 8.77441 1.42085 8.77441 1.32322 8.67678L0.96967 9.03033ZM0.96967 7.96967C0.676777 8.26256 0.676777 8.73744 0.96967 9.03033L1.32322 8.67678C1.22559 8.57915 1.22559 8.42086 1.32322 8.32322L0.96967 7.96967ZM7.46967 1.46967L0.96967 7.96967L1.32322 8.32322L7.82322 1.82322L7.46967 1.46967ZM8.53033 1.46967C8.23744 1.17678 7.76256 1.17678 7.46967 1.46967L7.82322 1.82322C7.92085 1.72559 8.07915 1.72559 8.17678 1.82322L8.53033 1.46967Z"
            fill="currentColor"
          />
        </g>
      ),
      viewBox: "0 0 10 10",
    },
    chevronDown: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M2.12117 0.7072C1.73064 0.316676 1.09748 0.316676 0.706956 0.7072C0.316431 1.09772 0.316431 1.73089 0.706956 2.12141L6.36381 7.77827C6.37601 7.79047 6.38845 7.80229 6.40112 7.81374C6.41063 7.82233 6.42026 7.8307 6.43002 7.83887C6.8229 8.16772 7.40894 8.14755 7.77813 7.77836L13.435 2.12151C13.8255 1.73098 13.8255 1.09782 13.435 0.707293C13.0445 0.316769 12.4113 0.316769 12.0208 0.707293L7.07102 5.65705L2.12117 0.7072Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 14 9",
    },
    chevronUp: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M2.12117 7.77815C1.73064 8.16868 1.09748 8.16868 0.706956 7.77815C0.316431 7.38763 0.316431 6.75446 0.706956 6.36394L6.36392 0.707086C6.75444 0.316571 7.3876 0.316572 7.77812 0.707088L13.435 6.36384C13.8255 6.75437 13.8255 7.38753 13.435 7.77806C13.0445 8.16858 12.4113 8.16858 12.0208 7.77806L7.07102 2.82831L2.12117 7.77815Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 14 9",
    },
    arrowDown: {
      path: (
        <path
          d="M6.6191 7.5512C6.81878 7.78632 7.18164 7.78632 7.38132 7.5512L13.0949 0.823607C13.3707 0.498824 13.1399 -5.67436e-05 12.7138 -5.67436e-05H1.28661C0.860499 -5.67436e-05 0.62967 0.498824 0.905502 0.823608L6.6191 7.5512Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 14 8",
    },
    arrowUp: {
      path: (
        <path
          d="M6.6191 0.448796C6.81878 0.213682 7.18164 0.213683 7.38132 0.448797L13.0949 7.17639C13.3707 7.50118 13.1399 8.00006 12.7138 8.00006H1.28661C0.860499 8.00006 0.62967 7.50118 0.905502 7.17639L6.6191 0.448796Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 14 8",
    },
    arrowRight: {
      path: (
        <path
          d="M19.4908 10.0863L19.5969 10.1924L19.4908 10.2984L18.8347 10.9546L18.8338 10.9555L12.9248 16.8644C12.5036 17.2856 11.8207 17.2856 11.3995 16.8644C10.9783 16.4432 10.9783 15.7603 11.3995 15.3391L15.4677 11.2709L2.31319 11.2709C1.71752 11.2709 1.23462 10.7881 1.23462 10.1924C1.23462 9.5967 1.71752 9.11381 2.31319 9.11381L15.4677 9.11381L11.3995 5.04565C10.9783 4.62444 10.9783 3.94153 11.3995 3.52032C11.8207 3.09911 12.5036 3.09911 12.9248 3.52032L18.8338 9.42926L18.8347 9.43017L19.4908 10.0863Z"
          strokeWidth="0.3"
          strokeLinecap="round"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 20 20",
    },
    chevronLeft: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M7.70711 0.707107C7.31658 0.316583 6.68342 0.316583 6.29289 0.707107L1.34315 5.65685L0.636039 6.36396C0.245515 6.75448 0.245515 7.38765 0.636039 7.77817L1.34315 8.48528L6.29289 13.435C6.68342 13.8256 7.31658 13.8256 7.70711 13.435C8.09763 13.0445 8.09763 12.4113 7.70711 12.0208L2.75736 7.07107L7.70711 2.12132C8.09763 1.7308 8.09763 1.09763 7.70711 0.707107Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 8 14",
    },
    chevronRight: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M0.292893 0.707107C0.683417 0.316583 1.31658 0.316583 1.70711 0.707107L6.65685 5.65685L7.36396 6.36396C7.75448 6.75448 7.75449 7.38765 7.36396 7.77817L6.65685 8.48528L1.70711 13.435C1.31658 13.8256 0.683418 13.8256 0.292893 13.435C-0.0976314 13.0445 -0.0976307 12.4113 0.292893 12.0208L5.24264 7.07107L0.292893 2.12132C-0.097631 1.7308 -0.097631 1.09763 0.292893 0.707107Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 8 14",
    },
    swap: {
      path: (
        <g>
          <path d="M19 30H5" stroke="#4F4F4F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M12 37L5 30L12 23"
            stroke="#4F4F4F"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 12H26" stroke="#4F4F4F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M19 5L26 12L19 19"
            stroke="#4F4F4F"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ),
      viewBox: "0 0 31 42",
    },
    menu: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M3.94849 6H20.0515C20.5735 6 21.0005 6.427 21.0005 6.949V7.051C21.0005 7.573 20.5735 8 20.0515 8H3.94849C3.42649 8 3.00049 7.573 3.00049 7.051V6.949C3.00049 6.427 3.42649 6 3.94849 6ZM20.0515 11H3.94849C3.42649 11 3.00049 11.427 3.00049 11.949V12.051C3.00049 12.573 3.42649 13 3.94849 13H20.0515C20.5735 13 21.0005 12.573 21.0005 12.051V11.949C21.0005 11.427 20.5735 11 20.0515 11ZM20.0515 16H3.94849C3.42649 16 3.00049 16.427 3.00049 16.949V17.051C3.00049 17.573 3.42649 18 3.94849 18H20.0515C20.5735 18 21.0005 17.573 21.0005 17.051V16.949C21.0005 16.427 20.5735 16 20.0515 16Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },
    warning: {
      path: (
        <g>
          <path
            d="M9 8C9 7.44772 9.44772 7 10 7C10.5523 7 11 7.44772 11 8V10C11 10.5523 10.5523 11 10 11C9.44772 11 9 10.5523 9 10V8Z"
            fill="currentColor"
          />
          <path
            d="M10 12C9.44772 12 9 12.4477 9 13C9 13.5523 9.44772 14 10 14C10.5523 14 11 13.5523 11 13C11 12.4477 10.5523 12 10 12Z"
            fill="currentColor"
          />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8.2635 3.02335C9.03129 1.67972 10.9687 1.67972 11.7365 3.02335L18.0133 14.0078C18.7752 15.3411 17.8125 17.0001 16.2768 17.0001H3.72317C2.18753 17.0001 1.22479 15.3411 1.98668 14.0078L8.2635 3.02335ZM16.2768 15.0001L9.99999 4.01563L3.72317 15.0001L16.2768 15.0001Z"
            fill="currentColor"
          />
        </g>
      ),
      viewBox: "0 0 20 20",
    },
    copy: {
      path: (
        <path
          fill="none"
          strokeWidth="2"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
        />
      ),
      viewBox: "0 0 24 24",
    },
    moon: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M7.44093 4.91804C6.94093 5.27204 6.48193 5.68204 6.06593 6.14604C3.21693 9.31704 3.30993 14.391 6.27293 17.456C7.83893 19.077 9.94293 19.981 12.1969 20C12.2219 20.001 12.2479 20.001 12.2739 20.001C14.4989 20.001 16.5879 19.138 18.1639 17.565C18.4919 17.238 18.7899 16.887 19.0569 16.513C15.9109 16.905 12.6859 15.851 10.3949 13.565C8.10493 11.279 7.04493 8.06104 7.44093 4.91804ZM12.2739 22.001C12.2419 22.001 12.2109 22.001 12.1789 22C9.38493 21.976 6.77593 20.856 4.83493 18.847C1.15793 15.042 1.04293 8.74504 4.57693 4.81004C5.67793 3.58304 7.02193 2.66004 8.57093 2.06704C8.93593 1.92504 9.35093 2.01304 9.62993 2.28904C9.90893 2.56404 10.0019 2.97704 9.86693 3.34504C8.74893 6.40004 9.51093 9.85604 11.8079 12.149C14.1059 14.442 17.5709 15.203 20.6359 14.087C21.0039 13.951 21.4179 14.047 21.6919 14.325C21.9659 14.606 22.0529 15.02 21.9119 15.385C21.3879 16.748 20.6019 17.958 19.5759 18.981C17.6229 20.931 15.0329 22.001 12.2739 22.001Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },
    sun: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 6C12.552 6 13 5.553 13 5V3C13 2.447 12.552 2 12 2C11.448 2 11 2.447 11 3V5C11 5.553 11.448 6 12 6ZM12 14C10.897 14 10 13.103 10 12C10 10.897 10.897 10 12 10C13.103 10 14 10.897 14 12C14 13.103 13.103 14 12 14ZM12 8C9.794 8 8 9.794 8 12C8 14.206 9.794 16 12 16C14.206 16 16 14.206 16 12C16 9.794 14.206 8 12 8ZM19 11H21C21.552 11 22 11.447 22 12C22 12.553 21.552 13 21 13H19C18.448 13 18 12.553 18 12C18 11.447 18.448 11 19 11ZM6 12C6 11.447 5.552 11 5 11H3C2.448 11 2 11.447 2 12C2 12.553 2.448 13 3 13H5C5.552 13 6 12.553 6 12ZM4.8067 5.0533C5.1907 4.6573 5.8237 4.6453 6.2207 5.0283L7.6597 6.4183C8.0567 6.8013 8.0677 7.4353 7.6837 7.8323C7.4877 8.0353 7.2267 8.1373 6.9647 8.1373C6.7147 8.1373 6.4647 8.0453 6.2697 7.8573L4.8307 6.4673C4.4337 6.0843 4.4227 5.4503 4.8067 5.0533ZM17.0352 8.1377C17.2852 8.1377 17.5352 8.0447 17.7302 7.8577L19.1692 6.4677C19.5662 6.0837 19.5772 5.4497 19.1932 5.0537C18.8102 4.6577 18.1782 4.6457 17.7792 5.0287L16.3402 6.4177C15.9432 6.8017 15.9322 7.4357 16.3162 7.8317C16.5122 8.0347 16.7732 8.1377 17.0352 8.1377ZM11 19C11 18.447 11.448 18 12 18C12.552 18 13 18.447 13 19V21C13 21.553 12.552 22 12 22C11.448 22 11 21.553 11 21V19ZM17.73 16.1426C17.333 15.7596 16.7 15.7716 16.316 16.1676C15.932 16.5646 15.943 17.1986 16.34 17.5816L17.779 18.9716C17.974 19.1596 18.224 19.2516 18.474 19.2516C18.736 19.2516 18.997 19.1496 19.193 18.9466C19.577 18.5496 19.566 17.9156 19.169 17.5326L17.73 16.1426ZM4.831 17.5326L6.27 16.1426C6.668 15.7596 7.301 15.7716 7.684 16.1676C8.068 16.5646 8.057 17.1986 7.66 17.5816L6.221 18.9716C6.026 19.1596 5.776 19.2516 5.526 19.2516C5.264 19.2516 5.003 19.1496 4.807 18.9466C4.423 18.5496 4.434 17.9156 4.831 17.5326Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },
    bug: {
      path: (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M7.72.22a.75.75 0 011.06 0l1.204 1.203A4.983 4.983 0 0112 1c.717 0 1.4.151 2.016.423L15.22.22a.75.75 0 011.06 1.06l-.971.972A4.988 4.988 0 0117 6v1.104a2.755 2.755 0 011.917 1.974l1.998-.999a.75.75 0 01.67 1.342L19 10.714V13.5l3.25.003a.75.75 0 110 1.5L19 15.001V16a7.02 7.02 0 01-.204 1.686.833.833 0 01.04.018l2.75 1.375a.75.75 0 11-.671 1.342l-2.638-1.319A7 7 0 0112 23a7 7 0 01-6.197-3.742l-2.758 1.181a.75.75 0 11-.59-1.378l2.795-1.199A7.007 7.007 0 015 16v-.996H1.75a.75.75 0 010-1.5H5v-2.79L2.415 9.42a.75.75 0 01.67-1.342l1.998.999A2.755 2.755 0 017 7.104V6a4.99 4.99 0 011.69-3.748l-.97-.972a.75.75 0 010-1.06zM8.5 7h7V6a3.5 3.5 0 10-7 0v1zm-2 3.266V9.75c0-.69.56-1.25 1.25-1.25h8.5c.69 0 1.25.56 1.25 1.25V16a5.5 5.5 0 01-11 0v-5.734z"
        />
      ),
      viewBox: "0 0 24 24",
    },
    telescope: {
      path: (
        <g>
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M.408 15.13a2 2 0 01.59-2.642L17.038 1.33a2 2 0 012.85.602l2.828 4.644a2 2 0 01-.851 2.847l-17.762 8.43a2 2 0 01-2.59-.807L.408 15.13zm5.263-4.066l7.842-5.455 2.857 4.76-8.712 4.135-1.987-3.44zm-1.235.86L1.854 13.72a.5.5 0 00-.147.66l1.105 1.915a.5.5 0 00.648.201l2.838-1.347-1.862-3.225zm13.295-2.2L14.747 4.75l3.148-2.19a.5.5 0 01.713.151l2.826 4.644a.5.5 0 01-.212.712l-3.49 1.656z"
          ></path>
          <path
            fill="currentColor"
            d="M17.155 22.87a.75.75 0 00.226-1.036l-4-6.239a.75.75 0 00-.941-.278l-2.75 1.25a.75.75 0 00-.318.274l-3.25 4.989a.75.75 0 001.256.819l3.131-4.806.51-.232v5.64a.75.75 0 101.5 0v-6.22l3.6 5.613a.75.75 0 001.036.226z"
          ></path>
        </g>
      ),
      viewBox: "0 0 24 24",
    },
    insights: {
      path: (
        <path
          fillRule="evenodd"
          fill="currentColor"
          d="M11.75 3.5a.75.75 0 01.75.75v15.5a.75.75 0 01-1.5 0V4.25a.75.75 0 01.75-.75zm6.5 3.625a.75.75 0 01.75.75V19.75a.75.75 0 01-1.5 0V7.875a.75.75 0 01.75-.75zM5.25 11a.75.75 0 01.75.75v8a.75.75 0 01-1.5 0v-8a.75.75 0 01.75-.75z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },
    versions: {
      path: (
        <path
          fillRule="evenodd"
          fill="currentColor"
          d="M10 22a2 2 0 01-2-2V4a2 2 0 012-2h11a2 2 0 012 2v16a2 2 0 01-2 2H10zm-.5-2a.5.5 0 00.5.5h11a.5.5 0 00.5-.5V4a.5.5 0 00-.5-.5H10a.5.5 0 00-.5.5v16zM6.17 4.165a.75.75 0 01-.335 1.006c-.228.114-.295.177-.315.201a.037.037 0 00-.008.016.387.387 0 00-.012.112v13c0 .07.008.102.012.112a.03.03 0 00.008.016c.02.024.087.087.315.201a.75.75 0 11-.67 1.342c-.272-.136-.58-.315-.81-.598C4.1 19.259 4 18.893 4 18.5v-13c0-.393.1-.759.355-1.073.23-.283.538-.462.81-.598a.75.75 0 011.006.336zM2.15 5.624a.75.75 0 01-.274 1.025c-.15.087-.257.17-.32.245C1.5 6.96 1.5 6.99 1.5 7v10c0 .01 0 .04.056.106.063.074.17.158.32.245a.75.75 0 11-.752 1.298C.73 18.421 0 17.907 0 17V7c0-.907.73-1.42 1.124-1.65a.75.75 0 011.025.274z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },
    house: {
      path: (
        <path
          fillRule="evenodd"
          fill="currentColor"
          d="M11.03 2.59a1.5 1.5 0 011.94 0l7.5 6.363a1.5 1.5 0 01.53 1.144V19.5a1.5 1.5 0 01-1.5 1.5h-5.75a.75.75 0 01-.75-.75V14h-2v6.25a.75.75 0 01-.75.75H4.5A1.5 1.5 0 013 19.5v-9.403c0-.44.194-.859.53-1.144l7.5-6.363zM12 3.734l-7.5 6.363V19.5h5v-6.25a.75.75 0 01.75-.75h3.5a.75.75 0 01.75.75v6.25h5v-9.403L12 3.734z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },
    search: {
      path: (
        <path
          fillRule="evenodd"
          fill="currentColor"
          d="M14.53 15.59a8.25 8.25 0 111.06-1.06l5.69 5.69a.75.75 0 11-1.06 1.06l-5.69-5.69zM2.5 9.25a6.75 6.75 0 1111.74 4.547.746.746 0 00-.443.442A6.75 6.75 0 012.5 9.25z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },
    arrowSwitch: {
      path: (
        <path
          fill="currentColor"
          d="M7.72 21.78a.75.75 0 001.06-1.06L5.56 17.5h14.69a.75.75 0 000-1.5H5.56l3.22-3.22a.75.75 0 10-1.06-1.06l-4.5 4.5a.75.75 0 000 1.06l4.5 4.5zm8.56-9.5a.75.75 0 11-1.06-1.06L18.44 8H3.75a.75.75 0 010-1.5h14.69l-3.22-3.22a.75.75 0 011.06-1.06l4.5 4.5a.75.75 0 010 1.06l-4.5 4.5z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },
    pin: {
      path: (
        <path
          fillRule="evenodd"
          fill="currentColor"
          d="M7.886 1.553a1.75 1.75 0 012.869.604l.633 1.629a5.666 5.666 0 003.725 3.395l3.959 1.131a1.75 1.75 0 01.757 2.92L16.06 15l5.594 5.595a.75.75 0 11-1.06 1.06L15 16.061l-3.768 3.768a1.75 1.75 0 01-2.92-.757l-1.131-3.96a5.667 5.667 0 00-3.395-3.724l-1.63-.633a1.75 1.75 0 01-.603-2.869l6.333-6.333zm6.589 12.912l-.005.005-.005.005-4.294 4.293a.25.25 0 01-.417-.108l-1.13-3.96A7.166 7.166 0 004.33 9.99L2.7 9.356a.25.25 0 01-.086-.41l6.333-6.332a.25.25 0 01.41.086l.633 1.63a7.167 7.167 0 004.71 4.293l3.96 1.131a.25.25 0 01.108.417l-4.293 4.294z"
        ></path>
      ),
      viewBox: "0 0 24 24",
    },

    calendar: {
      path: (
        <path
          d="M6.2403 0.78418C6.44452 0.78418 6.64037 0.865304 6.78477 1.00971C6.92918 1.15411 7.0103 1.34996 7.0103 1.55418V2.99408H15.279V1.56408C15.279 1.35986 15.3601 1.16401 15.5045 1.01961C15.6489 0.875204 15.8448 0.79408 16.049 0.79408C16.2532 0.79408 16.4491 0.875204 16.5935 1.01961C16.7379 1.16401 16.819 1.35986 16.819 1.56408V2.99408H19.8C20.3833 2.99408 20.9427 3.22571 21.3552 3.63806C21.7678 4.0504 21.9997 4.60969 22 5.19298V20.5853C21.9997 21.1686 21.7678 21.7279 21.3552 22.1402C20.9427 22.5525 20.3833 22.7842 19.8 22.7842H2.2C1.61671 22.7842 1.0573 22.5525 0.644754 22.1402C0.232205 21.7279 0.000291643 21.1686 0 20.5853L0 5.19298C0.000291643 4.60969 0.232205 4.0504 0.644754 3.63806C1.0573 3.22571 1.61671 2.99408 2.2 2.99408H5.4703V1.55308C5.47059 1.34905 5.55185 1.15348 5.69622 1.00932C5.84059 0.865153 6.03627 0.784179 6.2403 0.78418V0.78418ZM1.54 9.30038V20.5853C1.54 20.672 1.55707 20.7578 1.59024 20.8379C1.62341 20.9179 1.67202 20.9907 1.73331 21.052C1.7946 21.1133 1.86735 21.1619 1.94743 21.195C2.0275 21.2282 2.11333 21.2453 2.2 21.2453H19.8C19.8867 21.2453 19.9725 21.2282 20.0526 21.195C20.1326 21.1619 20.2054 21.1133 20.2667 21.052C20.328 20.9907 20.3766 20.9179 20.4098 20.8379C20.4429 20.7578 20.46 20.672 20.46 20.5853V9.31578L1.54 9.30038ZM7.3337 16.8651V18.6977H5.5V16.8651H7.3337ZM11.9163 16.8651V18.6977H10.0837V16.8651H11.9163ZM16.5 16.8651V18.6977H14.6663V16.8651H16.5ZM7.3337 12.4904V14.323H5.5V12.4904H7.3337ZM11.9163 12.4904V14.323H10.0837V12.4904H11.9163ZM16.5 12.4904V14.323H14.6663V12.4904H16.5ZM5.4703 4.53298H2.2C2.11333 4.53298 2.0275 4.55005 1.94743 4.58322C1.86735 4.61639 1.7946 4.665 1.73331 4.72629C1.67202 4.78758 1.62341 4.86033 1.59024 4.94041C1.55707 5.02048 1.54 5.10631 1.54 5.19298V7.76148L20.46 7.77688V5.19298C20.46 5.10631 20.4429 5.02048 20.4098 4.94041C20.3766 4.86033 20.328 4.78758 20.2667 4.72629C20.2054 4.665 20.1326 4.61639 20.0526 4.58322C19.9725 4.55005 19.8867 4.53298 19.8 4.53298H16.819V5.55488C16.819 5.7591 16.7379 5.95495 16.5935 6.09935C16.4491 6.24376 16.2532 6.32488 16.049 6.32488C15.8448 6.32488 15.6489 6.24376 15.5045 6.09935C15.3601 5.95495 15.279 5.7591 15.279 5.55488V4.53298H7.0103V5.54498C7.0103 5.7492 6.92918 5.94505 6.78477 6.08945C6.64037 6.23385 6.44452 6.31498 6.2403 6.31498C6.03608 6.31498 5.84023 6.23385 5.69583 6.08945C5.55142 5.94505 5.4703 5.7492 5.4703 5.54498V4.53298Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 22 23",
    },

    threeDots: {
      path: (
        <svg width="14" height="3" viewBox="0 0 14 3" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="2" cy="1.5" r="1.5" fill="currentColor" />
          <circle cx="7" cy="1.5" r="1.5" fill="currentColor" />
          <circle cx="12" cy="1.5" r="1.5" fill="currentColor" />
        </svg>
      ),
      viewBox: "0 0 14 3",
    },

    tada: {
      path: (
        <path
          d="M11.8198 0.328125L10.8298 1.31812L12.2965 2.78479C12.4982 3.01396 12.599 3.27979 12.599 3.58229C12.599 3.88479 12.4982 4.16896 12.2965 4.37063L9.04232 7.67979L9.95898 8.66979L13.2865 5.36062C13.7723 4.81979 14.0107 4.22396 14.0107 3.58229C14.0107 2.94062 13.7723 2.33562 13.2865 1.79479L11.8198 0.328125ZM8.17148 2.17979L7.18148 3.16979L7.74065 3.68313C7.94232 3.88479 8.04315 4.15979 8.04315 4.49896C8.04315 4.83813 7.94232 5.11312 7.74065 5.31479L7.18148 5.82812L8.17148 6.81813L8.68482 6.25896C9.17065 5.71813 9.41815 5.13146 9.41815 4.49896C9.41815 3.83896 9.17065 3.24313 8.68482 2.69313L8.17148 2.17979ZM17.7507 3.63729C17.1182 3.63729 16.5315 3.88479 15.9907 4.37063L10.8298 9.54063L11.8198 10.4573L16.9348 5.36062C17.164 5.13146 17.439 5.01229 17.7507 5.01229C18.0623 5.01229 18.3373 5.13146 18.5665 5.36062L19.1257 5.91979L20.0698 4.92979L19.5565 4.37063C19.0157 3.88479 18.4107 3.63729 17.7507 3.63729ZM4.91732 6.33229L0.333984 19.1656L13.1673 14.5823L4.91732 6.33229ZM15.9173 9.13729C15.2757 9.13729 14.689 9.38479 14.139 9.87063L12.6815 11.3281L13.6715 12.3181L15.129 10.8606C15.3582 10.6315 15.6148 10.5123 15.9173 10.5123C16.2198 10.5123 16.4948 10.6315 16.724 10.8606L18.209 12.3181L19.1715 11.374L17.7048 9.87063C17.164 9.38479 16.559 9.13729 15.9173 9.13729Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 21 20",
    },

    clock: {
      path: (
        <>
          <path
            d="M11.668 4.10156H10.293V11.7548L15.2607 14.1158L15.851 12.8739L11.668 10.8859V4.10156Z"
            fill="currentColor"
          />
          <path
            d="M11 0.6875C5.30458 0.6875 0.6875 5.30458 0.6875 11C0.6875 16.6954 5.30458 21.3125 11 21.3125C16.6954 21.3125 21.3125 16.6954 21.3125 11C21.3125 5.30458 16.6954 0.6875 11 0.6875ZM11 19.9375C6.06396 19.9375 2.0625 15.936 2.0625 11C2.0625 6.06396 6.06396 2.0625 11 2.0625C15.936 2.0625 19.9375 6.06396 19.9375 11C19.9375 15.936 15.936 19.9375 11 19.9375Z"
            fill="currentColor"
          />
        </>
      ),
      viewBox: "0 0 22 22",
    },
    personAdd: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10 5C11.103 5 12 5.897 12 7C12 8.103 11.103 9 10 9C8.897 9 8 8.103 8 7C8 5.897 8.897 5 10 5ZM10 11C12.206 11 14 9.206 14 7C14 4.794 12.206 3 10 3C7.794 3 6 4.794 6 7C6 9.206 7.794 11 10 11ZM10 13C6.141 13 3 16.14 3 20C3 20.552 3.447 21 4 21C4.553 21 5 20.552 5 20C5 17.243 7.243 15 10 15C12.757 15 15 17.243 15 20C15 20.552 15.447 21 16 21C16.553 21 17 20.552 17 20C17 16.14 13.859 13 10 13ZM20 6H21C21.55 6 22 6.45 22 7C22 7.55 21.55 8 21 8H20V9C20 9.55 19.55 10 19 10C18.45 10 18 9.55 18 9V8H17C16.45 8 16 7.55 16 7C16 6.45 16.45 6 17 6H18V5C18 4.45 18.45 4 19 4C19.55 4 20 4.45 20 5V6Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },

    externalLink: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M19 18V12C19 11.448 19.447 11 20 11C20.553 11 21 11.448 21 12V18C21 19.654 19.654 21 18 21H6C4.346 21 3 19.654 3 18V6C3 4.346 4.346 3 6 3H12C12.553 3 13 3.448 13 4C13 4.552 12.553 5 12 5H6C5.448 5 5 5.449 5 6V18C5 18.551 5.448 19 6 19H18C18.552 19 19 18.551 19 18ZM17.5781 5.008L15.9951 5C15.4421 4.997 14.9971 4.547 15.0001 3.995C15.0031 3.444 15.4501 3 16.0001 3H16.0051L20.0021 3.02C20.5521 3.023 20.9971 3.469 20.9971 4.019L21.0001 7.999C21.0001 8.552 20.5531 9 20.0011 9H20.0001C19.4481 9 19.0001 8.553 19.0001 8.001L18.9991 6.415L12.7071 12.707C12.5121 12.902 12.2561 13 12.0001 13C11.7441 13 11.4881 12.902 11.2931 12.707C10.9021 12.316 10.9021 11.684 11.2931 11.293L17.5781 5.008Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },

    questionMark: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 4C14.757 4 17 6.243 17 9C17 11.414 15.279 13.435 13 13.898V15C13 15.553 12.553 16 12 16C11.447 16 11 15.553 11 15V13C11 12.447 11.447 12 12 12C13.654 12 15 10.654 15 9C15 7.346 13.654 6 12 6C10.346 6 9 7.346 9 9C9 9.553 8.553 10 8 10C7.447 10 7 9.553 7 9C7 6.243 9.243 4 12 4ZM11 19C11 18.447 11.447 18 12 18C12.553 18 13 18.447 13 19C13 19.553 12.553 20 12 20C11.447 20 11 19.553 11 19Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },
    googleCalendar: {
      path: (
        <>
          <path fill="#fff" d="M244 56h-40v40h40V56z" />
          <path fill="#EA4335" d="M244 114l18-18h-18v18z" />
          <path fill="#FBBC04" d="M262 56h-18v40h18V56z" />
          <path fill="#34A853" d="M244 96h-40v18h40V96z" />
          <path fill="#188038" d="M186 96v12c0 3.315 2.685 6 6 6h12V96h-18z" />
          <path fill="#1967D2" d="M262 56V44c0-3.315-2.685-6-6-6h-12v18h18z" />
          <path fill="#4285F4" d="M244 38h-52c-3.315 0 -6 2.685-6 6v52h18V56h40V38z" />
          <path
            fill="#4285F4"
            d="M212.205 87.03c-1.495-1.01-2.53-2.485-3.095-4.435l3.47-1.43c.315 1.2.865 2.13 1.65 2.79.78.66 1.73.985 2.84.985 1.135 0 2.11-.345 2.925-1.035s1.225-1.57 1.225-2.635c0-1.09-.43-1.98-1.29-2.67-.86-.69-1.94-1.035-3.23-1.035h-2.005V74.13h1.8c1.11 0 2.045-.3 2.805-.9.76-.6 1.14-1.42 1.14-2.465 0 -.93-.34-1.67-1.02-2.225-.68-.555-1.54-.835-2.585-.835-1.02 0 -1.83.27-2.43.815a4.784 4.784 0 0 0 -1.31 2.005l-3.435-1.43c.455-1.29 1.29-2.43 2.515-3.415 1.225-.985 2.79-1.48 4.69-1.48 1.405 0 2.67.27 3.79.815 1.12.545 2 1.3 2.635 2.26.635.965.95 2.045.95 3.245 0 1.225-.295 2.26-.885 3.11-.59.85-1.315 1.5-2.175 1.955v.205a6.605 6.605 0 0 1 2.79 2.175c.725.975 1.09 2.14 1.09 3.5 0 1.36-.345 2.575-1.035 3.64s-1.645 1.905-2.855 2.515c-1.215.61-2.58.92-4.095.92-1.755.005-3.375-.5-4.87-1.51zM233.52 69.81l-3.81 2.755-1.905-2.89 6.835-4.93h2.62V88h-3.74V69.81z"
          />
        </>
      ),
      viewBox: "186 38 76 76",
    },
    rlv: {
      path: (
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22" fill="none">
          <path
            d="M10.9991 1.00005C8.71212 1.00005 6.49492 1.78709 4.72163 3.21818L4.71745 1.24961C4.7171 1.11167 4.60514 1.00006 4.46736 1.00006H4.46684C4.32872 1.00023 4.21711 1.11254 4.21729 1.25049L4.22269 3.75163C4.22287 3.88939 4.33448 4.00083 4.47225 4.00118L6.96383 4.00659H6.96435C7.10212 4.00659 7.21409 3.89497 7.21444 3.75703C7.21461 3.61909 7.103 3.50677 6.96488 3.5066L5.16426 3.50276C6.82639 2.20842 8.88184 1.50004 10.9989 1.50004C16.2375 1.50004 20.4993 5.76188 20.4993 11.0005C20.4993 12.9043 19.9383 14.741 18.8769 16.3123C18.7997 16.4265 18.8297 16.5821 18.9442 16.6595C18.9871 16.6883 19.0358 16.7022 19.0839 16.7022C19.1643 16.7022 19.243 16.6637 19.2913 16.5922C20.4086 14.9381 20.9993 13.0046 20.9993 11.0004C20.9993 5.48636 16.5134 1 10.9989 1L10.9991 1.00005Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="0.4"
          />
          <path
            d="M3.05506 5.34027C2.94049 5.26336 2.78545 5.29318 2.70802 5.40759C1.5907 7.06172 1 8.9952 1 10.9993C1 16.5134 5.48591 20.9998 11.0004 20.9998C13.286 20.9998 15.4913 20.2202 17.2628 18.796L17.2666 20.7502C17.2668 20.8882 17.3787 20.9998 17.5165 20.9998H17.517C17.6552 20.9996 17.7668 20.8875 17.7666 20.7493L17.7615 18.2428C17.7614 18.1048 17.6494 17.9932 17.5114 17.9932H15.0194C14.8813 17.9932 14.7693 18.105 14.7693 18.2433C14.7693 18.3814 14.8813 18.4934 15.0194 18.4934H16.8364C15.1732 19.7898 13.1239 20.4998 11.0004 20.4998C5.76178 20.4998 1.49999 16.2379 1.49999 10.9993C1.49999 9.09546 2.061 7.25877 3.12238 5.6875C3.19964 5.5731 3.16964 5.41771 3.05507 5.34028L3.05506 5.34027Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="0.4"
          />
          <path
            d="M5.53895 16.462C5.58779 16.5107 5.65161 16.5351 5.71544 16.5351C5.77962 16.5351 5.84362 16.5107 5.89245 16.4617L7.18103 15.1691C8.14473 16.0484 9.38345 16.5351 10.7033 16.5351C12.1342 16.5351 13.483 15.9725 14.501 14.9511C15.6998 13.7485 16.3756 11.8417 16.509 9.28393C16.6072 7.39925 16.3648 5.88413 16.3543 5.82047C16.3367 5.71287 16.2511 5.62881 16.1431 5.61312C15.8845 5.57632 9.77323 4.7354 7.04409 7.47338C5.02182 9.50177 4.94873 12.741 6.82837 14.8148L5.53853 16.1086C5.4407 16.2064 5.44105 16.3646 5.53888 16.4621L5.53895 16.462ZM7.39801 7.8264C8.93928 6.28039 11.7596 5.9719 13.7657 5.9719C14.7527 5.9719 15.5433 6.04689 15.8865 6.0856C16.021 7.11699 16.5412 12.1966 14.1467 14.598C13.223 15.5248 11.9999 16.0351 10.703 16.0351C9.51658 16.0351 8.40287 15.6006 7.53373 14.815L9.08585 13.258H12.8345C12.9726 13.258 13.0845 13.1462 13.0845 13.0079C13.0845 12.8698 12.9726 12.7578 12.8345 12.7578L9.58426 12.7582L11.5719 10.7645H13.4947C13.6328 10.7645 13.7448 10.6528 13.7448 10.5145C13.7448 10.3763 13.6328 10.2644 13.4947 10.2644H12.0704L13.6119 8.71819C13.7094 8.62036 13.7092 8.46201 13.6114 8.36469C13.5135 8.26703 13.3552 8.26703 13.2579 8.36522L11.726 9.90198V8.48937C11.726 8.35125 11.6141 8.23929 11.4759 8.23929C11.3378 8.23929 11.2259 8.35108 11.2259 8.48937V10.4037L9.23202 12.4038V9.14373C9.23202 9.00561 9.12006 8.89365 8.98194 8.89365C8.84381 8.89365 8.73185 9.00544 8.73185 9.14373V12.9051L7.18116 14.4607C5.49672 12.5817 5.57029 9.65956 7.39794 7.82644L7.39801 7.8264Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="0.4"
          />
        </svg>
      ),
      viewBox: "0 0 22 22",
    },
    gear: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M4.40262 11.622C5.51862 12.005 6.40762 12.939 6.77962 14.123L6.81962 14.243C7.24562 15.499 7.07262 16.851 6.35862 17.865C6.22862 18.049 6.25762 18.269 6.39462 18.373L8.46662 19.947C8.53962 20.002 8.61062 20.002 8.65462 19.997C8.70462 19.989 8.77762 19.962 8.83662 19.878L9.06762 19.55C9.75662 18.573 10.8666 17.97 12.0386 17.936C13.3546 17.909 14.5366 18.512 15.2726 19.575L15.3906 19.746C15.4496 19.83 15.5216 19.858 15.5726 19.866C15.6166 19.875 15.6886 19.872 15.7606 19.816L17.8216 18.261C17.9656 18.153 17.9976 17.922 17.8906 17.767L17.6306 17.392C16.9606 16.424 16.7616 15.168 17.0986 14.033C17.4646 12.797 18.3956 11.819 19.5906 11.419L19.7916 11.351C19.9526 11.298 20.0396 11.098 19.9826 10.914L19.1956 8.393C19.1586 8.275 19.0826 8.222 19.0406 8.2C18.9806 8.169 18.9156 8.164 18.8536 8.185L18.5136 8.298C17.3506 8.685 16.0676 8.475 15.0826 7.734L14.9746 7.653C14.0386 6.949 13.4816 5.814 13.4856 4.618L13.4876 4.338C13.4876 4.205 13.4246 4.122 13.3866 4.084C13.3506 4.047 13.2896 4.003 13.2036 4.003L10.6566 4C10.5006 4 10.3736 4.149 10.3726 4.333L10.3716 4.575C10.3666 5.79 9.79762 6.946 8.84962 7.669L8.72062 7.767C7.67762 8.56 6.31762 8.784 5.08562 8.364C5.03862 8.348 4.99462 8.351 4.95262 8.373C4.92062 8.389 4.86262 8.43 4.83462 8.521L4.01762 11.117C3.95862 11.306 4.05562 11.503 4.23862 11.566L4.40262 11.622ZM8.61362 22C8.12762 22 7.65562 21.842 7.25762 21.539L5.18562 19.966C4.19562 19.216 3.97662 17.773 4.69662 16.75C5.07062 16.22 5.14762 15.539 4.92762 14.893L4.87262 14.725C4.68962 14.143 4.27162 13.691 3.75462 13.514H3.75362L3.59062 13.457C2.37262 13.04 1.72262 11.749 2.10962 10.517L2.92562 7.922C3.11062 7.335 3.50962 6.861 4.04962 6.588C4.57762 6.322 5.17462 6.281 5.73262 6.472C6.33162 6.676 6.99662 6.565 7.50962 6.175L7.63862 6.077C8.09462 5.729 8.36962 5.164 8.37162 4.567L8.37262 4.326C8.37762 3.042 9.40262 2 10.6556 2H10.6596L13.2066 2.003C13.8086 2.004 14.3766 2.242 14.8046 2.673C15.2476 3.118 15.4896 3.713 15.4876 4.348L15.4856 4.627C15.4836 5.193 15.7426 5.728 16.1796 6.056L16.2866 6.137C16.7456 6.482 17.3436 6.581 17.8806 6.401L18.2196 6.288C18.7966 6.096 19.4106 6.143 19.9516 6.42C20.5066 6.704 20.9166 7.193 21.1046 7.798L21.8916 10.319C22.2716 11.537 21.6136 12.851 20.4266 13.248L20.2256 13.315C19.6496 13.509 19.1966 13.989 19.0156 14.601C18.8496 15.162 18.9456 15.779 19.2746 16.253L19.5346 16.628C20.2486 17.66 20.0206 19.108 19.0266 19.857L16.9656 21.413C16.4706 21.787 15.8636 21.938 15.2546 21.841C14.6406 21.742 14.1046 21.402 13.7456 20.884L13.6276 20.712C13.2776 20.208 12.7176 19.902 12.1306 19.935C11.5426 19.951 11.0346 20.23 10.7026 20.702L10.4716 21.03C10.1096 21.543 9.57262 21.878 8.96162 21.974C8.84462 21.992 8.72862 22 8.61362 22ZM11.9998 10.4999C11.1728 10.4999 10.4998 11.1729 10.4998 11.9999C10.4998 12.8269 11.1728 13.4999 11.9998 13.4999C12.8268 13.4999 13.4998 12.8269 13.4998 11.9999C13.4998 11.1729 12.8268 10.4999 11.9998 10.4999ZM11.9998 15.4999C10.0698 15.4999 8.49982 13.9299 8.49982 11.9999C8.49982 10.0699 10.0698 8.4999 11.9998 8.4999C13.9298 8.4999 15.4998 10.0699 15.4998 11.9999C15.4998 13.9299 13.9298 15.4999 11.9998 15.4999Z"
          fill="currentColor"
        />
      ),
      viewBox: "0 0 24 24",
    },

    check: {
      path: (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
          clipRule="evenodd"
        />
      ),
      viewBox: "0 0 20 20",
    },

    circleCheck: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10.1624 5.12023L7.13516 9.09543L5.82876 7.42663C5.55676 7.07783 5.05276 7.01703 4.70556 7.28983C4.35756 7.56183 4.29596 8.06503 4.56876 8.41223L6.51356 10.8978C6.66556 11.0914 6.89756 11.2042 7.14396 11.2042H7.14956C7.39676 11.2034 7.63036 11.0866 7.77996 10.889L11.4352 6.08903C11.7032 5.73703 11.6352 5.23623 11.2832 4.96823C10.9304 4.70023 10.4296 4.76903 10.1624 5.12023ZM8.00156 14.4172C4.47276 14.4172 1.60156 11.546 1.60156 8.01719C1.60156 4.48839 4.47276 1.61719 8.00156 1.61719C11.5304 1.61719 14.4016 4.48839 14.4016 8.01719C14.4016 11.546 11.5304 14.4172 8.00156 14.4172ZM8 0.0078125C3.5816 0.0078125 0 3.59021 0 8.00781C0 12.4254 3.5816 16.0078 8 16.0078C12.4184 16.0078 16 12.4254 16 8.00781C16 3.59021 12.4184 0.0078125 8 0.0078125Z"
          fill="#13DA9E"
        />
      ),
      viewBox: "0 0 16 17",
    },

    triangleBang: {
      path: (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M7.33333 5.00001C7.33333 4.63201 7.632 4.33334 8 4.33334C8.368 4.33334 8.66667 4.63201 8.66667 5.00001V7.66668C8.66667 8.03468 8.368 8.33334 8 8.33334C7.632 8.33334 7.33333 8.03468 7.33333 7.66668V5.00001ZM7.33333 9.66668C7.33333 9.29868 7.632 9.00001 8 9.00001C8.368 9.00001 8.66667 9.29868 8.66667 9.66668C8.66667 10.0347 8.368 10.3333 8 10.3333C7.632 10.3333 7.33333 10.0347 7.33333 9.66668ZM13.9098 11.2353C13.7571 11.5053 13.4598 11.6667 13.1145 11.6667H2.88513C2.5398 11.6667 2.24247 11.5053 2.09047 11.2353C2.01847 11.1087 1.9238 10.8507 2.1018 10.5573L7.2158 2.07868C7.52713 1.56268 8.47247 1.56268 8.7838 2.07868L13.8985 10.5573C14.0758 10.8507 13.9818 11.1087 13.9098 11.2353M15.0405 9.86868L9.9258 1.38934C9.52647 0.72801 8.80647 0.333344 7.9998 0.333344C7.19313 0.333344 6.47313 0.72801 6.07447 1.38934L0.959799 9.86868C0.580466 10.4973 0.569133 11.2533 0.929133 11.8907C1.31513 12.5753 2.06513 13 2.88513 13H13.1145C13.9351 13 14.6845 12.5753 15.0711 11.8907C15.4311 11.2533 15.4198 10.4973 15.0405 9.86868"
          fill="#FF6B00"
        />
      ),
      viewBox: "0 0 16 13",
    },
  },
};

export default theme;
