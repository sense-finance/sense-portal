import { render } from "@testing-library/react";
import { ThemeProvider } from "theme-ui";
import { Global } from "@emotion/react";
import theme from "../lib/theme";

function AllTheProviders({ children }) {
  return (
    <ThemeProvider theme={theme}>
      <Global
        styles={{
          "*": {
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
            textRendering: "optimizeLegibility",
            boxSizing: "border-box",
          },
          body: {
            margin: 0,
          },
          img: {
            maxWidth: "100%",
          },
        }}
      />
      {children}
    </ThemeProvider>
  );
}

function customRender(ui, options) {
  return render(ui, { wrapper: AllTheProviders, ...options });
}

// re-export everything
export * from "@testing-library/react";

// override render method
export { customRender as render };
