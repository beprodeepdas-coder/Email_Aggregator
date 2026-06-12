import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ConfigProvider, theme as antTheme } from "antd";
import { ReactElement } from "react";
import { IconContext } from "react-icons/lib";

import { PROJECT_INFO } from "utils/constants";
import { queryClient } from "utils/queryClient";

function AppRoutes({ children }: { children: ReactElement }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ReactQueryDevtools initialIsOpen={false} />
      <IconContext.Provider value={{ style: { verticalAlign: "middle" } }}>
        <ConfigProvider
          theme={{
            algorithm: antTheme.darkAlgorithm,
            token: {
              colorPrimary: "#6366f1",       // indigo-500 — matches your existing button color
              colorLink: "#818cf8",           // indigo-400
              borderRadius: 6,
              borderRadiusLG: 10,
              fontFamily: "'Inter', sans-serif",
              fontSizeSM: 13,
              lineHeight: 1.4,

              // Dark surface tokens — let darkAlgorithm drive, only override where needed
              colorBgBase: "#0f172a",         // slate-900
              colorBgContainer: "#1e293b",    // slate-800
              colorBgElevated: "#1e293b",
              colorBgLayout: "#0f172a",

              colorBorder: "#334155",         // slate-700
              colorBorderSecondary: "#1e293b",

              colorTextBase: "#f1f5f9",       // slate-100
              colorTextSecondary: "#94a3b8",  // slate-400
              colorTextTertiary: "#64748b",   // slate-500
              colorTextPlaceholder: "#475569",

              colorInfo: "#3b82f6",
              colorSuccess: "#22c55e",
              colorWarning: "#facc15",
              colorError: "#f87171",

              colorBgMask: "rgba(0,0,0,0.6)",
            },
            components: {
              Layout: {
                headerBg: "#1e293b",
                siderBg: "#1e293b",
                bodyBg: "#0f172a",
                triggerBg: "#334155",
                headerHeight: PROJECT_INFO.layout.headerHeight,
              },
              Menu: {
                darkItemBg: "#1e293b",
                itemBg: "#1e293b",
                itemSelectedBg: "#312e81",    // indigo-900
                itemSelectedColor: "#a5b4fc", // indigo-300
                itemHoverBg: "#273548",
                itemBorderRadius: 6,
              },
              Button: {
                fontWeight: 500,
                controlHeight: 36,
                paddingInline: 16,
                contentLineHeight: 1.5,
                defaultBorderColor: "#334155",
              },
              Input: {
                controlHeight: 36,
                colorBgContainer: "#0f172a",
                colorBorder: "#334155",
                activeBorderColor: "#6366f1",
                hoverBorderColor: "#4f46e5",
              },
              Form: {
                controlHeight: 36,
                labelFontSize: 13,
                labelColor: "#94a3b8",
              },
              Typography: {
                colorTextHeading: "#f1f5f9",
                colorText: "#cbd5e1",
                colorTextDescription: "#64748b",
              },
              Card: {
                colorBgContainer: "#1e293b",
                colorBorderSecondary: "#334155",
              },
              Divider: {
                colorSplit: "#334155",
              },
              Select: { controlHeight: 36 },
              Checkbox: { colorBorder: "#334155" },
              Segmented: { trackBg: "#334155" },
            },
            cssVar: true,
            hashed: false,
          }}
        >
          {children}
        </ConfigProvider>
      </IconContext.Provider>
    </QueryClientProvider>
  );
}

export default AppRoutes;