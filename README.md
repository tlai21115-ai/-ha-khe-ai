# HÀ KHÊ AI — Netlify + PostgreSQL

## Trạng thái
Bộ mã nguồn nền tảng nâng cấp (MVP kỹ thuật) cho 7 khu vực: tổng quan, quân sự, hộ gia đình, đoàn thanh niên, đất đai, mạng xã hội, văn bản và khu vực trợ lý AI. Các phân hệ quản lý có lưu/xóa hồ sơ, tìm danh sách gần nhất, xuất CSV; AI chưa kết nối nhà cung cấp. Chức năng nhập Excel, sửa trực tiếp từng bản ghi, thành viên hộ gia đình, quản lý người dùng trên giao diện, tải tệp và báo cáo nghiệp vụ chuyên sâu còn là phần tiếp theo.

## Công nghệ
- Next.js 15 App Router, deploy Netlify
- PostgreSQL managed (Neon hoặc Supabase)
- Prisma ORM
- Cookie phiên HttpOnly + JWT HS256
- Vai trò ADMIN / EDITOR / VIEWER; trang quản trị tài khoản và nhật ký thao tác
- Nhật ký đăng nhập và thao tác dữ liệu

## Cấu hình
1. Tạo PostgreSQL managed database ở Neon hoặc Supabase. Dùng connection string có SSL.
2. Tạo biến môi trường trong Netlify: `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`.
3. `AUTH_SECRET` là chuỗi ngẫu nhiên tối thiểu 32 ký tự. Không dùng `NEXT_PUBLIC_` cho bí mật.
4. Build command: `npm run build`. Publish directory do Next.js runtime / Netlify adapter quản lý; không publish thư mục `out`.
5. Cài package: `npm install`.
6. Sinh Prisma Client: `npx prisma generate`.
7. Tạo schema lần đầu: `npx prisma db push` (hoặc dùng migration đã review trong môi trường staging).
8. Tạo admin ban đầu: `npm run db:seed`.
9. Deploy lại website và kiểm tra đăng nhập, tạo hồ sơ thử nghiệm, xuất CSV, đăng xuất.

## Cảnh báo dữ liệu
- Không nhập dữ liệu thật của công dân trước khi kiểm thử quyền truy cập, backup/restore và chính sách lưu trữ.
- Chỉ tài khoản ADMIN/EDITOR được tạo hoặc xóa hồ sơ; VIEWER chỉ đọc.
- Không đưa API key vào mã nguồn hoặc trình duyệt.
- Dữ liệu quân sự, cư trú, đất đai có thể nhạy cảm. Giới hạn tài khoản được cấp, dùng mật khẩu riêng, bật MFA ở nhà cung cấp khi có, backup mã hóa và thử phục hồi.
- Các trạng thái trong phân hệ quân sự là ghi chú do người quản lý nhập, không tự xác định miễn/tạm hoãn/đủ điều kiện theo pháp luật.
- AI đang ở chế độ chưa kết nối. Không gửi dữ liệu cá nhân lên mô hình AI khi chưa có đánh giá và quy định phù hợp.

## Lệnh
- `npm run dev`
- `npm run build`
- `npx prisma generate`
- `npx prisma db push`
- `npm run db:seed`

## Netlify
Giữ nguyên URL Netlify hiện tại. Thay nội dung site bằng source này qua Git deploy hoặc Netlify CLI sau khi kiểm tra staging. Không thể cập nhật site đang live chỉ bằng cách tạo file ZIP; cần quyền truy cập tài khoản Netlify hoặc thao tác deploy từ phía chủ tài khoản.


## Trang thử nghiệm nhập liệu 8.2

Trang thử nghiệm được đặt tại `/ha-khe-ai-8.2-test.html` để mở trên bản deploy của nhánh này. Trang hỗ trợ xem trước dữ liệu CSV, TSV, TXT, JSON, XML và Excel; lọc trùng chính xác; rà soát hồ sơ dân cư và tải bản xuất.

**Giới hạn:** đây là bản thử nghiệm chạy riêng trong trình duyệt. Trang không dùng đăng nhập hay cơ sở dữ liệu của ứng dụng, không tự lưu hồ sơ khi đóng và không ghi dữ liệu vào Supabase/PostgreSQL. Chỉ dùng dữ liệu giả lập; không thay thế luồng nhập liệu trên website chính.
