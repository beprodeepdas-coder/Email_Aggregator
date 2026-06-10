import typography from "@tailwindcss/typography";

const round = (num) =>
  num
    .toFixed(7)
    .replace(/(\.[0-9]+?)0+$/, "$1")
    .replace(/\.0$/, "");
const em = (px, base) => `${round(px / base)}em`;
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "selector",
  theme: {
    extend: {
      colors: {
        brand: {
          500: "#6f4fef",
        },
      },
      typography: {
        sm: {
          css: [
            {
              hr: {
                borderStyle: "solid",
              },
              table: {
                borderCollapse: "collapse",
              },
              "thead, thead th, tbody tr, tbody td": {
                borderStyle: "solid",
                borderWidth: "1px",
                borderColor: "var(--tw-prose-td-borders)",
              },
              // "thead th": {
              //   borderStyle: "solid",
              //   borderWidth: "1px",
              //   borderColor: "var(--tw-prose-td-borders)",
              // },
              // "tbody tr": {
              //   borderStyle: "solid",
              //   borderWidth: "1px",
              //   borderColor: "var(--tw-prose-td-borders)",
              // },
              // "tbody td": {
              //   borderStyle: "solid",
              //   borderWidth: "1px",
              //   borderColor: "var(--tw-prose-td-borders)",
              // },
              "thead th": {
                paddingTop: em(8, 12),
              },
              "thead th:first-child, tbody td:first-child, tfoot td:first-child": {
                paddingInlineStart: em(12, 12),
              },
              "thead th:last-child, tbody td:last-child, tfoot td:last-child": {
                paddingInlineEnd: em(12, 12),
              },
            },
          ],
        },
      },
    },
  },
  plugins: [typography],
  corePlugins: {
    preflight: false,
  },
};
