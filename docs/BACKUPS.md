# Backups

A GitHub Action (`.github/workflows/backup.yml`; the file starts life as `docs/backup-workflow.yml`, move it there) dumps the database every Sunday night, encrypts it, and keeps it for 30 days under **Actions → Database backup → Artifacts**.

What's included: all NoktoPrep tables (`public` schema) and accounts (`auth` schema). Profile photos (Storage) are not included.

## Run a backup now
GitHub → repo → **Actions** → **Database backup** → **Run workflow**.

## Restore (Windows PowerShell, needs Git for Windows and PostgreSQL 17 client tools)
1. Download the artifact zip from the Action run and unzip it: you get `noktoprep-YYYY-MM-DD.dump.enc`.
2. Decrypt it (Git Bash has `openssl`):
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in noktoprep-YYYY-MM-DD.dump.enc -out noktoprep.dump
   ```
   It asks for your `BACKUP_PASSPHRASE`.
3. Restore into a **new or empty** Supabase project (never over live data without a fresh backup first):
   ```bash
   pg_restore --no-owner --no-privileges --clean --if-exists -d "<new project's connection string>" noktoprep.dump
   ```
