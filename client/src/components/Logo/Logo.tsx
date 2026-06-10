import { Flex, Typography } from "antd";
import { PROJECT_INFO } from "utils/constants";

export default function Logo() {
  return (
    <Flex align="center" gap={12}>
      <img src={PROJECT_INFO.logo} alt="Logo" height={20} />
      <Typography.Title level={4} style={{ margin: 0 }}>
        {PROJECT_INFO.name}
      </Typography.Title>
    </Flex>
  );
}
