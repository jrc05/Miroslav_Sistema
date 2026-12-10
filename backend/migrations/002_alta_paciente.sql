CREATE TABLE patients (
  id uuid PRIMARY KEY,
  record_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 150),
  cui text NOT NULL UNIQUE CHECK (cui ~ '^[0-9]{13}$'),
  phone text NOT NULL CHECK (phone ~ '^[+]?[0-9]{8,15}$'),
  created_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
