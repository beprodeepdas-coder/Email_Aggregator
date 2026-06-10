import { ReactNode } from "react";

// import styles from "./EntryLayout.module.scss";
import { Flex, Layout, Segmented } from "antd";
import Logo from "components/Logo";
import { TbDeviceDesktop, TbMoon, TbSun } from "react-icons/tb";
import { useAppDispatch, useAppSelector } from "store";
import { setTheme } from "store/themeSlice";

function EntryLayout({ children }: { children: ReactNode }) {
  const theme = useAppSelector((state) => state.theme);
  const dispatch = useAppDispatch();
  console.log(theme);

  return (
    <Layout>
      <Layout.Content
        className="bg-gray-50 dark:bg-gray-950 min-h-screen"
        // style={{ minHeight: "100vh", background: "" }}
      >
        <Flex justify="center" align="center" vertical gap={24} style={{ height: "80vh" }}>
          <div
            className="border bg-violet-50 border-brand-500/20 shadow-lg shadow-brand-500/20 rounded-2xl"
            style={{ width: "80%", maxWidth: "500px" }}
          >
            <Flex justify="center" align="center" className="my-8">
              <Logo />
            </Flex>
            {/* <Divider /> */}
            <div className="rounded-2xl bg-white p-6">{children}</div>
          </div>
        </Flex>
        <Segmented<"system" | "light" | "dark">
          value={theme.theme}
          options={[
            { value: "system", icon: <TbDeviceDesktop /> },
            { value: "light", icon: <TbSun /> },
            { value: "dark", icon: <TbMoon /> },
          ]}
          onChange={(value) => {
            dispatch(setTheme(value));
          }}
        />
      </Layout.Content>
    </Layout>
  );
}

export default EntryLayout;
