// import styles from './Users.module.scss';

import { Table } from "antd";
import { ColumnsType } from "antd/es/table";
import { ApiService } from "api/api.service";
import { useState } from "react";
import { T_User } from "types/user.dto";

const columns: ColumnsType<T_User> = [
  { key: "name", dataIndex: "name", title: "Name" },
  { key: "email", dataIndex: "email", title: "Email" },
];

function Users() {
  const [pagination, setPagination] = useState({ page: 1, limit: 5 });
  const users = ApiService.user.useGetPaginated(pagination);

  return (
    <div style={{ margin: 24 }}>
      <Table
        columns={columns}
        dataSource={users?.data?.result?.docs}
        loading={users.isLoading}
        pagination={{
          pageSize: pagination.limit,
          current: pagination.page,
          total: users?.data?.result?.totalObjects,
          onChange: (page: number, pageSize: number) => {
            setPagination({ page, limit: pageSize });
          },
        }}
      />
    </div>
  );
}

export default Users;
