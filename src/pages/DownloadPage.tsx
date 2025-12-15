import React from "react";
import { Typography, Button, Card, Space } from "antd";
import { DownloadOutlined } from "@ant-design/icons";

const { Title, Paragraph } = Typography;

const DownloadPage: React.FC = () => {
  return (
    <Typography>
      <Title level={2}>⬇️ Halaman Download</Title>
      <Paragraph>
        Di halaman ini, pengguna dapat mengunduh laporan, file backup, atau data
        yang telah diekspor. Konten ini dimuat melalui **React Router** saat
        path `/download` diakses.
      </Paragraph>

      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        <Card title="Laporan Bulanan Q4 2025">
          <Paragraph>File laporan dalam format PDF. Ukuran: 2.5 MB.</Paragraph>
          <Button type="primary" icon={<DownloadOutlined />} size="large">
            Unduh Laporan PDF
          </Button>
        </Card>

        <Card title="Database Backup Terbaru">
          <Paragraph>
            File backup database harian (.zip). Ukuran: 150 MB.
          </Paragraph>
          <Button icon={<DownloadOutlined />}>Unduh Backup Database</Button>
        </Card>
      </Space>
    </Typography>
  );
};

export default DownloadPage;
