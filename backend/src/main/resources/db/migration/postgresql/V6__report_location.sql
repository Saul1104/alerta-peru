-- Ubicación del incidente (GPS o elegida en el mapa). Opcional: reportes antiguos quedan sin ella.
ALTER TABLE reports ADD COLUMN latitude DOUBLE PRECISION;
ALTER TABLE reports ADD COLUMN longitude DOUBLE PRECISION;
