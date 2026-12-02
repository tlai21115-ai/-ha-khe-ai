export type AppGroupKey = "operations" | "tools" | "system";

export type AppCardIcon =
  | "military"
  | "households"
  | "youth"
  | "land"
  | "social"
  | "socialposts"
  | "documents"
  | "assistant"
  | "search"
  | "calendar"
  | "security"
  | "backup"
  | "audit";

export type AppCardItem = {
  key: string;
  group: AppGroupKey;
  title: string;
  subtitle: string;
  href: string;
  icon: AppCardIcon;
  theme: string;
  countKey?:
    | "militaryRecord"
    | "household"
    | "youthMember"
    | "landRecord"
    | "socialAccount"
    | "socialPost"
    | "documentRecord"
    | "auditLog";
};

export const APP_GROUPS: { key: AppGroupKey; label: string; badge: string; desc: string }[] = [
  {
    key: "operations",
    label: "Nghiệp vụ",
    badge: "7 phân hệ",
    desc: "Quản lý dữ liệu thôn, hồ sơ cư trú, quân sự, đoàn thể, đất đai và văn bản.",
  },
  {
    key: "tools",
    label: "Công cụ",
    badge: "3 tiện ích",
    desc: "Trợ lý AI nội bộ, tra cứu gia phả thông minh và tiện ích lịch – thời tiết.",
  },
  {
    key: "system",
    label: "Hệ thống",
    badge: "3 quản trị",
    desc: "Phân quyền tài khoản, sao lưu có kiểm tra toàn vẹn, phục hồi và nhật ký.",
  },
];

export const APP_CARDS: AppCardItem[] = [
  {
    key: "military",
    group: "operations",
    title: "Quản lý quân sự",
    subtitle: "Theo dõi độ tuổi, đăng ký, khám tuyển và kết quả.",
    href: "/dashboard/military",
    icon: "military",
    theme: "theme-military",
    countKey: "militaryRecord",
  },
  {
    key: "households",
    group: "operations",
    title: "Hộ gia đình",
    subtitle: "Quản lý chủ hộ, nhân khẩu liên kết và quan hệ gia đình.",
    href: "/dashboard/households",
    icon: "households",
    theme: "theme-households",
    countKey: "household",
  },
  {
    key: "youth",
    group: "operations",
    title: "Đoàn thanh niên",
    subtitle: "Đoàn viên, chi đoàn, chức vụ và tình trạng sinh hoạt.",
    href: "/dashboard/youth",
    icon: "youth",
    theme: "theme-youth",
    countKey: "youthMember",
  },
  {
    key: "land",
    group: "operations",
    title: "Hồ sơ đất đai",
    subtitle: "Số tờ bản đồ, số thửa, diện tích và tài liệu tham chiếu.",
    href: "/dashboard/land",
    icon: "land",
    theme: "theme-land",
    countKey: "landRecord",
  },
  {
    key: "social",
    group: "operations",
    title: "Mạng xã hội",
    subtitle: "Trang, nhóm Facebook/Zalo cộng đồng và người phụ trách.",
    href: "/dashboard/social",
    icon: "social",
    theme: "theme-social",
    countKey: "socialAccount",
  },
  {
    key: "socialposts",
    group: "operations",
    title: "Nội dung & lịch đăng",
    subtitle: "Lập kế hoạch bài viết, chiến dịch truyền thông thôn.",
    href: "/dashboard/socialposts",
    icon: "socialposts",
    theme: "theme-posts",
    countKey: "socialPost",
  },
  {
    key: "documents",
    group: "operations",
    title: "Văn bản – báo cáo",
    subtitle: "Theo dõi công văn đến/đi, kế hoạch, xuất Excel & Word.",
    href: "/dashboard/documents",
    icon: "documents",
    theme: "theme-documents",
    countKey: "documentRecord",
  },
  {
    key: "assistant",
    group: "tools",
    title: "Trợ lý AI",
    subtitle: "Tổng hợp số liệu ẩn danh và soạn mẫu văn bản an toàn.",
    href: "/dashboard/assistant",
    icon: "assistant",
    theme: "theme-assistant",
  },
  {
    key: "smart-search",
    group: "tools",
    title: "Tra cứu gia phả",
    subtitle: "Tìm nhanh theo tên không dấu, ngày sinh hoặc bố/mẹ.",
    href: "/dashboard#smart-search",
    icon: "search",
    theme: "theme-search",
  },
  {
    key: "widgets",
    group: "tools",
    title: "Lịch vạn niên & Thời tiết",
    subtitle: "Âm lịch, Can Chi, giờ hoàng đạo và dự báo thời tiết.",
    href: "/dashboard#live-widgets",
    icon: "calendar",
    theme: "theme-calendar",
  },
  {
    key: "security",
    group: "system",
    title: "Bảo mật & Tài khoản",
    subtitle: "Quản trị tài khoản, phân quyền ADMIN/EDITOR/VIEWER.",
    href: "/dashboard/settings#security",
    icon: "security",
    theme: "theme-security",
  },
  {
    key: "backup",
    group: "system",
    title: "Sao lưu & Phục hồi",
    subtitle: "Xuất JSON có mã kiểm tra SHA-256 và khôi phục an toàn.",
    href: "/dashboard/settings#backup",
    icon: "backup",
    theme: "theme-backup",
  },
  {
    key: "audit",
    group: "system",
    title: "Nhật ký thao tác",
    subtitle: "Theo dõi đăng nhập và lịch sử thay đổi dữ liệu.",
    href: "/dashboard/settings#audit",
    icon: "audit",
    theme: "theme-audit",
    countKey: "auditLog",
  },
];
