import React, { useState, useMemo, useEffect } from "react";
import {
  Typography,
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
  Alert,
  Progress,
  Tag,
} from "antd";
import {
  DownloadOutlined,
  ReloadOutlined,
  CloudUploadOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import axios from "axios";
import { useDebounce, useInterval } from "ahooks";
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

interface FilterFormValues {
  timeRange: [Dayjs, Dayjs];
  stationCode?: string;
  village?: string;
  location?: string;
  minWaterLevel?: number;
  maxWaterLevel?: number;
}

interface ExportCreateResponse {
  message: string;
  jobId: string;
  statusEndpoint: string;
}

// Definisikan tipe status yang baru
type JobStatus =
  | "completed"
  | "waiting"
  | "active"
  | "delayed"
  | "failed"
  | "paused";

interface ExportStatusResponse {
  jobId: string;
  status: JobStatus;
  result?: {
    filename: string;
  };
}

const DownloadPage: React.FC = () => {
  // --- STATE UTAMA ---
  const [apiKey, setApiKey] = useState<string>("");
  const debouncedApiKey = useDebounce(apiKey, { wait: 500 });

  const [stations, setStations] = useState<Station[]>([]);
  const [stationLoading, setStationLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [form] = Form.useForm<FilterFormValues>();

  // --- STATE UNTUK JOB STATUS ---
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | "idle">("idle");
  const [downloadFilename, setDownloadFilename] = useState<string | null>(null);
  const [lastCheckTime, setLastCheckTime] = useState<Dayjs | null>(null);

  // Default Tanggal (1 Jan 2025 s/d 31 Jan 2025)
  const defaultStartDate = dayjs("2025-01-01T00:00:00");
  const defaultEndDate = dayjs("2025-01-31T23:59:59");

  // --- 1. AMBIL DATA STASIUN (Untuk filter Select) ---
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
      if (response.data.length > 0) {
        // message.success('Daftar stasiun berhasil dimuat.');
      }
    } catch (error) {
      // message.error('Gagal mengambil daftar stasiun. Cek API Key Anda.');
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

  // --- 2. MULAI EXPORT JOB ---
  const handleExport = async (formData: FilterFormValues) => {
    if (!debouncedApiKey) {
      message.warning("Harap masukkan API Key terlebih dahulu.");
      return;
    }
    if (!formData.timeRange || formData.timeRange.length !== 2) {
      message.error("Rentang Waktu Wajib Diisi.");
      return;
    }

    const [startDate, endDate] = formData.timeRange;

    const startTimestamp = startDate.format("YYYY-MM-DDTHH:mm:ss") + "Z";
    const endTimestamp = endDate.format("YYYY-MM-DDTHH:mm:ss") + "Z";

    const postBody = {
      startDate: startTimestamp,
      endDate: endTimestamp,
      stationCode: formData.stationCode || undefined,
      village: formData.village || undefined,
      location: formData.location || undefined,
      minWaterLevel:
        formData.minWaterLevel !== null && formData.minWaterLevel !== undefined
          ? `${formData.minWaterLevel}`
          : undefined,
      maxWaterLevel:
        formData.maxWaterLevel !== null && formData.maxWaterLevel !== undefined
          ? `${formData.maxWaterLevel}`
          : undefined,
    };

    // Reset status sebelum job baru dimulai
    setCurrentJobId(null);
    setJobStatus("idle");
    setDownloadFilename(null);
    setExportLoading(true);
    setLastCheckTime(null);

    try {
      const response = await axios.post<ExportCreateResponse>(
        `${API_BASE_URL}/export/create`,
        postBody,
        {
          headers: { "X-API-KEY": debouncedApiKey },
        }
      );

      message.success(
        response.data.message ||
          "Job Export berhasil dibuat. Memulai pengecekan status..."
      );
      setCurrentJobId(response.data.jobId);
      setJobStatus("waiting"); // Status awal setelah create job
      setExportLoading(false);
    } catch (error) {
      const errorMessage = axios.isAxiosError(error)
        ? error.response?.data?.message ||
          "Terjadi kesalahan pada server saat membuat job."
        : "Gagal membuat Job Export. Cek API Key Anda.";

      message.error(errorMessage);
      console.error(error);
      setJobStatus("failed");
      setExportLoading(false);
    }
  };

  // --- 3. LOGIKA POLLING STATUS JOB ---

  // Definisikan status yang memerlukan polling
  const isPollingNeeded = (status: JobStatus | "idle") => {
    return (
      status === "waiting" ||
      status === "active" ||
      status === "delayed" ||
      status === "paused"
    );
  };

  const checkJobStatus = async () => {
    if (!currentJobId || !debouncedApiKey) return;

    try {
      const url = `${API_BASE_URL}/export/status/${currentJobId}`;
      const response = await axios.get<ExportStatusResponse>(url, {
        headers: { "X-API-KEY": debouncedApiKey },
      });

      const newStatus = response.data.status;
      setJobStatus(newStatus);
      setLastCheckTime(dayjs());

      if (newStatus === "completed") {
        setDownloadFilename(response.data.result?.filename || null);
        message.success(`Job ID ${currentJobId} selesai. File siap diunduh.`);
      } else if (newStatus === "failed") {
        message.error(`Job ID ${currentJobId} gagal diproses.`);
      }
    } catch (error) {
      // Jika terjadi error saat polling
      console.error(`Gagal cek status Job ${currentJobId}.`, error);
      setJobStatus("failed");
      message.error("Terjadi kesalahan saat mengecek status job.");
    }
  };

  // useInterval akan menjalankan checkJobStatus setiap 3 detik selama polling diperlukan
  useInterval(checkJobStatus, isPollingNeeded(jobStatus) ? 3000 : undefined);

  // --- 4. KOMPONEN UTILITY ---

  const getStatusTag = (status: JobStatus | "idle") => {
    switch (status) {
      case "completed":
        return (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Selesai
          </Tag>
        );
      case "active":
        return (
          <Tag icon={<ClockCircleOutlined />} color="processing">
            Aktif Memproses...
          </Tag>
        );
      case "waiting":
        return (
          <Tag icon={<ClockCircleOutlined />} color="blue">
            Menunggu Antrian
          </Tag>
        );
      case "delayed":
        return (
          <Tag icon={<ExclamationCircleOutlined />} color="warning">
            Tertunda
          </Tag>
        );
      case "paused":
        return <Tag color="orange">Dijeda</Tag>;
      case "failed":
        return (
          <Tag icon={<CloseCircleOutlined />} color="error">
            Gagal
          </Tag>
        );
      case "idle":
      default:
        return <Tag>Belum Mulai</Tag>;
    }
  };

  // Tentukan apakah progress bar harus aktif (animated)
  const isProgressActive =
    jobStatus === "active" ||
    jobStatus === "waiting" ||
    jobStatus === "delayed";

  // Tentukan persentase progress (estimasi visual)
  const progressPercent = () => {
    switch (jobStatus) {
      case "completed":
        return 100;
      case "active":
        return 75;
      case "waiting":
        return 25;
      case "delayed":
        return 50;
      case "paused":
        return 50;
      default:
        return 0;
    }
  };

  const downloadLink = downloadFilename
    ? `${API_BASE_URL}/export/download/${downloadFilename}`
    : "#";

  const isExportDisabled = exportLoading || !debouncedApiKey || stationLoading;

  return (
    <>
      <Title level={2} style={{ marginTop: 0 }}>
        Export Data
      </Title>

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
              *Memasukkan API Key yang valid diperlukan untuk membuat Job
              Export.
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
          onFinish={handleExport}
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
                  disabled={exportLoading}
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
                  disabled={isExportDisabled}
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
                  disabled={isExportDisabled}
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
                  disabled={isExportDisabled}
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6} md={6} lg={4}>
              <Form.Item name="minWaterLevel" label="Min Air (cm)">
                <InputNumber
                  placeholder="min"
                  style={{ width: "100%" }}
                  disabled={isExportDisabled}
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6} md={6} lg={4}>
              <Form.Item name="maxWaterLevel" label="Max Air (cm)">
                <InputNumber
                  placeholder="max"
                  style={{ width: "100%" }}
                  disabled={isExportDisabled}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={8} justify="end">
            <Col>
              <Button
                onClick={() => {
                  form.setFieldsValue({
                    timeRange: [defaultStartDate, defaultEndDate],
                  });
                }}
                disabled={isExportDisabled}
                icon={<ReloadOutlined />}
              >
                Reset Filter
              </Button>
            </Col>
            <Col>
              <Button
                type="primary"
                htmlType="submit"
                loading={exportLoading}
                icon={<CloudUploadOutlined />}
                disabled={isExportDisabled}
              >
                Mulai Export Data
              </Button>
            </Col>
          </Row>
        </Form>
      </div>

      {/* Bagian Status Job */}
      <div
        style={{
          marginBottom: 24,
          padding: 24,
          border: "1px solid #e6f7ff",
          background: "#f0f0ff",
          borderRadius: 8,
        }}
      >
        <Title level={4} style={{ marginTop: 0 }}>
          Status Export Job
        </Title>

        {currentJobId ? (
          <Spin spinning={isPollingNeeded(jobStatus)}>
            <Row gutter={16}>
              <Col span={24}>
                <p>
                  <strong>Job ID:</strong> {currentJobId} &nbsp;
                  {getStatusTag(jobStatus)}
                </p>

                {isPollingNeeded(jobStatus) ? (
                  <>
                    <Progress
                      percent={progressPercent()}
                      status="active"
                      showInfo={jobStatus !== "waiting"}
                      strokeColor={
                        jobStatus === "active"
                          ? "#1890ff"
                          : jobStatus === "delayed"
                          ? "#faad14"
                          : undefined
                      }
                      // Estimasi Progress: 25% for waiting, 75% for active/delayed
                      format={() => jobStatus.toUpperCase()}
                    />
                    <Alert
                      message="Pengecekan Status Otomatis"
                      description={`Mengecek status setiap 3 detik. Status terakhir dicek pada: ${
                        lastCheckTime
                          ? lastCheckTime.format("HH:mm:ss")
                          : "Baru saja"
                      }`}
                      type="info"
                      showIcon
                      style={{ marginTop: 16 }}
                    />
                  </>
                ) : null}
              </Col>

              {jobStatus === "completed" && downloadFilename ? (
                <Col span={24} style={{ marginTop: 16 }}>
                  <Alert
                    message="Export Selesai"
                    description={`File "${downloadFilename}" siap diunduh. Job ID: ${currentJobId}`}
                    type="success"
                    showIcon
                    action={
                      <Button
                        type="primary"
                        icon={<DownloadOutlined />}
                        href={downloadLink}
                        target="_blank"
                      >
                        Download File
                      </Button>
                    }
                  />
                </Col>
              ) : null}

              {jobStatus === "failed" && (
                <Col span={24} style={{ marginTop: 16 }}>
                  <Alert
                    message="Job Gagal"
                    description={`Job export ID ${currentJobId} gagal diproses. Silakan coba lagi.`}
                    type="error"
                    showIcon
                  />
                </Col>
              )}
            </Row>
          </Spin>
        ) : (
          <p>Tekan "Mulai Export Data" di atas untuk membuat job baru.</p>
        )}
      </div>
    </>
  );
};

export default DownloadPage;
