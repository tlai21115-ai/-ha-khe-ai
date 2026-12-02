"use client";

import { useState } from "react";

export type AggregateStats = {
  households: number;
  residents: number;
  military: number;
  youth: number;
  land: number;
  socialAccounts: number;
  socialPosts: number;
  documents: number;
};

type TemplateItem = {
  id: string;
  label: string;
  prompt: string;
};

const TEMPLATES: TemplateItem[] = [
  {
    id: "summary",
    label: "Báo cáo tổng hợp thôn",
    prompt: "Soạn báo cáo tổng hợp tình hình dữ liệu các phân hệ tại thôn Hà Khê.",
  },
  {
    id: "military",
    label: "Rà soát quân sự",
    prompt: "Lập bản nháp kế hoạch rà soát công dân trong độ tuổi nghĩa vụ quân sự.",
  },
  {
    id: "youth",
    label: "Báo cáo Đoàn thanh niên",
    prompt: "Soạn dự thảo báo cáo sinh hoạt Chi đoàn thanh niên định kỳ.",
  },
  {
    id: "social",
    label: "Thông báo Zalo/Facebook",
    prompt: "Soạn thông báo cộng đồng đăng trên nhóm Zalo và trang Facebook thôn.",
  },
  {
    id: "search-help",
    label: "Hướng dẫn tra cứu gia phả",
    prompt: "Hướng dẫn cách tra cứu thông minh và tìm theo quan hệ bố/mẹ.",
  },
];

function generateLocalDraft(prompt: string, stats: AggregateStats): string {
  const q = prompt.toLowerCase();
  const today = new Date().toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

  if (q.includes("tra cứu") || q.includes("gia phả") || q.includes("tìm")) {
    return [
      "HƯỚNG DẪN TRA CỨU THÔNG MINH · HÀ KHÊ AI 3.0",
      "1. Tìm theo họ tên không dấu hoặc có dấu: ví dụ 'nguyen van an' hoặc 'An'.",
      "2. Tìm theo ngày sinh chính xác: nhập định dạng dd/mm/yyyy, ví dụ '04/06/2001'.",
      "3. Tìm theo mã hộ, xóm hoặc SĐT: ví dụ 'HK-TEST-001' hoặc 'Xóm 1'.",
      "4. Tìm theo quan hệ gia đình đã liên kết: dùng dấu phẩy hoặc gạch ngang,",
      "   ví dụ: 'tên Hoa – bố Thế – mẹ Định' hoặc 'chủ hộ An – tên Hoa'.",
    ].join("\n");
  }

  if (q.includes("quân sự") || q.includes("tuyển quân")) {
    return [
      `DỰ THẢO KẾ HOẠCH RÀ SOÁT QUÂN SỰ (Ngày ${today})`,
      `- Tổng hồ sơ đang theo dõi trên hệ thống: ${stats.military} hồ sơ.`,
      "- Nội dung thực hiện:",
      "  1. Đối chiếu danh sách công dân trong độ tuổi từ phân hệ Quản lý quân sự.",
      "  2. Kiểm tra chéo thông tin hộ gia đình liên quan trước khi tổng hợp.",
      "  3. Xuất bảng Excel/Word để trình duyệt và lưu trữ văn bản.",
      "Lưu ý: Trạng thái trên phần mềm chỉ là ghi chú quản lý, không thay thế kết luận pháp lý.",
    ].join("\n");
  }

  if (q.includes("đoàn") || q.includes("thanh niên")) {
    return [
      `DỰ THẢO BÁO CÁO CÔNG TÁC ĐOÀN THANH NIÊN (Ngày ${today})`,
      `- Tổng số đoàn viên/thanh niên đang quản lý: ${stats.youth} hồ sơ.`,
      "- Trọng tâm tháng:",
      "  1. Rà soát tình trạng sinh hoạt và cập nhật danh sách chi đoàn.",
      "  2. Phối hợp tuyên truyền các hoạt động cộng đồng qua kênh Zalo/Facebook.",
      "  3. Xuất danh sách đính kèm báo cáo từ phân hệ Đoàn thanh niên.",
    ].join("\n");
  }

  if (q.includes("zalo") || q.includes("facebook") || q.includes("thông báo") || q.includes("mạng xã hội")) {
    return [
      `[THÔNG BÁO CỘNG ĐỒNG THÔN HÀ KHÊ - ${today}]`,
      "Kính gửi bà con nhân dân trong thôn,",
      "Ban điều hành thôn thông báo kế hoạch triển khai công việc tuần này:",
      "- Thời gian: [Điền ngày/giờ cụ thể]",
      "- Địa điểm: Nhà văn hóa thôn Hà Khê",
      "- Nội dung: [Điền nội dung cuộc họp / vệ sinh môi trường / tuyên truyền]",
      `(Hiện đang theo dõi ${stats.socialAccounts} kênh truyền thông và ${stats.socialPosts} lịch bài đăng).`,
    ].join("\n");
  }

  return [
    `BÁO CÁO TỔNG HỢP SỐ LIỆU ẨN DANH · THÔN HÀ KHÊ (${today})`,
    `- Hộ gia đình: ${stats.households} hộ (${stats.residents} nhân khẩu liên kết)`,
    `- Quản lý quân sự: ${stats.military} hồ sơ`,
    `- Đoàn thanh niên: ${stats.youth} hồ sơ`,
    `- Hồ sơ đất đai tham chiếu: ${stats.land} hồ sơ`,
    `- Mạng xã hội: ${stats.socialAccounts} kênh · ${stats.socialPosts} lịch đăng bài`,
    `- Văn bản – báo cáo: ${stats.documents} văn bản`,
    "",
    `Yêu cầu gốc: "${prompt.trim()}"`,
    "Gợi ý bước tiếp theo: Mở phân hệ tương ứng để xuất Excel (.xlsx), CSV hoặc Word (.docx).",
  ].join("\n");
}

