import "@ant-design/v5-patch-for-react-19";

import React from "react";
import ReactDOM from "react-dom/client";
import { RouteObject, RouterProvider, createBrowserRouter, Navigate } from "react-router-dom";

import "./styles/reset.css";
import "./styles/fonts.css";
import "./styles/index.css";

import App from "./App";
import Login from "pages/Login";
import Register from "pages/Register/Register";
import DashboardLayout from "layout/DashboardLayout";
import Dashboard from "pages/Dashboard";
import Profiles from "pages/Profiles";
import Activities from "pages/Activities";
import NotFound404 from "components/NotFound404";
import ErrorElement from "components/ErrorElement";
import ProtectedRoute from "routes/ProtectedRoute";

import { Provider } from "react-redux";
import store from "store";

const routes: RouteObject[] = [
  {
    path: "/",
    element: <Login />,
  },
  {
    path: "/register",
    element: <Register />,
  },

  {
    // ProtectedRoute wraps the entire dashboard tree
    // Any unauthenticated access to /dashboard/* redirects to /
    element: <ProtectedRoute />,
    children: [
      {
        path: "/dashboard",
        element: <DashboardLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="mails" replace />,
          },
          {
            path: "mails",
            element: <Dashboard />,
          },
          {
            path: "profiles",
            element: <Profiles />,
          },
          {
            path: "activities",
            element: <Activities />,
          },
        ],
      },
    ],
  },

  {
    path: "*",
    element: <NotFound404 />,
  },
].map((route) => ({
  ...route,
  errorElement: <ErrorElement />,
}));

const router = createBrowserRouter(routes);

if (import.meta.hot) {
  import.meta.hot.dispose(() => router.dispose());
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <App>
        <RouterProvider router={router} />
      </App>
    </Provider>
  </React.StrictMode>,
);
