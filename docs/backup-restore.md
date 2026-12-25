# Backup and restore

| Item | Choice |
|---|---|
| Databases | `pg_dump` hourly (14 days kept); SQLite copied alongside |
| Config and files | daily archive: reverse-proxy config, service units, container manifests (variable *names* only), uploads and asset folders |
| Whole-host | daily zip, 30 kept |
| Encryption | gpg (AES-256) for dumps, config and secrets; rclone `crypt` for large file folders (file names are encrypted too). Done **before** upload, so the cloud provider never holds plaintext |
| Off-site | a cloud drive via rclone |
| Restore kit | a plain-text runbook, unit files, container scripts, and the notes IT needs *before* restoring, stored beside the backups |
| Rehearsal | databases restored into scratch containers and row counts compared with production; virtual environments rebuilt; archive integrity tested |

Gotchas found:
- Retention judged by remote modification time: files copied out of containers keep old timestamps and are pruned immediately. Touch the file before upload.
- A container created with `docker run` and no compose file has its configuration only in your shell history. Write it down as a script and put it in the backup.
- A boot-time dependency on a network share can crash-loop the proxy. Resolve upstreams at request time and add a watchdog.
