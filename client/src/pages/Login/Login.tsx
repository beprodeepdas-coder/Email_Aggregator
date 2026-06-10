import { Button, Flex, Typography } from "antd";
import { GoogleOutlined } from "@ant-design/icons";
import PageTitle from "components/PageTitle";
import EntryLayout from "layout/EntryLayout";

function Login() {
  function handleGoogleLogin() {
    window.location.href = `${import.meta.env.VITE_APP_API_URL}/auth/google`;
  }

  return (
    <EntryLayout>
      <PageTitle title="Login" pageTitle={[{ title: "Login" }]} />

      <Flex vertical gap={24} align="center">
        <Typography.Title level={3} style={{ margin: 0 }}>
          Sign in to Email Aggregator
        </Typography.Title>

        <Typography.Text type="secondary">
          Connect your email accounts to get started
        </Typography.Text>

        <Button
          block
          size="large"
          icon={<GoogleOutlined />}
          onClick={handleGoogleLogin}
          style={{ maxWidth: 320 }}
        >
          Continue with Google
        </Button>
      </Flex>
    </EntryLayout>
  );
}

export default Login;