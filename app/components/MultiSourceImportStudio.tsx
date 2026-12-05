"use client";

import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { undoImportBatchAction, type ExcelImportResult } from "@/actions";

type SourceTab = "file" | "quickgrid" | "clipboard" | "ocr" | "drive";

type FieldMeta = { key: string; label: string; required?: boolean };

type Props = {
  summaryLabel: string;
  description: string;
  submitLabel: string;
  confirmLabel: string;
  templateHref?: string;
  fields: readonly FieldMeta[];
  onRunAction: (prev: ExcelImportResult | null, formData: FormData) => Promise<ExcelImportResult>;
};

function parseGoogleDriveUrl(input: string): { kind: "sheet" | "doc" | "file"; id: string } | null {
  const s = input.trim();
  if (!s) return null;
  const sheet = /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/.exec(s);
  if (sheet) return { kind: "sheet", id: sheet[1] };
  const doc = /docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]{10,})/.exec(s);
  if (doc) return { kind: "doc", id: doc[1] };
  const file = /drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]{10,})/.exec(s);
  if (file) return { kind: "file", id: file[1] };
  return null;
}

function emptyRow(fields: readonly FieldMeta[]): Record<string, string> {
  const row: Record<string, string> = {};
  for (const f of fields) row[f.key] = "";
  return row;
}

