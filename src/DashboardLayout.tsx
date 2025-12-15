import React, { useState, useEffect } from "react";
import { Layout, Menu, theme } from "antd";
import {
  DatabaseOutlined,
  DownloadOutlined,
  PieChartOutlined,
} from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Header, Content, Footer, Sider } = Layout;

const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const {
    token: { colorBgContainer },
  } = theme.useToken();

  const location = useLocation();
  const navigate = useNavigate();

  // Menentukan kunci menu yang aktif berdasarkan path URL
  const [selectedKey, setSelectedKey] = useState<string>("data");

  useEffect(() => {
    // Mengekstrak path, e.g., '/data' atau '/download'
    const path = location.pathname.split("/")[1] || "data";
    setSelectedKey(path);
  }, [location.pathname]);

  const menuItems = [
    {
      key: "data",
      icon: <DatabaseOutlined />,
      label: "Data",
      path: "/data",
    },
    {
      key: "download",
      icon: <DownloadOutlined />,
      label: "Download",
      path: "/download",
    },
  ];

  const handleMenuClick = (e: { key: string }) => {
    const selectedItem = menuItems.find((item) => item.key === e.key);
    if (selectedItem) {
      navigate(selectedItem.path);
    }
  };

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {/* Sidebar Kiri */}
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="lg"
        collapsedWidth="80"
        style={{ position: "sticky", top: 0, height: "100vh" }}
      >
        <div
          className="logo"
          style={{
            height: 32,
            margin: 16,
            textAlign: "center",
            lineHeight: "32px",
            color: "white",
            marginBottom: "5rem",
          }}
        >
          <PieChartOutlined style={{ fontSize: 30 }} />
          {collapsed ? (
            ""
          ) : (
            <div>
              <p style={{ margin: 0, fontWeight: "bold" }}>Contoh Dashboard</p>
              <p style={{ margin: -10, fontSize: 12 }}>
                Oleh Adi Sakti Almajid
              </p>
            </div>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          onClick={handleMenuClick}
          items={menuItems}
        />
      </Sider>

      {/* Area Isi Kanan */}
      <Layout>
        {/* Header */}
        <Header style={{ padding: 0, background: colorBgContainer }}>
          <h1 style={{ marginLeft: 24, fontSize: "1.5em" }}>
            Contoh Dashboard Menggunakan API TMAT
          </h1>
        </Header>

        {/* Konten Halaman: Konten dari Router akan dirender di sini */}
        <Content style={{ margin: "24px 16px 10px 24px" }}>
          <div
            style={{
              padding: 24,
              minHeight: "80vh",
              background: colorBgContainer,
              borderRadius: theme.useToken().token.borderRadiusLG,
            }}
          >
            {/* Outlet adalah tempat komponen yang dimuat oleh React Router 
                (DataPage atau DownloadPage) akan dirender
            */}
            <Outlet />
          </div>
        </Content>

        {/* Footer */}
        <Footer style={{ textAlign: "center" }}>
          Contoh Dashboard Dibuat untuk Aktualisasi oleh Adi Sakti Almajid
        </Footer>
      </Layout>
    </Layout>
  );
};

export default DashboardLayout;
