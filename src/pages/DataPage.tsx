import React, { useState, useMemo, useEffect } from "react";
import {
  Typography,
  Table,
  Form,
  Select,
  Button,
  Row,
  Col,
  InputNumber,
  DatePicker,
  message,
  Spin,
  Input,
} from "antd";
import type { TableProps } from "antd";
import { SearchOutlined, ReloadOutlined } from "@ant-design/icons";
import axios from "axios";
import { useAntdTable, useDebounce } from "ahooks";
import dayjs, { Dayjs } from "dayjs";

const { Title } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

// --- API CONFIGURATION ---
const API_BASE_URL = "http://localhost:4001/tmat/v1";

// --- TYPE DEFINITIONS ---
interface Station {
  code: string;
  village: string;
  location: string;
}

interface RecordData {
  id: number;
  waterLevelCM: number;
  soilMoisturePerc: number;
  rainFallMM: number;
  conductivity: number;
  soilTempC: number;
  timestamp: string;
  stationCode: string;
  station: {
    village: string;
    location: string;
  };
}

interface DataResponse {
  data: RecordData[];
  total: number;
  limit: number;
  page: string;
  orderBy: string;
  orderDirection: string;
}

type TableColumn = TableProps<RecordData>["columns"];

interface FilterFormValues {
  timeRange: [Dayjs, Dayjs];
  stationCode?: string;
  village?: string;
  location?: string;
  minWaterLevel?: number;
  maxWaterLevel?: number;
}

