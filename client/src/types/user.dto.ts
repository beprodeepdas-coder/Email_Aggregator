import { T_MongoId } from "./_util";

export type T_User = {
  _id: T_MongoId;
  name: string;
  createdAt: string;
  email: string;
  type: string;
};