export function AssistantWorkspace({ stats }: { stats: AggregateStats }) {
  const [prompt, setPrompt] = useState(TEMPLATES[0].prompt);
  const [output, setOutput] = useState(() => generateLocalDraft(TEMPLATES[0].prompt, stats));
  const [copied, setCopied] = useState(false);

  function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setOutput(generateLocalDraft(prompt, stats));
    setCopied(false);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="assistant-grid">
      <section className="card">
        <div className="sectionhead">
          <h2>Soạn thảo & tổng hợp nội bộ</h2>
          <span className="pill">Chế độ nội bộ · 0 chi phí</span>
        </div>
        <p className="muted">
          Trợ lý hoạt động hoàn toàn trên dữ liệu tổng hợp ẩn danh nội bộ. API AI bên ngoài đang khóa để bảo vệ dữ liệu công dân và không phát sinh chi phí.
        </p>

        <div className="chip-row" aria-label="Mẫu thao tác nhanh">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              className="chip-btn"
              onClick={() => {
                setPrompt(t.prompt);
                setOutput(generateLocalDraft(t.prompt, stats));
                setCopied(false);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleGenerate} className="assistant-form">
          <label className="field">
            Yêu cầu hỗ trợ
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Nhập yêu cầu soạn báo cáo, thông báo hoặc hướng dẫn tra cứu..."
            />
          </label>
          <div className="toolbar-row">
            <button type="submit" className="btn">
              Tạo bản nháp nội bộ
            </button>
            <button type="button" className="btn secondary" onClick={handleCopy}>
              {copied ? "Đã sao chép ✓" : "Sao chép kết quả"}
            </button>
          </div>
        </form>

        <div className="assistant-output">
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            KẾT QUẢ BẢN NHÁP (CHỈ DÙNG THAM KHẢO)
          </div>
          <pre>{output}</pre>
        </div>
      </section>

      <aside className="assistant-side">
        <div className="card">
          <h2>Số liệu tổng hợp ẩn danh</h2>
          <p className="muted">Chỉ thống kê số lượng, không đưa họ tên hay thông tin cá nhân vào ngữ cảnh AI.</p>
          <ul className="stat-list">
            <li><span>Hộ gia đình</span><strong>{stats.households}</strong></li>
            <li><span>Nhân khẩu liên kết</span><strong>{stats.residents}</strong></li>
            <li><span>Quân sự</span><strong>{stats.military}</strong></li>
            <li><span>Đoàn thanh niên</span><strong>{stats.youth}</strong></li>
            <li><span>Đất đai</span><strong>{stats.land}</strong></li>
            <li><span>Văn bản</span><strong>{stats.documents}</strong></li>
          </ul>
        </div>

        <div className="card section">
          <h2>Chính sách kết nối AI ngoài</h2>
          <p className="muted">
            Các nhà cung cấp dự kiến (OpenAI, Claude, Gemini, Perplexity) hiện giữ ở trạng thái ngắt kết nối theo chính sách bảo mật. Chỉ kích hoạt khi quản trị viên cấu hình khóa máy chủ và hoàn tất đánh giá dữ liệu.
          </p>
          <span className="pill">API ngoài: Đang tắt</span>
        </div>
      </aside>
    </div>
  );
}
