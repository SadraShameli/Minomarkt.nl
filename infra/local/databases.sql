\set ON_ERROR_STOP on
\getenv medusa_password MEDUSA_DATABASE_PASSWORD
\getenv payload_password PAYLOAD_DATABASE_PASSWORD

CREATE ROLE medusa LOGIN PASSWORD :'medusa_password';
CREATE ROLE payload LOGIN PASSWORD :'payload_password';

CREATE DATABASE medusa OWNER medusa;
CREATE DATABASE payload OWNER payload;

REVOKE ALL ON DATABASE medusa FROM PUBLIC;
REVOKE ALL ON DATABASE payload FROM PUBLIC;
