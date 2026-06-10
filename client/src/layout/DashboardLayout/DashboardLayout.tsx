import { Button, Flex, Layout, Menu } from "antd";
import { useState } from "react";
import {
  TbLayoutSidebarLeftCollapse,
  TbLayoutSidebarLeftExpand,
  TbMail,
  TbUsers,
  TbActivity,
  TbEdit,
} from "react-icons/tb";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { PROJECT_INFO } from "utils/constants";
import { toTitleCase } from "utils/functions";
import { storedTokens } from "utils/storedTokens";
import { openCompose } from "store/composeSlice";
import type { AppDispatch } from "store";
import ComposeModal from "components/Compose/ComposeModal";

function parseBoolean(str: string) {
  return str.toLowerCase() === "true";
}

function DashboardLayout() {
  const { pathname } = useLocation();
  const dispatch = useDispatch<AppDispatch>();

  const [sidebarClosed, setSidebarClosed] = useState(
    parseBoolean(storedTokens.sidebarClosed.getToken() ?? "false")
  );

  function handleSidebarClose(collapse: boolean) {
    storedTokens.sidebarClosed.setToken(String(collapse));
    setSidebarClosed(collapse);
  }

  // Highlight the correct menu item
  const selectedKey = "/" + pathname.split("/").slice(1, 3).join("/");

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider
        collapsible
        theme="light"
        collapsedWidth={50}
        collapsed={sidebarClosed}
        onCollapse={handleSidebarClose}
        trigger={
          sidebarClosed ? (
            <TbLayoutSidebarLeftExpand className="anticon" />
          ) : (
            <TbLayoutSidebarLeftCollapse className="anticon" />
          )
        }
        style={{
          overflow: "auto",
          height: "100vh",
          position: "fixed",
          insetInlineStart: 0,
          top: 0,
          bottom: 0,
          scrollbarWidth: "thin",
          scrollbarColor: "unset",
        }}
      >
        <Menu
          theme="light"
          selectedKeys={[selectedKey]}
        >
          {/* Logo */}
          <Flex
            justify="center"
            align="center"
            gap={8}
            style={{ margin: "24px 12px 16px" }}
          >
            <img
              style={{ height: 20, width: 20 }}
              src={PROJECT_INFO.logo}
              alt="Logo"
            />
            {sidebarClosed ? null : <span>{PROJECT_INFO.name}</span>}
          </Flex>

          {/* Compose Button */}
          <Flex
            justify="center"
            style={{ padding: "8px 12px 16px" }}
          >
            <Button
              type="primary"
              icon={<TbEdit />}
              onClick={() => dispatch(openCompose())}
              style={{ width: sidebarClosed ? 32 : "100%" }}
            >
              {sidebarClosed ? null : "Compose"}
            </Button>
          </Flex>

          {/* Mails */}
          <Menu.Item key="/dashboard/mails" icon={<TbMail />}>
            <span>Mails</span>
            <Link to="/dashboard/mails" />
          </Menu.Item>

          {/* Profiles */}
          <Menu.Item key="/dashboard/profiles" icon={<TbUsers />}>
            <span>Profiles</span>
            <Link to="/dashboard/profiles" />
          </Menu.Item>

          {/* Activities */}
          <Menu.Item key="/dashboard/activities" icon={<TbActivity />}>
            <span>Activities</span>
            <Link to="/dashboard/activities" />
          </Menu.Item>
        </Menu>
      </Layout.Sider>

      <Layout style={{ marginLeft: sidebarClosed ? 50 : 200 }}>
        <Layout.Header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 1,
            width: "100%",
            display: "flex",
            alignItems: "center",
            paddingInline: 24,
          }}
        >
          {toTitleCase(pathname.split("/")?.slice(-1)[0])}
        </Layout.Header>

        <Layout.Content style={{ overflow: "auto" }}>
          <Outlet />
        </Layout.Content>
      </Layout>

      {/* Global Compose Modal — lives here so it's available on all pages */}
      <ComposeModal />
    </Layout>
  );
}

export default DashboardLayout;