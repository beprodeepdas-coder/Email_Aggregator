import { Result, Button, Row } from "antd";
import { useNavigate } from "react-router-dom";

function ErrorElement() {
  const navigate = useNavigate();

  return (
    <Row justify="center">
      <Result
        status="error"
        title="Error"
        subTitle="Sorry, some error occurred."
        extra={
          <Button type="primary" onClick={() => navigate("/")}>
            Back Home
          </Button>
        }
      />
    </Row>
  );
}

export default ErrorElement;
