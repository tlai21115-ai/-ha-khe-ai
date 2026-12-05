import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import { BackupRestorePanel } from "@/app/components/BackupRestorePanel";
import { UserCreateForm } from "@/app/components/UserCreateForm";
import { ChangePasswordForm } from "@/app/components/ChangePasswordForm";
import { FullscreenModuleShell } from "@/app/components/FullscreenModuleShell";
import { hasExternalEmailProvider } from "@/app/lib/mailer";
import {
  changeUserRoleAction,
  toggleUserActiveAction,
} from "@/app/dashboard/settings/actions";

export default async function SettingsPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const isAdmin = user.role === "ADMIN";
  const configuredOwnerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const displayUserEmail = (id: string, email: string) =>
    id === "hakhe-official-owner" && configuredOwnerEmail ? configuredOwnerEmail : email;

  const [users, logs] = isAdmin
    ? await Promise.all([
        prisma.user.findMany({
          orderBy: [{ createdAt: "asc" }],
          select: { id: true, email: true, displayName: true, role: true, active: true, createdAt: true },
        }),
        prisma.auditLog.findMany({
          take: 40,
          orderBy: [{ createdAt: "desc" }],
          include: { user: { select: { displayName: true, email: true } } },
        }),
      ])
    : [[], []];

  return (
    <FullscreenModuleShell eyebrow="HỆ THỐNG & AN TOÀN DỮ LIỆU" title="Bảo mật, sao lưu & cài đặt">
      <section id="security" className="settings-grid">
        <div className="card">
          <div className="sectionhead">
            <h2>Tài khoản hiện tại</h2>
            <span className="pill">{user.role}</span>
          </div>
          <p><strong>Họ tên hiển thị:</strong> {user.displayName}</p>
          <p><strong>Email:</strong> {user.email}</p>
          <div className="toolbar-row" style={{ marginTop: 12 }}>
            <ThemeToggle variant="segmented" />
          </div>
        </div>

        <div className="card">
          <div className="sectionhead">
            <h2>Trạng thái bảo mật &amp; Smart Update Center</h2>
            <span className="pill" translate="no">8.0.0 OFFICIAL</span>
          </div>
          <ul className="stat-list">
            <li>
              <span>Phiên bản hệ sinh thái</span>
              <strong>HÀ KHÊ AI 8.0.0 OFFICIAL (Smart Suite)</strong>
            </li>
            <li>
              <span>Cơ sở dữ liệu PostgreSQL / Supabase</span>
              <strong>{process.env.DATABASE_URL ? "Đã cấu hình (Bảo toàn dữ liệu)" : "Chưa cấu hình"}</strong>
            </li>
            <li>
              <span>Khóa phiên JWT (HS256)</span>
              <strong>{(process.env.AUTH_SECRET?.length ?? 0) >= 32 ? "Đạt chuẩn (≥32 ký tự)" : "Chưa đạt"}</strong>
            </li>
            <li>
              <span>Kết nối AI bên ngoài</span>
              <strong>Đang tắt (An toàn PII)</strong>
            </li>
            <li>
              <span>Sao lưu & phục hồi JSON</span>
              <strong>Có kiểm tra SHA-256</strong>
            </li>
            <li>
              <span>Email khôi phục mật khẩu</span>
              <strong>{hasExternalEmailProvider() ? "Đã cấu hình SMTP/Resend" : "Chưa gắn biến SMTP/Resend"}</strong>
            </li>
          </ul>
        </div>
      </section>

      <section id="change-password" className="card section">
        <div className="sectionhead">
          <h2>Đổi mật khẩu tài khoản</h2>
          <span className="pill">Bảo mật phiên</span>
        </div>
        <p className="muted">
          Mật khẩu mới tối thiểu 12 ký tự. Mọi thao tác đổi mật khẩu được ghi vào nhật ký bảo mật và vô hiệu hóa các liên kết khôi phục cũ.
        </p>
        <ChangePasswordForm />
      </section>

      {isAdmin ? (
        <>
          <section id="backup" className="card section">
            <div className="sectionhead">
              <h2>Sao lưu & phục hồi dữ liệu</h2>
              <span className="pill">Chỉ ADMIN</span>
            </div>
            <p className="muted">
              Xuất toàn bộ 8 bảng dữ liệu nghiệp vụ ra tệp JSON kèm mã kiểm tra toàn vẹn SHA-256. Luôn kiểm tra tệp sao lưu trước khi phục hồi.
            </p>
            <BackupRestorePanel />
          </section>

          <section id="users" className="card section">
            <div className="sectionhead">
              <h2>Quản lý người dùng & phân quyền</h2>
              <span className="pill">{users.length} tài khoản</span>
            </div>

            <UserCreateForm />

            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tên hiển thị</th>
                    <th>Email</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const locked = u.id === "hakhe-official-owner" || u.id === user.id;
                    const shownEmail = displayUserEmail(u.id, u.email);
                    return (
                      <tr key={u.id}>
                        <td>{u.displayName}</td>
                        <td>{shownEmail}</td>
                        <td>{u.role}</td>
                        <td>{u.active ? "Đang hoạt động" : "Đã khóa"}</td>
                        <td>
                          {locked ? (
                            <span className="muted">Tài khoản được bảo vệ</span>
                          ) : (
                            <div className="toolbar-row">
                              <form action={changeUserRoleAction} className="toolbar-row">
                                <input type="hidden" name="userId" value={u.id} />
                                <select name="role" defaultValue={u.role} aria-label={`Vai trò của ${u.email}`}>
                                  <option value="VIEWER">VIEWER</option>
                                  <option value="EDITOR">EDITOR</option>
                                  <option value="ADMIN">ADMIN</option>
                                </select>
                                <button className="btn secondary" type="submit">
                                  Lưu quyền
                                </button>
                              </form>
                              <form action={toggleUserActiveAction}>
                                <input type="hidden" name="userId" value={u.id} />
                                <button className={u.active ? "btn danger" : "btn secondary"} type="submit">
                                  {u.active ? "Khóa" : "Mở khóa"}
                                </button>
                              </form>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section id="audit" className="card section">
            <div className="sectionhead">
              <h2>Nhật ký thao tác & bảo mật</h2>
              <span className="pill">{logs.length} bản ghi gần nhất</span>
            </div>
            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Thời gian (VN)</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Đối tượng</th>
                    <th>Mã tham chiếu</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        {log.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                      </td>
                      <td>{log.user?.displayName || log.user?.email || "Hệ thống"}</td>
                      <td>{log.action}</td>
                      <td>{log.entity}</td>
                      <td>{log.entityId || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section id="backup" className="card section">
          <h2>Sao lưu, phục hồi & quản trị tài khoản</h2>
          <p className="muted">
            Chức năng sao lưu toàn hệ thống, quản lý người dùng và xem nhật ký bảo mật chỉ dành cho tài khoản có vai trò ADMIN.
          </p>
        </section>
      )}
    </FullscreenModuleShell>
  );
}
