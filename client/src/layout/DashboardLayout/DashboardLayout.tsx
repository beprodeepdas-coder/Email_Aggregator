import { Button, Flex, Layout, Menu, Typography, Avatar, Input } from "antd";
import { useState, useEffect, useRef } from "react";
import { SearchOutlined } from "@ant-design/icons";
import {
  TbLayoutSidebarLeftCollapse,
  TbLayoutSidebarLeftExpand,
  TbMail,
  TbUsers,
  TbActivity,
  TbEdit,
} from "react-icons/tb";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { PROJECT_INFO } from "utils/constants";
import { toTitleCase } from "utils/functions";
import { storedTokens } from "utils/storedTokens";
import { openCompose } from "store/composeSlice";
import { logout } from "store/authSlice";
import { fetchProfiles } from "store/profileSlice";
import { useAppSelector, useAppDispatch } from "store";
import { searchMessages, clearSearch, setQuery } from "store/searchSlice";
import ComposeModal from "components/Compose/ComposeModal";

function parseBoolean(str: string) {
  return str.toLowerCase() === "true";
}

const SIDEBAR_BG = "#1e293b";
const HEADER_BG = "#1e293b";
const BORDER_COLOR = "#334155";

function DashboardLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const user = useAppSelector((s) => s.auth.user);
  const selectedProfileId = useAppSelector((s) => s.profiles.selectedProfileId);
  const { query } = useAppSelector((s) => s.search);

  const [sidebarClosed, setSidebarClosed] = useState(
    parseBoolean(storedTokens.sidebarClosed.getToken() ?? "false")
  );

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleSidebarClose(collapse: boolean) {
    storedTokens.sidebarClosed.setToken(String(collapse));
    setSidebarClosed(collapse);
  }

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("gmail") === "connected") {
      dispatch(fetchProfiles());
      navigate(pathname, { replace: true });
    }
    if (params.get("error")) {
      console.error("Gmail OAuth error:", params.get("error"));
      navigate(pathname, { replace: true });
    }
  }, [search]);

  const handleGlobalSearch = (value: string) => {
    dispatch(setQuery(value));
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    if (!value.trim() || !selectedProfileId) {
      dispatch(clearSearch());
      return;
    }

    searchTimeout.current = setTimeout(() => {
      dispatch(searchMessages({ q: value.trim(), profileId: selectedProfileId }));
      // Navigate to mails if not already there
      if (!pathname.includes('/mails')) {
        navigate('/dashboard/mails');
      }
    }, 400);
  };

  const selectedKey = "/" + pathname.split("/").slice(1, 3).join("/");
  const userInitial = user?.email?.[0]?.toUpperCase() ?? "U";

  return (
    <Layout style={{ minHeight: "100vh", background: "#0f172a" }}>
      {/* ── Sidebar ── */}
      <Layout.Sider
        collapsible
        collapsedWidth={56}
        collapsed={sidebarClosed}
        onCollapse={handleSidebarClose}
        width={220}
        trigger={
          <div style={{ color: "#64748b", fontSize: 18 }}>
            {sidebarClosed ? <TbLayoutSidebarLeftExpand /> : <TbLayoutSidebarLeftCollapse />}
          </div>
        }
        style={{
          overflow: "auto",
          height: "100vh",
          position: "fixed",
          insetInlineStart: 0,
          top: 0,
          bottom: 0,
          background: SIDEBAR_BG,
          borderRight: `1px solid ${BORDER_COLOR}`,
          scrollbarWidth: "thin",
        }}
      >
        {/* Logo */}
        <Flex
          align="center"
          gap={10}
          style={{
            padding: sidebarClosed ? "20px 0" : "20px 16px",
            justifyContent: sidebarClosed ? "center" : "flex-start",
            borderBottom: `1px solid ${BORDER_COLOR}`,
            marginBottom: 8,
          }}
        >
          <img style={{ height: 24, width: 24, flexShrink: 0 }} src={PROJECT_INFO.logo} alt="Logo" />
          {!sidebarClosed && (
            <Typography.Text strong style={{ color: "#f1f5f9", fontSize: 14 }}>
              {PROJECT_INFO.name}
            </Typography.Text>
          )}
        </Flex>

        {/* Compose */}
        <div style={{ padding: sidebarClosed ? "8px 10px" : "8px 12px" }}>
          <Button
            type="primary"
            icon={<TbEdit />}
            onClick={() => dispatch(openCompose())}
            style={{ width: "100%", fontWeight: 500, justifyContent: sidebarClosed ? "center" : "flex-start" }}
          >
            {sidebarClosed ? null : "Compose"}
          </Button>
        </div>

        {/* Nav */}
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          style={{ background: SIDEBAR_BG, border: "none", marginTop: 4 }}
          items={[
            { key: "/dashboard/mails", icon: <TbMail size={16} />, label: <Link to="/dashboard/mails">Mails</Link> },
            { key: "/dashboard/profiles", icon: <TbUsers size={16} />, label: <Link to="/dashboard/profiles">Profiles</Link> },
            { key: "/dashboard/activities", icon: <TbActivity size={16} />, label: <Link to="/dashboard/activities">Activities</Link> },
          ]}
        />
      </Layout.Sider>

      {/* ── Main area ── */}
      <Layout
        style={{
          marginLeft: sidebarClosed ? 56 : 220,
          transition: "margin-left 0.2s",
          background: "#0f172a",
        }}
      >
        {/* Header */}
        <Layout.Header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingInline: 24,
            background: HEADER_BG,
            borderBottom: `1px solid ${BORDER_COLOR}`,
            height: PROJECT_INFO.layout.headerHeight,
            gap: 16,
          }}
        >
          <Typography.Text strong style={{ color: "#f1f5f9", fontSize: 15, flexShrink: 0 }}>
            {toTitleCase(pathname.split("/")?.slice(-1)[0])}
          </Typography.Text>

          {/* Global search — only shown on mails page */}
          {pathname.includes('/mails') && (
            <Input
              placeholder={selectedProfileId ? "Search emails..." : "Select a profile to search"}
              prefix={<SearchOutlined style={{ color: '#475569' }} />}
              value={query}
              onChange={(e) => handleGlobalSearch(e.target.value)}
              disabled={!selectedProfileId}
              allowClear
              onClear={() => dispatch(clearSearch())}
              style={{
                maxWidth: 360,
                background: '#0f172a',
                borderColor: '#334155',
                color: '#f1f5f9',
              }}
            />
          )}

          <Flex align="center" gap={12} style={{ flexShrink: 0 }}>
            {user?.email && (
              <Flex align="center" gap={8}>
                <Avatar
                  size={28}
                  style={{ background: "#312e81", color: "#a5b4fc", fontSize: 12, fontWeight: 600, flexShrink: 0 }}
                >
                  {userInitial}
                </Avatar>
                <Typography.Text style={{ color: "#64748b", fontSize: 13 }}>
                  {user.email}
                </Typography.Text>
              </Flex>
            )}
            <Button
              size="small"
              style={{ borderColor: "#334155", color: "#94a3b8", background: "transparent" }}
              onClick={() => {
                dispatch(logout());
                navigate("/", { replace: true });
              }}
            >
              Sign out
            </Button>
          </Flex>
        </Layout.Header>

        <Layout.Content style={{ overflow: "auto" }}>
          <Outlet />
        </Layout.Content>
      </Layout>

      <ComposeModal />
    </Layout>
  );
}

export default DashboardLayout;