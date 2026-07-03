import { query } from "../db/pool.js";

export async function createImportRecord(input: {
  fileName: string;
  fileType: string;
  rowsDetected: number;
  rowsImported: number;
  duplicates: number;
  missingEmail: number;
}) {
  const result = await query<{ id: string }>(
    `
    INSERT INTO imports (file_name, file_type, rows_detected, rows_imported, duplicates, missing_email)
    VALUES ($1,$2,$3,$4,$5,$6)
    RETURNING id
    `,
    [input.fileName, input.fileType, input.rowsDetected, input.rowsImported, input.duplicates, input.missingEmail]
  );
  return result.rows[0];
}
