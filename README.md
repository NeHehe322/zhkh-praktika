## Quick start

### Database

```powershell
# from the repository root; the script is idempotent (drops and recreates ZHKHSupport)
sqlcmd -S localhost -E -N o -f 65001 -i database\database.sql
# verify
sqlcmd -S localhost -E -N o -f 65001 -Q "USE ZHKHSupport; SELECT COUNT(*) FROM dbo.Orders;"
```

The script is already executed once and the database is populated (4 statuses,
4 categories, 8 services, 5 orders). Re-running it resets all data.

### Backend

```powershell
cd backend
dotnet run   # REST API on http://localhost:5000; OpenAPI at /openapi/v1.json
```

In Development the admin key is `dev-admin-key` (`Admin:Key` in
`appsettings.Development.json`); `admin.html` asks for it on first open and
keeps it in `sessionStorage`. `Admin:Key` is empty in `appsettings.json`, so
outside Development set it via env var `Admin__Key` or the admin API returns
`401`.

### Frontend

```powershell
# allowed origins in Development: http://localhost:5500, http://127.0.0.1:5500
python -m http.server 5500 --directory frontend
# open http://localhost:5500/index.html
