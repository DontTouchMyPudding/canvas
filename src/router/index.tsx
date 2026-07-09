import { createBrowserRouter } from "react-router-dom";
import { Layout } from "@/pages/Layout";
import { Canvas } from "@/pages/Canvas";
import { Login } from "@/pages/login";
import { AgentPage } from "@/pages/agent";
import { App } from "@/app";

const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      {
        path: "/",
        element: <Layout />,
      },
      {
        path: "canvas",
        element: <Canvas />,
      },
      {
        path: "login",
        element: <Login />,
      },
      {
        path: "agent/:conversationId?",
        element: <AgentPage />,
      },
    ],
  },
]);

export default router;
