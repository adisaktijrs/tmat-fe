import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "./DashboardLayout";
import DataPage from "./pages/DataPage";
import DownloadPage from "./pages/DownloadPage";
import { ConfigProvider } from "antd";

const App: React.FC = () => {
  return (
    // Gunakan ConfigProvider Ant Design untuk tema dan konfigurasi global
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1890ff", // Contoh: Warna primer biru Ant Design
        },
      }}
    >
      <BrowserRouter>
        <Routes>
          {/* Route utama menggunakan DashboardLayout. 
            Semua Route di dalamnya akan di-render di dalam <Outlet /> di DashboardLayout.
          */}
          <Route path="/" element={<DashboardLayout />}>
            {/* Route Default: Arahkan '/' ke '/data'
             */}
            <Route index element={<Navigate to="/data" replace />} />

            {/* Route untuk halaman Data
             */}
            <Route path="data" element={<DataPage />} />

            {/* Route untuk halaman Download
             */}
            <Route path="download" element={<DownloadPage />} />

            {/* Opsional: Halaman 404
             */}
            <Route
              path="*"
              element={
                <div style={{ padding: 50, textAlign: "center" }}>
                  <h1>404 | Halaman Tidak Ditemukan</h1>
                  <p>Silakan kembali ke menu Data.</p>
                </div>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
