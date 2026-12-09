# Deploy — TOEIC workspace on GCP e2-micro

VM hiện tại: `toeic` · `us-west1-a` · external IP **136.67.191.16** · Debian 13 · e2-micro (1GB + swap).

## 1. Firewall (GCP)

VPC network → Firewall: đảm bảo có ingress **tcp:80,443** từ `0.0.0.0/0` (thường là `default-allow-http` + `default-allow-https`). SSH 22 đã có.

## 2. Trên VM

```bash
sudo apt update && sudo apt install -y git
git clone https://github.com/HienHoang1101/toiec.git /opt/toeic
cd /opt/toeic
```

Upload `READING ETS 2026.pdf` (353MB) vào `/opt/toeic/` bằng nút **UPLOAD FILE** trên SSH browser (file nằm cạnh `Dockerfile`).

```bash
sudo bash deploy.sh
```

Script sẽ: thêm swap 2GB → cài Docker → tạo basic auth (in mật khẩu một lần) → build và chạy app + Caddy.

## 3. Truy cập

- URL: **https://136-67-191-16.sslip.io**
- User: `hien` · mật khẩu: in ở cuối `deploy.sh` (lưu lại; đổi bằng cách xoá `Caddyfile` rồi chạy lại).

## 4. Cập nhật app

```bash
cd /opt/toeic
git pull
sudo docker compose up -d --build
```

## 5. Backup

`data/toeic.db` chứa tiến độ SRS + lịch sử Reading:

```bash
sudo cp /opt/toeic/data/toeic.db ~/toeic-$(date +%F).db
```

## 6. Lưu ý

- PDF 353MB **không** nằm trong git/Docker image; nó là volume read-only.
- `data/` (SQLite + `page_cache/`) là volume; xoá container không mất dữ liệu.
- 1GB RAM: lần render trang đề đầu tiên có thể chậm; swap đã bật.
- IP ephemeral: nếu stop/start VM đổi IP, sửa dòng domain trong `Caddyfile` và `docker compose restart caddy`; hoặc giữ IP tĩnh (GCP).
- `Caddyfile` thật (chứa hash) bị gitignore; chỉ commit `Caddyfile.example`.
