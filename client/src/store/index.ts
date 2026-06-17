import { useDispatch, useSelector } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { userSlice } from "./userSlice";
import { pageTitleSlice } from "./pageTitleSlice";
import { themeSlice } from "./themeSlice";
import profileReducer from "./profileSlice";
import mailReducer from "./mailSlice";
import composeReducer from "./composeSlice";
import authReducer from "./authSlice";
import searchReducer from "./searchSlice";
import attachmentReducer from "./attachmentSlice";
import activityReducer from "./activitySlice"

const store = configureStore({
  reducer: {
    user: userSlice.reducer,
    pageTitle: pageTitleSlice.reducer,
    theme: themeSlice.reducer,
    profiles: profileReducer,
    mail: mailReducer,
    auth: authReducer,
    compose:  composeReducer,
    search: searchReducer,
    attachments: attachmentReducer,
    activities: activityReducer,
  },
});
export default store;

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
