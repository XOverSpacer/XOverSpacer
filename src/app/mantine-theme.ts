import { createTheme } from "@mantine/core";

const fontFamily = "Rubik, Arial, sans-serif";

const theme = createTheme({
  fontFamily,
  headings: { fontFamily },
  colors: {
    brand: [
      "#eff5ff",
      "#d8e7fd",
      "#b8d1f7",
      "#8cb4ee",
      "#6498e4",
      "#457dd5",
      "#3267c2",
      "#2454a5",
      "#1d468c",
      "#183971",
    ],
  },
  primaryColor: "brand",
  primaryShade: { light: 7, dark: 6 },
});

export default theme;
