# Guide de Déploiement Hasfy en Production

Ce guide détaille les étapes pour déployer Hasfy en production.

## Prérequis

- Serveur Linux (Ubuntu 22.04 LTS recommandé)
- Node.js 18+ installé
- PostgreSQL 13+ installé
- OpenSearch 2.11 cluster configuré
- Google Cloud Storage bucket créé
- Nom de domaine configuré (ex: hasfy.fr)
- Certificats SSL (Let's Encrypt ou autre)

## 1. Préparation du Serveur

### 1.1 Mise à jour du système

```bash
sudo apt update && sudo apt upgrade -y
```

### 1.2 Installation de Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 1.3 Installation de PM2 (Process Manager)

```bash
sudo npm install -g pm2
```

### 1.4 Configuration du Firewall

```bash
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

## 2. Déploiement de l'Application

### 2.1 Cloner le repository

```bash
cd /opt
sudo mkdir hasfy
sudo chown $USER:$USER hasfy
git clone https://github.com/your-org/hasfy.git hasfy
cd hasfy
```

### 2.2 Installer les dépendances

```bash
npm install --production
```

### 2.3 Configuration de l'environnement

```bash
cp .env.example .env
nano .env
```

**Variables importantes à configurer:**

```env
# Production
NODE_ENV="production"

# Database (Production)
DATABASE_URL="postgresql://hasfy_user:STRONG_PASSWORD@localhost:5432/hasfy_prod"

# OpenSearch
OPENSEARCH_HOST="10.10.0.11"
OPENSEARCH_ADMIN_PASSWORD="YOUR_OPENSEARCH_PASSWORD"

# URLs
NEXT_PUBLIC_INGEST_URL="https://ingest-os.hasfy.fr"
NEXT_PUBLIC_APP_URL="https://dashboard.hasfy.fr"

# Google Cloud Storage
GCS_BUCKET_NAME="hasfy-logs-archive-prod"
GCS_ACCESS_KEY_ID="YOUR_GCS_KEY"
GCS_SECRET_ACCESS_KEY="YOUR_GCS_SECRET"

# Security (IMPORTANT: Generate strong secrets!)
API_SECRET_KEY="$(openssl rand -base64 32)"
JWT_SECRET="$(openssl rand -base64 32)"
```

### 2.4 Build de l'application

```bash
npm run build
```

### 2.5 Configuration de la base de données

```bash
# Générer le client Prisma
npm run prisma:generate

# Exécuter les migrations
npm run prisma:migrate deploy
```

### 2.6 Configuration d'OpenSearch

```bash
npm run setup:opensearch
```

## 3. Configuration de PostgreSQL

### 3.1 Créer l'utilisateur et la base de données

```bash
sudo -u postgres psql
```

```sql
CREATE USER hasfy_user WITH PASSWORD 'STRONG_PASSWORD';
CREATE DATABASE hasfy_prod OWNER hasfy_user;
GRANT ALL PRIVILEGES ON DATABASE hasfy_prod TO hasfy_user;
\q
```

### 3.2 Sécurisation PostgreSQL

Éditer `/etc/postgresql/13/main/pg_hba.conf`:

```
# Autoriser seulement localhost
host    hasfy_prod    hasfy_user    127.0.0.1/32    md5
```

Redémarrer PostgreSQL:

```bash
sudo systemctl restart postgresql
```

## 4. Configuration de PM2

### 4.1 Créer le fichier de configuration PM2

```bash
nano ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'hasfy',
    script: 'npm',
    args: 'start',
    cwd: '/opt/hasfy',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: '/var/log/hasfy/error.log',
    out_file: '/var/log/hasfy/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
```

### 4.2 Créer le dossier de logs

```bash
sudo mkdir -p /var/log/hasfy
sudo chown $USER:$USER /var/log/hasfy
```

### 4.3 Démarrer l'application avec PM2

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## 5. Configuration de Nginx (Reverse Proxy)

### 5.1 Installer Nginx

```bash
sudo apt install nginx -y
```

### 5.2 Configuration du site

```bash
sudo nano /etc/nginx/sites-available/hasfy
```

```nginx
# Dashboard
server {
    listen 80;
    server_name dashboard.hasfy.fr;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name dashboard.hasfy.fr;
    
    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/dashboard.hasfy.fr/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/dashboard.hasfy.fr/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    
    # Logs
    access_log /var/log/nginx/hasfy-access.log;
    error_log /var/log/nginx/hasfy-error.log;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 5.3 Activer le site

```bash
sudo ln -s /etc/nginx/sites-available/hasfy /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 5.4 Obtenir les certificats SSL (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d dashboard.hasfy.fr
```

## 6. Configuration du Load Balancer (ingest-os.hasfy.fr)

### 6.1 Configuration Google Cloud Load Balancer

1. **Créer un Backend Service**
   - Nom: `bs-ingest-os`
   - Protocol: HTTPS
   - Backend: OpenSearch nodes (10.10.0.11)
   - Health check: Port 9200, path `/_cluster/health`

2. **Configurer Cloud Armor**
   - Rate limiting: 1000 req/min par IP
   - Règles de géo-restriction si nécessaire

3. **Créer le Frontend**
   - IP statique: `ingest-os.hasfy.fr`
   - Certificat SSL managé par GCP
   - Port 443 uniquement

## 7. Sauvegardes Automatiques

### 7.1 Sauvegarde PostgreSQL

```bash
sudo nano /usr/local/bin/backup-hasfy-db.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/backups/hasfy"
DATE=$(date +%Y%m%d_%H%M%S)
mkdir -p $BACKUP_DIR

pg_dump -U hasfy_user hasfy_prod | gzip > $BACKUP_DIR/hasfy_$DATE.sql.gz

# Conserver seulement les 7 derniers jours
find $BACKUP_DIR -name "hasfy_*.sql.gz" -mtime +7 -delete
```

```bash
sudo chmod +x /usr/local/bin/backup-hasfy-db.sh
```

### 7.2 Cron Job pour sauvegardes quotidiennes

```bash
crontab -e
```

Ajouter:

```
0 2 * * * /usr/local/bin/backup-hasfy-db.sh
```

### 7.3 Sauvegarde OpenSearch (via snapshots S3)

Configuration déjà faite via `setup:opensearch` script.

## 8. Monitoring

### 8.1 Monitoring avec PM2

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### 8.2 Monitoring OpenSearch

Activer le monitoring dans OpenSearch Dashboards:
- CPU usage
- Memory usage
- Disk space
- Query performance

### 8.3 Alertes

Configurer des alertes pour:
- Application down (PM2)
- Espace disque < 20%
- OpenSearch cluster status yellow/red
- Base de données inaccessible

## 9. Sécurité

### 9.1 Hardening du serveur

```bash
# Désactiver le login root SSH
sudo nano /etc/ssh/sshd_config
# PermitRootLogin no

# Installer fail2ban
sudo apt install fail2ban -y
sudo systemctl enable fail2ban
```

### 9.2 Firewall applicatif (UFW)

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

### 9.3 Rotation des secrets

Planifier la rotation régulière:
- API Keys OpenSearch (tous les 90 jours)
- JWT_SECRET (tous les 6 mois)
- Certificats SSL (automatique avec Let's Encrypt)

## 10. Mise à Jour

### 10.1 Processus de mise à jour

```bash
cd /opt/hasfy

# Sauvegarder la base de données
/usr/local/bin/backup-hasfy-db.sh

# Pull les changements
git pull origin main

# Installer les nouvelles dépendances
npm install --production

# Exécuter les migrations
npm run prisma:migrate deploy

# Rebuild
npm run build

# Redémarrer l'application
pm2 restart hasfy
```

### 10.2 Rollback en cas de problème

```bash
# Revenir à la version précédente
git checkout <previous-commit>
npm install --production
npm run build
pm2 restart hasfy

# Restaurer la base de données si nécessaire
gunzip < /backups/hasfy/hasfy_<date>.sql.gz | psql -U hasfy_user hasfy_prod
```

## 11. Tests Post-Déploiement

### 11.1 Vérifications

```bash
# Application répond
curl https://dashboard.hasfy.fr

# API fonctionne
curl https://dashboard.hasfy.fr/api/clients

# OpenSearch accessible
npm run test:connection

# Base de données
psql -U hasfy_user -d hasfy_prod -c "SELECT COUNT(*) FROM clients;"
```

### 11.2 Test d'un agent

Installer un agent de test et vérifier:
1. L'agent se connecte
2. Les logs arrivent dans OpenSearch
3. Le heartbeat fonctionne
4. Le dashboard affiche l'agent

## 12. Documentation

### 12.1 Runbook

Documenter:
- Procédures d'urgence
- Contacts d'escalade
- Procédures de rollback
- Troubleshooting commun

### 12.2 Accès

Maintenir à jour:
- Liste des utilisateurs avec accès serveur
- Clés SSH autorisées
- Accès aux services (GCP, OpenSearch, etc.)

## Checklist Finale

- [ ] Serveur configuré et sécurisé
- [ ] Application déployée et fonctionne
- [ ] PostgreSQL configuré avec sauvegardes
- [ ] OpenSearch accessible et configuré
- [ ] Certificats SSL installés
- [ ] Nginx configuré en reverse proxy
- [ ] PM2 configuré avec auto-restart
- [ ] Sauvegardes automatiques activées
- [ ] Monitoring configuré
- [ ] Alertes configurées
- [ ] Firewall activé
- [ ] Tests post-déploiement réussis
- [ ] Documentation à jour
- [ ] Runbook créé
- [ ] Équipe formée

## Support

Pour toute question lors du déploiement:
- Email: devops@hasfy.fr
- Documentation: https://docs.hasfy.fr/deployment
