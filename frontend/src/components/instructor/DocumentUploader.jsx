/**
 * @AUTHOR: Garima Mittal
 * @FILE: DocumentUploader.jsx
 * @RESPONSIBILITY: Drag-and-drop private document uploader with client-side type/size checks and live upload progress bar.
 * @DEPENDENCIES: react, lucide-react, courseService, formatters
 */

import { useRef, useState } from "react";
import { UploadCloud, FileText, ShieldCheck, AlertCircle } from "lucide-react";
import { uploadDocumentToCourse } from "../../services/courseService";
import { formatFileSize } from "../../utils/formatters";

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];
const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

function validateClientSideFile(candidateFile) {
  if (!candidateFile) {
    return "No file selected.";
  }

  const lowerFileName = candidateFile.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((extension) =>
    lowerFileName.endsWith(extension)
  );

  if (!hasAllowedExtension) {
    return "Unsupported file format. Please upload a .pdf, .doc, or .docx document.";
  }

  if (candidateFile.size <= 0) {
    return "The selected file appears to be empty.";
  }

  if (candidateFile.size > MAX_UPLOAD_SIZE_BYTES) {
    return `File exceeds the 10 MB limit (${formatFileSize(candidateFile.size)}).`;
  }

  return "";
}

export default function DocumentUploader({ courseId, onUploadSuccess }) {
  const fileInputRef = useRef(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressPercent, setUploadProgressPercent] = useState(0);
  const [activeFileName, setActiveFileName] = useState("");
  const [uploadError, setUploadError] = useState("");

  const processSelectedFile = async (selectedFile) => {
    setUploadError("");
    const validationError = validateClientSideFile(selectedFile);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setIsUploading(true);
    setActiveFileName(selectedFile.name);
    setUploadProgressPercent(0);

    try {
      const uploadedDocument = await uploadDocumentToCourse(
        courseId,
        selectedFile,
        (percentage) => setUploadProgressPercent(percentage)
      );
      setUploadProgressPercent(100);
      if (onUploadSuccess) {
        onUploadSuccess(uploadedDocument);
      }
    } catch (requestError) {
      const serverMessage =
        requestError?.response?.data?.message ||
        "Document upload failed. Verify file format and try again.";
      setUploadError(serverMessage);
    } finally {
      setIsUploading(false);
      setActiveFileName("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDropEvent = (dropEvent) => {
    dropEvent.preventDefault();
    setIsDraggingOver(false);
    if (isUploading) {
      return;
    }
    const droppedFile = dropEvent.dataTransfer.files?.[0];
    if (droppedFile) {
      processSelectedFile(droppedFile);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Upload Study Material
          </h3>
          <p className="text-xs text-slate-500">
            Private disk storage · Magic-byte verified · Max 10 MB
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Private Storage
        </span>
      </div>

      <div
        onDragOver={(dragEvent) => {
          dragEvent.preventDefault();
          if (!isUploading) {
            setIsDraggingOver(true);
          }
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDropEvent}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(keyboardEvent) => {
          if (
            !isUploading &&
            (keyboardEvent.key === "Enter" || keyboardEvent.key === " ")
          ) {
            fileInputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          isDraggingOver
            ? "border-brand-500 bg-brand-50/70"
            : "border-slate-300 bg-slate-50/70 hover:border-brand-400 hover:bg-brand-50/30"
        } ${isUploading ? "cursor-wait opacity-80" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(changeEvent) => {
            const chosenFile = changeEvent.target.files?.[0];
            if (chosenFile) {
              processSelectedFile(chosenFile);
            }
          }}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          {isUploading ? (
            <FileText className="h-6 w-6 animate-pulse" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        {isUploading ? (
          <div className="w-full max-w-xs">
            <p className="truncate text-sm font-medium text-slate-900">
              Uploading {activeFileName}...
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-200"
                style={{ width: `${uploadProgressPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-600 tabular-nums">
              {uploadProgressPercent}% uploaded
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium text-slate-900">
              Drop your document here, or{" "}
              <span className="text-brand-600 underline decoration-brand-200 underline-offset-2">
                browse files
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports PDF, DOCX, and DOC lecture notes or syllabi up to 10 MB.
            </p>
          </>
        )}
      </div>

      {uploadError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}
    </div>
  );
}
