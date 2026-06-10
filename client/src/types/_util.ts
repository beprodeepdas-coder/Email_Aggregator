/**
 * If a particular key's value type in an object needs to change
 *
 * E.g. in T_Post type there is `user`: string mentioned. Now instead of string we want let's say `{name: string; email: string}`.
 *
 * Then we should use like this - `T_Replace<T_Post, user, {name: string; email: string}>`
 */
export type T_Replace<T_Obj, T_Key extends keyof T_Obj, T_Val> = {
  [K in keyof T_Obj]: K extends T_Key ? T_Val : T_Obj[K];
};

export type T_MongoId = string;
export type T_MongoDoc = {
  _id: T_MongoId;
  createdAt: string;
  updatedAt: string;
};

export type T_Values<T> = T[keyof T];

export type T_Populate<T_Obj, T_D extends { [key in keyof T_Obj]?: unknown }> = {
  [K in keyof T_Obj]: K extends keyof T_D ? T_D[K] : T_Obj[K];
};

export type T_Omit<T extends Record<string, any>, K extends keyof T> = Omit<T, K>;
