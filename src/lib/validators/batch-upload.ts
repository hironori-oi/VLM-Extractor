/**
 * Batch upload validation utilities.
 */

const MAX_FILE_SIZE = 30 * 1024 * 1024; // 30MB per file
const MAX_FILES = 50;
const MAX_TOTAL_SIZE = 500 * 1024 * 1024; // 500MB total

export interface BatchFileValidation {
  file: File;
  valid: boolean;
  error?: string;
}

/**
 * Validate a batch of files for upload.
 * Returns per-file validation results.
 */
export function validateBatchFiles(files: File[]): {
  validFiles: File[];
  validations: BatchFileValidation[];
  batchError?: string;
} {
  const validations: BatchFileValidation[] = [];
  const validFiles: File[] = [];

  // Batch-level validation
  if (files.length === 0) {
    return { validFiles: [], validations: [], batchError: "No files provided" };
  }

  if (files.length > MAX_FILES) {
    return {
      validFiles: [],
      validations: [],
      batchError: `Maximum ${MAX_FILES} files allowed, got ${files.length}`,
    };
  }

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  if (totalSize > MAX_TOTAL_SIZE) {
    return {
      validFiles: [],
      validations: [],
      batchError: `Total file size exceeds maximum of ${MAX_TOTAL_SIZE / 1024 / 1024}MB`,
    };
  }

  // Per-file validation
  for (const file of files) {
    if (file.type !== "application/pdf") {
      validations.push({
        file,
        valid: false,
        error: "Only PDF files are accepted",
      });
      continue;
    }

    if (file.size > MAX_FILE_SIZE) {
      validations.push({
        file,
        valid: false,
        error: `File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      });
      continue;
    }

    if (file.size === 0) {
      validations.push({
        file,
        valid: false,
        error: "Empty file",
      });
      continue;
    }

    validations.push({ file, valid: true });
    validFiles.push(file);
  }

  return { validFiles, validations };
}