export function MultiSourceImportStudio({
  summaryLabel,
  description,
  submitLabel,
  confirmLabel,
  templateHref,
  fields,
  onRunAction,
}: Props) {
  const [state, formAction, pending] = useActionState<ExcelImportResult | null, FormData>(
    onRunAction,
    null
  );
  const [tab, setTab] = useState<SourceTab>("file");
  const [confirmed, setConfirmed] = useState(false);
  const [clipboardText, setClipboardText] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState("");
  const [editedRows, setEditedRows] = useState<Record<string, string>[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFileNames, setSelectedFileNames] = useState<string[]>([]);
  const [undoResult, setUndoResult] = useState<ExcelImportResult | null>(null);
  const [undoPending, startUndo] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.previewRows && state.previewRows.length > 0) {
      // Load BOTH clean preview rows AND recoverable error rows so users can fix typos inline immediately!
      setEditedRows(state.previewRows);
      setUndoResult(null);
      if (!state.ok) setConfirmed(false);
    } else if (state?.mode === "import" && state.ok) {
      setEditedRows(null);
      setConfirmed(false);
      setUndoResult(null);
      setSelectedFileNames([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
    };
  }, [ocrPreviewUrl]);

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setClipboardText(text);
        setConfirmed(false);
        setEditedRows(null);
      }
    } catch {
      setOcrStatus("Trình duyệt chặn đọc bộ nhớ tạm tự động — hãy nhấn giữ vào ô văn bản và chọn Dán (Ctrl+V).");
    }
  }, []);

  const handleImagePick = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setConfirmed(false);
    setOcrPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setOcrStatus("Đang nhận diện văn bản cục bộ trên trình duyệt (không gửi ảnh ra ngoài)…");
    try {
      const w = window as unknown as {
        TextDetector?: new () => { detect: (img: ImageBitmap) => Promise<{ rawValue?: string }[]> };
      };
      if (w.TextDetector) {
        const bitmap = await createImageBitmap(file);
        const detector = new w.TextDetector();
        const blocks = await detector.detect(bitmap);
        bitmap.close();
        const extracted = blocks
          .map((b) => (b.rawValue ?? "").trim())
          .filter(Boolean)
          .join("\n");
        if (extracted) {
          setClipboardText(extracted);
          setOcrStatus("Đã tách văn bản cục bộ từ ảnh. Kiểm tra lại hàng tiêu đề cột tiếng Việt bên dưới rồi nhấn 'Kiểm tra dữ liệu'.");
          return;
        }
      }
      setOcrStatus(
        "Trình duyệt này chưa bật OCR cục bộ tự động. Trên iPhone Safari, nhấn giữ trực tiếp lên ảnh để sao chép văn bản (Live Text) rồi dán vào ô bên dưới — 100% không gửi ảnh công dân ra dịch vụ bên ngoài."
      );
    } catch {
      setOcrStatus("Không tách tự động được văn bản từ ảnh. Hãy dùng Live Text trên iPhone hoặc gõ/dán nội dung bảng vào khung bên dưới.");
    }
  }, []);

  const handleDropFiles = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (!dropped.length || !fileInputRef.current) return;
    try {
      const dt = new DataTransfer();
      for (const f of dropped.slice(0, 5)) dt.items.add(f);
      fileInputRef.current.files = dt.files;
      setSelectedFileNames(dropped.slice(0, 5).map((f) => f.name));
      setConfirmed(false);
      setEditedRows(null);
    } catch {}
  }, []);

  const openQuickGrid = useCallback(() => {
    setTab("quickgrid");
    setConfirmed(false);
    setEditedRows((prev) => (prev && prev.length > 0 ? prev : [emptyRow(fields), emptyRow(fields), emptyRow(fields)]));
  }, [fields]);

  const driveParsed = parseGoogleDriveUrl(driveUrl);
  const visibleFields: readonly FieldMeta[] =
    state?.previewFields && state.previewFields.length > 0 ? state.previewFields : fields;

  function updateCell(rowIdx: number, key: string, val: string) {
    setConfirmed(false);
    setEditedRows((prev) => {
      if (!prev) return prev;
      const copy = [...prev];
      copy[rowIdx] = { ...copy[rowIdx], [key]: val };
      return copy;
    });
  }

  function addQuickRow() {
    setConfirmed(false);
    setEditedRows((prev) => [...(prev ?? []), emptyRow(fields)]);
  }

  function removePreviewRow(rowIdx: number) {
    setConfirmed(false);
    setEditedRows((prev) => (prev ? prev.filter((_, idx) => idx !== rowIdx) : prev));
  }

  function handleUndo() {
    if (!state?.undoToken) return;
    const token = state.undoToken;
    startUndo(async () => {
      const res = await undoImportBatchAction(token);
      setUndoResult(res);
    });
  }

  return (
    <details className="excel-import-box">
      <summary>{summaryLabel}</summary>
      <div className="excel-import-inner">
        <p className="muted" style={{ marginTop: 0 }}>
          {description}
        </p>

        <div className="toolbar-row" style={{ marginBottom: 10 }}>
          {templateHref && (
            <a className="btn secondary" href={templateHref}>
              Tải mẫu Excel (.xlsx)
            </a>
          )}
          <span className="pill">Tự nhận diện tiêu đề dòng 1–5 · Giữ số 0 SĐT · Sửa lỗi ngay tại bảng · Hoàn tác</span>
        </div>

        <div className="import-tabs" role="tablist" aria-label="Chọn phương thức nhập liệu nhanh">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "file"}
            className={`import-tab-btn ${tab === "file" ? "is-active" : ""}`}
            onClick={() => {
              setTab("file");
              setConfirmed(false);
            }}
          >
            Kéo-thả / Chọn tệp
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "quickgrid"}
            className={`import-tab-btn ${tab === "quickgrid" ? "is-active" : ""}`}
            onClick={openQuickGrid}
          >
            + Nhập nhanh nhiều dòng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "clipboard"}
            className={`import-tab-btn ${tab === "clipboard" ? "is-active" : ""}`}
            onClick={() => {
              setTab("clipboard");
              setConfirmed(false);
            }}
          >
            Dán Clipboard
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ocr"}
            className={`import-tab-btn ${tab === "ocr" ? "is-active" : ""}`}
            onClick={() => {
              setTab("ocr");
              setConfirmed(false);
            }}
          >
            Ảnh &amp; OCR cục bộ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "drive"}
            className={`import-tab-btn ${tab === "drive" ? "is-active" : ""}`}
            onClick={() => setTab("drive")}
          >
            Google Drive
          </button>
        </div>

        {tab === "drive" ? (
          <div className="drive-helper-box">
            <label className="field">
              Dán liên kết Google Sheets / Google Docs / Google Drive
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/…"
                autoComplete="off"
              />
            </label>
            {driveParsed ? (
              <div className="toolbar-row" style={{ marginTop: 10 }}>
                {driveParsed.kind === "sheet" && (
                  <>
                    <a
                      className="btn"
                      href={`https://docs.google.com/spreadsheets/d/${driveParsed.id}/export?format=xlsx`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Tải về dạng Excel (.xlsx)
                    </a>
                    <a
                      className="btn secondary"
                      href={`https://docs.google.com/spreadsheets/d/${driveParsed.id}/export?format=csv`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Tải CSV
                    </a>
                  </>
                )}
                {driveParsed.kind === "doc" && (
                  <a
                    className="btn"
                    href={`https://docs.google.com/document/d/${driveParsed.id}/export?format=docx`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Tải về dạng Word (.docx)
                  </a>
                )}
                {driveParsed.kind === "file" && (
                  <a
                    className="btn"
                    href={`https://drive.google.com/uc?export=download&id=${driveParsed.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Tải tệp từ Google Drive
                  </a>
                )}
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setTab("file")}
                >
                  Chuyển sang tab Tệp để nạp →
                </button>
              </div>
            ) : (
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                Liên kết được chuyển thành nút tải trực tiếp qua phiên trình duyệt của bạn (không gửi mật khẩu Google hay tệp riêng tư qua máy chủ trung gian).
              </p>
            )}
          </div>
        ) : (
          <form action={formAction} className="backup-form">
            <input type="hidden" name="confirmed" value={confirmed ? "1" : "0"} />
            {editedRows && editedRows.length > 0 && (
              <input type="hidden" name="editedRowsJson" value={JSON.stringify(editedRows)} />
            )}

            {tab === "file" && (
              <div
                className={`dropzone-box ${dragging ? "is-dragging" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDropFiles}
              >
                <label className="field" style={{ margin: 0 }}>
                  <span>
                    Kéo-thả hoặc chọn tệp (.xlsx, .docx, .pdf, .csv, .tsv, .txt, .json, .xml, .zip)
                  </span>
                  <input
                    ref={fileInputRef}
                    name="excelFile"
                    type="file"
                    accept=".xlsx,.xls,.docx,.doc,.pdf,.csv,.tsv,.txt,.json,.xml,.zip"
                    multiple
                    required={!editedRows?.length}
                    onChange={(e) => {
                      const picked = Array.from(e.target.files ?? []).map((f) => f.name);
                      setSelectedFileNames(picked);
                      setConfirmed(false);
                      setEditedRows(null);
                    }}
                  />
                </label>
                {selectedFileNames.length > 0 && (
                  <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                    Đã chọn: {selectedFileNames.join(", ")}
                  </div>
                )}
              </div>
            )}

            {tab === "ocr" && (
              <div className="ocr-local-box">
                <label className="field">
                  Chọn hoặc chụp ảnh bảng danh sách (xử lý 100% cục bộ trên thiết bị)
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImagePick(e.target.files?.[0])}
                  />
                </label>
                {ocrPreviewUrl && (
                  <img
                    src={ocrPreviewUrl}
                    alt="Xem trước ảnh bảng dữ liệu cục bộ"
                    className="ocr-preview-img"
                  />
                )}
                {ocrStatus && (
                  <p className="muted" style={{ fontSize: 12, margin: "6px 0" }}>
                    {ocrStatus}
                  </p>
                )}
              </div>
            )}

            {(tab === "clipboard" || tab === "ocr") && (
              <div className="clipboard-box">
                <div className="toolbar-row" style={{ marginBottom: 6 }}>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={handlePasteFromClipboard}
                  >
                    Dán nhanh từ Clipboard
                  </button>
                  <span className="muted" style={{ fontSize: 12 }}>
                    Hàng đầu là tiêu đề cột tiếng Việt (Tab, phẩy, chấm phẩy, |, JSON hoặc XML)
                  </span>
                </div>
                <textarea
                  name="clipboardText"
                  rows={5}
                  value={clipboardText}
                  onChange={(e) => {
                    setClipboardText(e.target.value);
                    setConfirmed(false);
                    setEditedRows(null);
                  }}
                  placeholder={"Mã hộ\tChủ hộ\tĐịa chỉ\tĐiện thoại\nHK-101\tNguyễn Văn An\tXóm 1\t0912345678"}
                  required={!editedRows?.length}
                />
              </div>
            )}

            {editedRows && editedRows.length > 0 && visibleFields.length > 0 && (
              <div className="preview-edit-wrap">
                <div className="sectionhead" style={{ marginBottom: 8 }}>
                  <strong style={{ fontSize: 13 }}>
                    {tab === "quickgrid"
                      ? `Bảng nhập nhanh nhiều dòng (${editedRows.length} dòng)`
                      : `Xem trước & sửa lỗi trực tiếp (${editedRows.length} dòng)`}
                  </strong>
                  <div className="toolbar-row">
                    <button
                      type="button"
                      className="btn secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={addQuickRow}
                    >
                      + Thêm dòng
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() => {
                        setEditedRows(null);
                        setConfirmed(false);
                      }}
                    >
                      Xóa bảng
                    </button>
                  </div>
                </div>
                <div className="tablewrap">
                  <table className="table preview-edit-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        {visibleFields.map((f) => (
                          <th key={f.key}>
                            {f.label}
                            {f.required ? " *" : ""}
                          </th>
                        ))}
                        <th>Bỏ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editedRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="num-tabular">{idx + 1}</td>
                          {visibleFields.map((f) => (
                            <td key={f.key}>
                              <input
                                type="text"
                                value={row[f.key] ?? ""}
                                placeholder={f.required ? "Bắt buộc…" : ""}
                                aria-label={`Dòng ${idx + 1} - ${f.label}`}
                                onChange={(e) => updateCell(idx, f.key, e.target.value)}
                              />
                            </td>
                          ))}
                          <td>
                            <button
                              type="button"
                              className="btn secondary"
                              style={{ padding: "4px 8px", fontSize: 12 }}
                              onClick={() => removePreviewRow(idx)}
                              aria-label={`Bỏ dòng ${idx + 1}`}
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <label className="check-row">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              <span>{confirmLabel}</span>
            </label>

            <div className="toolbar-row">
              <button type="submit" name="mode" value="preview" className="btn secondary" disabled={pending}>
                {pending ? "Đang kiểm tra…" : "Kiểm tra dữ liệu"}
              </button>
              <button type="submit" name="mode" value="import" className="btn" disabled={pending || !confirmed}>
                {pending ? "Đang lưu…" : submitLabel}
              </button>
            </div>
          </form>
        )}

        {state && (
          <div
            role="status"
            aria-live="polite"
            className={state.ok ? "status-box ok" : "status-box err"}
            style={{ marginTop: 12 }}
          >
            <strong>{state.message}</strong>
            {state.matchedHeaders && state.matchedHeaders.length > 0 && (
              <div style={{ marginTop: 6, fontSize: 12 }}>
                Cột đã nhận diện: {state.matchedHeaders.join(", ")}
              </div>
            )}
            {state.duplicateDetails && state.duplicateDetails.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>Bản ghi trùng sẽ được bỏ qua:</div>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                  {state.duplicateDetails.map((dup, i) => (
                    <li key={i}>{dup}</li>
                  ))}
                </ul>
              </div>
            )}
            {state.errors && state.errors.length > 0 && (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                {state.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
            {state.ok && state.mode === "import" && state.undoToken && !undoResult?.ok && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={undoPending}
                  onClick={handleUndo}
                >
                  {undoPending
                    ? "Đang hoàn tác…"
                    : `↩ Hoàn tác lượt nhập này (${state.undoCount ?? state.importedCount ?? 0} bản ghi)`}
                </button>
              </div>
            )}
          </div>
        )}

        {undoResult && (
          <div
            role="status"
            aria-live="polite"
            className={undoResult.ok ? "status-box ok" : "status-box err"}
            style={{ marginTop: 10 }}
          >
            <strong>{undoResult.message}</strong>
          </div>
        )}
      </div>
    </details>
  );
}