const DataPage: React.FC = () => {
  // --- STATE UNTUK AUTENTIKASI DAN DATA UTAMA ---
  const [apiKey, setApiKey] = useState<string>("");
  const debouncedApiKey = useDebounce(apiKey, { wait: 500 });

  const [stations, setStations] = useState<Station[]>([]);
  const [stationLoading, setStationLoading] = useState(false);
  const [form] = Form.useForm<FilterFormValues>();

  // Default Tanggal (1 Jan 2025 s/d 31 Jan 2025)
  // Dayjs akan menganggap ini sebagai waktu lokal (WIB)
  const defaultStartDate = dayjs("2025-01-01T00:00:00");
  const defaultEndDate = dayjs("2025-01-31T23:59:59");

  // --- 1. AMBIL DATA STASIUN ---
  const fetchStations = async () => {
    if (!debouncedApiKey) {
      setStations([]);
      return;
    }

    setStationLoading(true);
    try {
      const response = await axios.get<Station[]>(
        `${API_BASE_URL}/data/stations`,
        {
          headers: {
            "X-API-KEY": debouncedApiKey,
          },
        }
      );
      setStations(response.data);
      // message.success("Daftar stasiun berhasil dimuat.");
    } catch (error) {
      message.error("Gagal mengambil daftar stasiun. Cek API Key Anda.");
      console.error(error);
      setStations([]);
    } finally {
      setStationLoading(false);
    }
  };

  useEffect(() => {
    fetchStations();
  }, [debouncedApiKey]);

  const uniqueVillages = useMemo(() => {
    const villages = stations.map((s) => s.village).filter(Boolean);
    return Array.from(new Set(villages));
  }, [stations]);

  // --- 2. FUNGSI PENGAMBILAN DATA UTAMA DENGAN FILTER ---
  const getTableData = async (
    { current, pageSize }: { current: number; pageSize: number },
    formData: FilterFormValues
  ): Promise<{ list: RecordData[]; total: number }> => {
    if (!debouncedApiKey) {
      return { list: [], total: 0 };
    }

    if (!formData.timeRange || formData.timeRange.length !== 2) {
      message.error("Rentang Waktu Wajib Diisi.");
      return { list: [], total: 0 };
    }

    const [startDate, endDate] = formData.timeRange;

    // --- PERBAIKAN PENTING DI SINI ---
    // Menggunakan .format() untuk memaksa string ISO waktu lokal dengan akhiran Z,
    // sehingga mencegah konversi zona waktu yang tidak diinginkan.
    const startTimestamp = startDate.format("YYYY-MM-DDTHH:mm:ss") + "Z";
    const endTimestamp = endDate.format("YYYY-MM-DDTHH:mm:ss") + "Z";

    const params = {
      startDate: startTimestamp, // Gunakan string yang sudah diformat
      endDate: endTimestamp, // Gunakan string yang sudah diformat
      stationCode: formData.stationCode || undefined,
      village: formData.village || undefined,
      location: formData.location || undefined,
      minWaterLevel:
        formData.minWaterLevel !== null && formData.minWaterLevel !== undefined
          ? formData.minWaterLevel
          : undefined,
      maxWaterLevel:
        formData.maxWaterLevel !== null && formData.maxWaterLevel !== undefined
          ? formData.maxWaterLevel
          : undefined,
      limit: pageSize,
      page: current,
      orderBy: "timestamp",
      orderDirection: "desc",
    };

    try {
      const response = await axios.get<DataResponse>(`${API_BASE_URL}/data`, {
        params,
        headers: {
          "X-API-KEY": debouncedApiKey,
        },
      });

      const { data, total } = response.data;

      return {
        list: data,
        total: total,
      };
    } catch (error) {
      message.error(
        "Gagal mengambil data. Pastikan API Key dan parameter filter sudah benar."
      );
      console.error(error);
      return { list: [], total: 0 };
    }
  };

  // --- 3. HOOK AHOKS UNTUK TABEL DAN PAGINASI ---
  const { tableProps, search, loading, refresh } = useAntdTable(getTableData, {
    defaultPageSize: 10,
    form,
    defaultParams: [
      { current: 1, pageSize: 10 },
      {
        timeRange: [defaultStartDate, defaultEndDate],
      } as FilterFormValues,
    ],
    refreshDeps: [debouncedApiKey],
  });

  const { submit, reset } = search;

  // --- 4. DEFINISI KOLOM TABEL ---
  const columns: TableColumn = [
    {
      title: "Waktu",
      dataIndex: "timestamp",
      key: "timestamp",
      render: (text: string) => {
        // Logika untuk menampilkan waktu lokal tetap sama
        const localTimeStr = text.endsWith("Z") ? text.slice(0, -1) : text;

        return dayjs(localTimeStr).format("YYYY-MM-DD HH:mm:ss");
      },
      width: 180,
    },
    {
      title: "Kode Stasiun",
      dataIndex: "stationCode",
      key: "stationCode",
      width: 150,
    },
    {
      title: "Tingkat Air (cm)",
      dataIndex: "waterLevelCM",
      key: "waterLevelCM",
      width: 150,
    },
    {
      title: "Kelembaban Tanah (%)",
      dataIndex: "soilMoisturePerc",
      key: "soilMoisturePerc",
      width: 180,
    },
    {
      title: "Suhu Tanah (°C)",
      dataIndex: "soilTempC",
      key: "soilTempC",
      width: 150,
    },
    {
      title: "Curah Hujan (mm)",
      dataIndex: "rainFallMM",
      key: "rainFallMM",
      width: 150,
    },
    {
      title: "Desa",
      dataIndex: ["station", "village"],
      key: "village",
      width: 150,
    },
    {
      title: "Lokasi",
      dataIndex: ["station", "location"],
      key: "location",
      width: 250,
    },
  ];

  // --- 5. RENDER KOMPONEN ---
  return (
    <>
      <Title level={2}>Data TMAT</Title>

      {/* Bagian Input API Key */}
      <div
        style={{
          marginBottom: 24,
          padding: 24,
          border: "1px solid #f0f0f0",
          borderRadius: 8,
        }}
      >
        <Title level={4} style={{ marginTop: 0 }}>
          Autentikasi API
        </Title>
        <Row gutter={16}>
          <Col span={24}>
            <label
              style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}
            >
              X-API-KEY:
            </label>
            <Input.Password
              placeholder="Masukkan API Key Anda di sini (wajib)"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              style={{ width: "100%" }}
            />
            <p style={{ marginTop: 8, fontSize: "0.9em" }}>
              *Memasukkan API Key yang valid akan otomatis memuat daftar
              stasiun.
            </p>
          </Col>
        </Row>
      </div>

      {/* Bagian Filter */}
      <div
        style={{
          marginBottom: 24,
          padding: 24,
          border: "1px solid #f0f0f0",
          borderRadius: 8,
        }}
      >
        <Title level={4}>Filter Data</Title>
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            timeRange: [defaultStartDate, defaultEndDate],
          }}
          onFinish={submit}
        >
          <Row gutter={16}>
            <Col xs={24} sm={24} md={12} lg={8}>
              <Form.Item
                name="timeRange"
                label="Rentang Waktu"
                rules={[{ required: true, message: "Wajib diisi!" }]}
              >
                <RangePicker
                  showTime={{ format: "HH:mm:ss" }}
                  format="YYYY-MM-DD HH:mm:ss"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={12} lg={8}>
              <Form.Item name="stationCode" label="Kode Stasiun">
                <Select
                  placeholder={
                    stationLoading ? "Memuat Stasiun..." : "Pilih Kode Stasiun"
                  }
                  allowClear
                  showSearch
                  loading={stationLoading}
                  disabled={!debouncedApiKey}
                  filterOption={(input, option) =>
                    (option?.value ?? "")
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                >
                  {stations.map((s) => (
                    <Option key={s.code} value={s.code}>
                      {s.code}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={12} lg={8}>
              <Form.Item name="village" label="Desa">
                <Select
                  placeholder="Pilih Desa"
                  allowClear
                  showSearch
                  disabled={!debouncedApiKey}
                >
                  {uniqueVillages.map((v) => (
                    <Option key={v} value={v}>
                      {v}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={12} lg={8}>
              <Form.Item name="location" label="Lokasi">
                <Input
                  placeholder="Masukkan nama lokasi (maks 100)"
                  maxLength={100}
                  disabled={!debouncedApiKey}
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6} md={6} lg={4}>
              <Form.Item name="minWaterLevel" label="Min Air (cm)">
                <InputNumber
                  placeholder="min"
                  style={{ width: "100%" }}
                  disabled={!debouncedApiKey}
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6} md={6} lg={4}>
              <Form.Item name="maxWaterLevel" label="Max Air (cm)">
                <InputNumber
                  placeholder="max"
                  style={{ width: "100%" }}
                  disabled={!debouncedApiKey}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={8} justify="end">
            <Col>
              <Button
                onClick={() => {
                  reset();
                  form.setFieldsValue({
                    timeRange: [defaultStartDate, defaultEndDate],
                  });
                }}
                disabled={loading || !debouncedApiKey}
              >
                <ReloadOutlined /> Reset
              </Button>
            </Col>
            <Col>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                icon={<SearchOutlined />}
                disabled={!debouncedApiKey}
              >
                Cari Data
              </Button>
            </Col>
          </Row>
        </Form>
      </div>

      {/* Bagian Tabel Data */}
      <Spin spinning={loading}>
        <Table
          {...tableProps}
          columns={columns}
          rowKey="id"
          scroll={{ x: 1300 }}
          pagination={{
            ...tableProps.pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} item`,
          }}
          locale={{
            emptyText: debouncedApiKey
              ? "Tidak ada data yang tersedia"
              : "Masukkan API Key untuk memuat data.",
          }}
        />
      </Spin>
    </>
  );
};

export default DataPage;
