# Production Deployment Guide
## Project: Shree Krishna Gas Agency

Recommended Infrastructure:
- **Cloud Provider**: AWS
- **Region**: `ap-south-1` (Mumbai)
- **Virtual Server**: AWS Lightsail (2 GB RAM, 1 vCPU) or EC2 `t4g.small` Ubuntu 24.04 LTS
- **Database**: MongoDB Atlas M0 (Free Tier) to start; upgrade to Flex/Dedicated as data grows
- **File Storage**: AWS S3 Standard Bucket in `ap-south-1`

---

## 1. Server Setup on Ubuntu 24.04

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx git ufw

# Install PM2 Process Manager globally
sudo npm install -g pm2
```

---

## 2. Deploy Backend Code

```bash
# Clone repository
sudo mkdir -p /var/www/shree-krishna-gas
sudo chown -R $USER:$USER /var/www/shree-krishna-gas
cd /var/www/shree-krishna-gas

git clone <your-repo-url> .
cd backend

# Install dependencies and build
npm install --production=false
npm run build
```

---

## 3. Configure Environment Variables

Create `/var/www/shree-krishna-gas/backend/.env`:

```env
PORT=5000
NODE_ENV=production

# MongoDB Atlas Connection URI
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/shree_krishna_gas?retryWrites=true&w=majority

# Strong Random JWT Secret
JWT_SECRET=generate_a_64_character_random_hex_string_here
JWT_EXPIRES_IN=7d

# Initial Owner Credentials for Seeding
OWNER_NAME=Shree Krishna Gas Owner
OWNER_MOBILE=9876543210
OWNER_PASSWORD=StrongOwnerPassword2026!

# AWS S3 Configuration (ap-south-1 Mumbai)
AWS_REGION=ap-south-1
AWS_S3_BUCKET=shree-krishna-gas-documents-prod
AWS_ACCESS_KEY_ID=<your-aws-access-key-id>
AWS_SECRET_ACCESS_KEY=<your-aws-secret-access-key>
S3_URL_EXPIRY_SECONDS=900

CORS_ORIGIN=*
```

Run initial database seed:
```bash
npm run seed
```

---

## 4. Run Backend with PM2

```bash
pm2 start dist/index.js --name "skg-api" -i max
pm2 save
pm2 startup
```

---

## 5. Nginx Reverse Proxy & SSL Setup

Edit `/etc/nginx/sites-available/skg-agency`:

```nginx
server {
    server_name api.shreekrishnagas.in; # Or your server IP

    client_max_body_size 30M;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable site and install Certbot for free Let's Encrypt SSL:
```bash
sudo ln -s /etc/nginx/sites-available/skg-agency /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Install SSL
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.shreekrishnagas.in
```

---

## 6. Firewall Configuration
```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```
