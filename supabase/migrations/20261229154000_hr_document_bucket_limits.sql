INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hr-documents',
  'hr-documents',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'text/csv'
  ]
)
ON CONFLICT (id) DO UPDATE
SET file_size_limit = GREATEST(COALESCE(storage.buckets.file_size_limit, 0), EXCLUDED.file_size_limit),
    allowed_mime_types = CASE
      WHEN storage.buckets.allowed_mime_types IS NULL THEN NULL
      ELSE ARRAY(
        SELECT DISTINCT mime_type
        FROM UNNEST(storage.buckets.allowed_mime_types || EXCLUDED.allowed_mime_types) AS supported(mime_type)
      )
    END;
