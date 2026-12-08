-- Metabase ke liye sirf-parhne wala Postgres user. Password `-v pw=...` se aata hai (docs/METABASE.md), file mein nahi.
-- Dobara chalana mehfooz hai (user pehle se ho to sirf password badalta hai).
SELECT 'CREATE ROLE metabase_ro LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'metabase_ro') \gexec
ALTER ROLE metabase_ro WITH LOGIN PASSWORD :'pw';
GRANT CONNECT ON DATABASE warehouse TO metabase_ro;
GRANT USAGE ON SCHEMA gold TO metabase_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA gold TO metabase_ro;
-- gold ki nayi tables (jo bazaaro user banaye) par bhi SELECT apne aap mile
ALTER DEFAULT PRIVILEGES FOR ROLE bazaaro IN SCHEMA gold GRANT SELECT ON TABLES TO metabase_ro;
