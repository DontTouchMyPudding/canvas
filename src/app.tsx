import { Outlet, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { useEffect } from "react";
import { bus } from "./shared/eventsBus";

export const App = () => {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();

  useEffect(() => {
    const heClose = bus.on("http:error", (payload: { msg: string }) => {
      message.error(payload.msg);
    });

    const huClose = bus.on("http:unauthorized", () => {
      if (location.pathname === "/login") return;
      message.error("登录过期,请重新登录");
      navigate("/login");
    });

    return () => {
      heClose();
      huClose();
    };
  }, [message, navigate]);

  return <Outlet />;
};
