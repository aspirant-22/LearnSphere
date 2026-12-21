/**
 * @AUTHOR: Garima Mittal
 * @FILE: documentProcessingService.js
 * @RESPONSIBILITY: Extracts text from PDF and DOCX files with page tracking, splits content into overlapping chunks, persists idempotently, and triggers Gemini embedding generation.
 * @DEPENDENCIES: fs, pdf-parse, mammoth, Document, DocumentChunk, privateStorageService, vectorRetrievalService, apiError
 */

const fs = require("fs");
const { PDFParse } = require("pdf-parse");
const mammoth = require("mammoth");
const Document = require("../models/documentModel");
const DocumentChunk = require("../models/documentChunkModel");
const { resolvePrivateDocumentPath } = require("./privateStorageService");
const { generateEmbeddingsForTexts } = require("./vectorRetrievalService");
const ApiError = require("../utils/apiError");

const MINIMUM_MEANINGFUL_CHARACTERS = 50;
const TARGET_CHUNK_SIZE_CHARS = 900;
const CHUNK_OVERLAP_CHARS = 150;

// Prevent overlapping background runs for the same document within one process.
const activeProcessingDocumentIds = new Set();

function cleanExtractedText(rawText) {
  return String(rawText || "")
    .replace(/\0/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function countMeaningfulCharacters(text) {
  // Count alphanumeric characters so whitespace, page numbers, or punctuation alone cannot pass.
  const matchedCharacters = String(text || "").match(/[a-zA-Z0-9]/g);
  return matchedCharacters ? matchedCharacters.length : 0;
}

async function extractPagesFromPdfBuffer(fileBuffer) {
  const pdfParser = new PDFParse({ data: fileBuffer });
  try {
    const parsedResult = await pdfParser.getText();
    const rawPages = Array.isArray(parsedResult?.pages) ? parsedResult.pages : [];

    const pageSegments = rawPages
      .map((pageEntry, index) => ({
        pageNumber: Number(pageEntry?.num) || index + 1,
        text: cleanExtractedText(pageEntry?.text || ""),
      }))
      .filter((segment) => segment.text.length > 0);

    const totalPages =
      Number(parsedResult?.total) ||
      (rawPages.length > 0 ? rawPages.length : pageSegments.length);

    if (pageSegments.length === 0) {
      const fallbackText = cleanExtractedText(parsedResult?.text || "");
      if (fallbackText) {
        pageSegments.push({ pageNumber: 1, text: fallbackText });
      }
    }

    return {
      pageSegments,
      pageCount: Math.max(totalPages, 0),
    };
  } finally {
    if (typeof pdfParser.destroy === "function") {
      await pdfParser.destroy();
    }
  }
}

async function extractPagesFromDocxBuffer(fileBuffer) {
  const extractionResult = await mammoth.extractRawText({ buffer: fileBuffer });
  const cleanedText = cleanExtractedText(extractionResult?.value || "");

  return {
    pageSegments: cleanedText ? [{ pageNumber: 1, text: cleanedText }] : [],
    pageCount: cleanedText ? 1 : 0,
  };
}

async function extractTextFromUploadedDocument(absoluteFilePath, extension) {
  const normalizedExtension = String(extension || "").toLowerCase();

  // Legacy binary .doc files cannot be parsed reliably without native LibreOffice tooling.
  if (normalizedExtension === ".doc") {
    throw new ApiError(
      422,
      "Legacy .doc format is not supported for automatic text extraction. Please save or convert this file to .docx or text-based .pdf and upload again.",
      "LEGACY_DOC_UNSUPPORTED"
    );
  }

  if (!fs.existsSync(absoluteFilePath)) {
    throw new ApiError(
      404,
      "Uploaded document file was not found in private storage.",
      "DOCUMENT_FILE_MISSING"
    );
  }

  const fileBuffer = fs.readFileSync(absoluteFilePath);
  let extractionOutput;

  if (normalizedExtension === ".pdf") {
    extractionOutput = await extractPagesFromPdfBuffer(fileBuffer);
  } else if (normalizedExtension === ".docx") {
    extractionOutput = await extractPagesFromDocxBuffer(fileBuffer);
  } else {
    throw new ApiError(
      400,
      `Unsupported document format "${normalizedExtension}". Upload a .pdf or .docx file.`,
      "UNSUPPORTED_DOCUMENT_FORMAT"
    );
  }

  const combinedText = extractionOutput.pageSegments
    .map((segment) => segment.text)
    .join("\n\n");
  const meaningfulCharacterCount = countMeaningfulCharacters(combinedText);

  // Scanned or image-only PDFs yield almost no selectable text and must fail cleanly instead of indexing noise.
  if (meaningfulCharacterCount < MINIMUM_MEANINGFUL_CHARACTERS) {
    throw new ApiError(
      422,
      `Only ${meaningfulCharacterCount} readable characters were extracted (minimum ${MINIMUM_MEANINGFUL_CHARACTERS} required). This appears to be a scanned or image-only document. Please upload a text-based PDF (or run OCR first) or convert it to .docx.`,
      "SCANNED_OR_EMPTY_DOCUMENT"
    );
  }

  return {
    pageSegments: extractionOutput.pageSegments,
    pageCount: Math.max(extractionOutput.pageCount, 1),
    meaningfulCharacterCount,
  };
}

function buildPageRangeMap(pageSegments) {
  const pageRanges = [];
  let cursorOffset = 0;
  let combinedText = "";

  for (let index = 0; index < pageSegments.length; index += 1) {
    const segment = pageSegments[index];
    const segmentText = cleanExtractedText(segment.text);
    if (!segmentText) {
      continue;
    }

    if (combinedText.length > 0) {
      combinedText += "\n\n";
      cursorOffset += 2;
    }

    const startOffset = cursorOffset;
    const endOffset = startOffset + segmentText.length;
    pageRanges.push({
      pageNumber: segment.pageNumber || 1,
      startOffset,
      endOffset,
    });

    combinedText += segmentText;
    cursorOffset = endOffset;
  }

  return { combinedText, pageRanges };
}

function resolvePageForOffset(pageRanges, targetOffset, fallbackPage = 1) {
  if (pageRanges.length === 0) {
    return fallbackPage;
  }

  for (let index = 0; index < pageRanges.length; index += 1) {
    const range = pageRanges[index];
    if (targetOffset < range.startOffset) {
      // Offset sits in the separator immediately before this page; attribute it to the preceding page.
      return index > 0 ? pageRanges[index - 1].pageNumber : range.pageNumber;
    }
    if (targetOffset >= range.startOffset && targetOffset <= range.endOffset) {
      return range.pageNumber;
    }
  }

  return pageRanges[pageRanges.length - 1].pageNumber;
}

function findNaturalChunkBoundary(text, startIndex, idealEndIndex) {
  if (idealEndIndex >= text.length) {
    return text.length;
  }

  const minAcceptableEnd = startIndex + Math.floor((idealEndIndex - startIndex) * 0.6);
  const searchWindow = text.slice(minAcceptableEnd, idealEndIndex);

  const paragraphBreakOffset = searchWindow.lastIndexOf("\n\n");
  if (paragraphBreakOffset !== -1) {
    return minAcceptableEnd + paragraphBreakOffset + 2;
  }

  const lineBreakOffset = searchWindow.lastIndexOf("\n");
  if (lineBreakOffset !== -1) {
    return minAcceptableEnd + lineBreakOffset + 1;
  }

  const sentenceBreakOffset = Math.max(
    searchWindow.lastIndexOf(". "),
    searchWindow.lastIndexOf("? "),
    searchWindow.lastIndexOf("! ")
  );
  if (sentenceBreakOffset !== -1) {
    return minAcceptableEnd + sentenceBreakOffset + 2;
  }

  const wordBreakOffset = searchWindow.lastIndexOf(" ");
  if (wordBreakOffset !== -1) {
    return minAcceptableEnd + wordBreakOffset + 1;
  }

  return idealEndIndex;
}

function splitTextIntoOverlappingChunks(
  pageSegments,
  targetChunkSize = TARGET_CHUNK_SIZE_CHARS,
  overlapSize = CHUNK_OVERLAP_CHARS
) {
  const safeOverlap = Math.min(Math.max(overlapSize, 0), Math.floor(targetChunkSize / 2));
  const { combinedText, pageRanges } = buildPageRangeMap(pageSegments);

  if (!combinedText) {
    return [];
  }

  const chunks = [];
  let startIndex = 0;

  while (startIndex < combinedText.length) {
    const idealEndIndex = Math.min(startIndex + targetChunkSize, combinedText.length);
    const endIndex = findNaturalChunkBoundary(combinedText, startIndex, idealEndIndex);
    const chunkText = combinedText.slice(startIndex, endIndex).trim();

    if (chunkText.length > 0) {
      const pageStart = resolvePageForOffset(pageRanges, startIndex, 1);
      const pageEnd = Math.max(
        pageStart,
        resolvePageForOffset(pageRanges, Math.max(startIndex, endIndex - 1), pageStart)
      );

      chunks.push({
        chunkIndex: chunks.length,
        text: chunkText,
        pageStart,
        pageEnd,
      });
    }

    if (endIndex >= combinedText.length) {
      break;
    }

    // Preserve ~150 characters of overlap so concepts spanning boundaries remain retrievable.
    const nextStartCandidate = Math.max(0, endIndex - safeOverlap);
    startIndex = nextStartCandidate > startIndex ? nextStartCandidate : endIndex;
  }

  return chunks;
}

async function replaceDocumentChunksIdempotently({
  documentId,
  courseId,
  chunkRecords,
  embeddings,
  actorUserId = null,
}) {
  if (chunkRecords.length !== embeddings.length) {
    throw new Error(
      `Chunk/embedding count mismatch: ${chunkRecords.length} chunks vs ${embeddings.length} embeddings.`
    );
  }

  // Idempotency guarantee: remove any previous chunks for this document before inserting fresh ones.
  await DocumentChunk.deleteMany({ documentId });

  const chunkDocumentsToInsert = chunkRecords.map((chunkRecord, index) => ({
    courseId,
    documentId,
    chunkIndex: chunkRecord.chunkIndex,
    text: chunkRecord.text,
    embedding: embeddings[index],
    pageStart: chunkRecord.pageStart,
    pageEnd: chunkRecord.pageEnd,
    updatedBy: actorUserId,
  }));

  await DocumentChunk.insertMany(chunkDocumentsToInsert, { ordered: true });
  return chunkDocumentsToInsert.length;
}

async function processDocumentPipeline(documentId, actorUserId = null) {
  const studyDocument = await Document.findById(documentId);
  if (!studyDocument) {
    return null;
  }

  studyDocument.processingStatus = "Processing";
  studyDocument.processingError = "";
  if (actorUserId) {
    studyDocument.updatedBy = actorUserId;
  }
  await studyDocument.save();

  try {
    const absoluteFilePath = resolvePrivateDocumentPath(studyDocument.storedFileName);
    const { pageSegments, pageCount } = await extractTextFromUploadedDocument(
      absoluteFilePath,
      studyDocument.extension
    );

    const chunkRecords = splitTextIntoOverlappingChunks(pageSegments);
    if (chunkRecords.length === 0) {
      throw new ApiError(
        422,
        "Document text could not be segmented into searchable chunks.",
        "EMPTY_CHUNK_OUTPUT"
      );
    }

    // Generate embeddings before touching existing DB chunks so transient API errors never wipe valid indices.
    const chunkTexts = chunkRecords.map((record) => record.text);
    const chunkEmbeddings = await generateEmbeddingsForTexts(chunkTexts);

    const insertedChunkCount = await replaceDocumentChunksIdempotently({
      documentId: studyDocument._id,
      courseId: studyDocument.courseId,
      chunkRecords,
      embeddings: chunkEmbeddings,
      actorUserId,
    });

    studyDocument.processingStatus = "Processed";
    studyDocument.processingError = "";
    studyDocument.pageCount = pageCount;
    studyDocument.chunkCount = insertedChunkCount;
    studyDocument.processedAt = new Date();
    if (actorUserId) {
      studyDocument.updatedBy = actorUserId;
    }
    await studyDocument.save();

    return studyDocument;
  } catch (processingError) {
    const errorMessage =
      processingError?.message ||
      "Document processing failed due to an unexpected error. Please retry or upload a valid file.";

    console.error(
      `[LearnSphere Processing Error] Document ${documentId}:`,
      errorMessage
    );

    studyDocument.processingStatus = "Failed";
    studyDocument.processingError = String(errorMessage).slice(0, 600);
    studyDocument.processedAt = null;
    if (actorUserId) {
      studyDocument.updatedBy = actorUserId;
    }
    await studyDocument.save();

    return studyDocument;
  }
}

function scheduleDocumentProcessing(documentId, actorUserId = null) {
  const documentKey = String(documentId);
  if (activeProcessingDocumentIds.has(documentKey)) {
    return;
  }

  activeProcessingDocumentIds.add(documentKey);

  setImmediate(async () => {
    try {
      await processDocumentPipeline(documentId, actorUserId);
    } catch (unexpectedError) {
      console.error(
        `[LearnSphere Processing Error] Unhandled pipeline failure for ${documentKey}:`,
        unexpectedError.message
      );
    } finally {
      activeProcessingDocumentIds.delete(documentKey);
    }
  });
}

module.exports = {
  MINIMUM_MEANINGFUL_CHARACTERS,
  TARGET_CHUNK_SIZE_CHARS,
  CHUNK_OVERLAP_CHARS,
  cleanExtractedText,
  countMeaningfulCharacters,
  extractTextFromUploadedDocument,
  splitTextIntoOverlappingChunks,
  replaceDocumentChunksIdempotently,
  processDocumentPipeline,
  scheduleDocumentProcessing,
};
