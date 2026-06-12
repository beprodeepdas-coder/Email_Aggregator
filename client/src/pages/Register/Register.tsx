import { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button, Form, Input, Typography, Alert, Flex } from 'antd';
import { useAppDispatch, useAppSelector } from '../../store';
import { register, clearError } from '../../store/authSlice';

const { Title, Text } = Typography;

interface RegisterForm {
  displayName: string;
  email: string;
  password: string;
}

export default function Register() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { loading, error, token } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true });
    return () => { dispatch(clearError()); };
  }, [token]);

  const handleSubmit = (values: RegisterForm) => {
    dispatch(register(values));
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: '#0f172a' }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          background: '#1e293b',
          borderRadius: 12,
          padding: '40px 36px',
          border: '1px solid #334155',
          boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
        }}
      >
        <Flex vertical gap={4} style={{ marginBottom: 28 }}>
          <Title level={3} style={{ margin: 0, color: '#f1f5f9' }}>
            Create account
          </Title>
          <Text style={{ color: '#64748b' }}>
            Start aggregating your email accounts
          </Text>
        </Flex>

        {error && (
          <Alert
            message={error}
            type="error"
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
          />
        )}

        <Form
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark={false}
          size="large"
        >
          <Form.Item
            name="displayName"
            label={<span style={{ color: '#94a3b8', fontSize: 13 }}>Display name</span>}
          >
            <Input
              placeholder="Your name"
              style={{ background: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
            />
          </Form.Item>

          <Form.Item
            name="email"
            label={<span style={{ color: '#94a3b8', fontSize: 13 }}>Email</span>}
            rules={[
              { required: true, message: 'Email is required' },
              { type: 'email', message: 'Enter a valid email' },
            ]}
          >
            <Input
              type="email"
              placeholder="you@example.com"
              style={{ background: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={<span style={{ color: '#94a3b8', fontSize: 13 }}>Password</span>}
            rules={[
              { required: true, message: 'Password is required' },
              { min: 8, message: 'At least 8 characters' },
            ]}
          >
            <Input.Password
              placeholder="••••••••"
              style={{ background: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 8 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              style={{ height: 40, fontWeight: 500 }}
            >
              Create account
            </Button>
          </Form.Item>
        </Form>

        <Flex justify="center" style={{ marginTop: 20 }}>
          <Text style={{ color: '#475569', fontSize: 13 }}>
            Already have an account?{' '}
            <Link to="/" style={{ color: '#818cf8' }}>
              Sign in
            </Link>
          </Text>
        </Flex>
      </div>
    </div>
  );
}