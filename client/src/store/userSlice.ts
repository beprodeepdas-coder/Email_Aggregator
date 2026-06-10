import { createSlice, PayloadAction } from "@reduxjs/toolkit";
// import { RootState } from ".";

type T_StoredUser = {
  _id: string;
  name: string;
  email: string;
  type: string;
  profile_pic: string;
};

const initialData: T_StoredUser = {
  _id: "",
  name: "",
  email: "",
  type: "",
  profile_pic: "",
};

export const userSlice = createSlice({
  name: "user",
  initialState: initialData,
  reducers: {
    setUser: (state, { payload }: PayloadAction<T_StoredUser>) => {
      return { ...payload };
    },
    resetUser: (state) => Object.assign(state, initialData),
  },
});

// export const userSelector = (state: RootState) => state.user;
export const { setUser, resetUser } = userSlice.actions;
