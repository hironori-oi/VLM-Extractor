// Data format contract (PRJ-002 lesson: raw base64 vs data URL explicit definition)
export const PDF_DATA_FORMAT = {
  // API response PDF data format: raw base64 (no data: prefix)
  API_RESPONSE: 'raw_base64',
  // Client-side display prefix
  DISPLAY_PREFIX: 'data:application/pdf;base64,',
  // Image prefix
  IMAGE_PREFIX: 'data:image/png;base64,',
} as const;

export const PDF_LIMITS = {
  MAX_FILE_SIZE: 30 * 1024 * 1024, // 30MB
  MAX_PAGES: 50,
  MAX_IMAGE_WIDTH: 2048,
  TARGET_DPI: 300,
} as const;
