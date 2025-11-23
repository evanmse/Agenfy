# 🚀 Quick Start Guide - Hasfy

Ce guide vous permet de démarrer rapidement avec Hasfy.

## Étape 1: Configuration de l'environnement

1. **Copier le fichier d'environnement**

```bash
cp .env.example .env.local
```

2. **Éditer `.env.local`** avec vos valeurs:

```bash
# Base de données PostgreSQL
DATABASE_URL="postgresql://user:password@localhost:5432/hasfy"

# OpenSearch (vos valeurs)
OPENSEARCH_HOST="10.10.0.11"
OPENSEARCH_ADMIN_PASSWORD="votre-mot-de-passe"

# URLs publiques
NEXT_PUBLIC_INGEST_URL="https://ingest-os.hasfy.fr"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

## Étape 2: Installation des dépendances

```bash
npm install
```

## Étape 3: Configuration de la base de données

1. **Générer le client Prisma**

```bash
npm run prisma:generate
```

2. **Créer la base de données et exécuter les migrations**

```bash
npm run prisma:migrate
```

3. **(Optionnel) Ouvrir Prisma Studio pour visualiser les données**

```bash
npm run prisma:studio
```

## Étape 4: Configuration d'OpenSearch

Initialiser OpenSearch avec les utilisateurs et politiques ILM:

```bash
npm run setup:opensearch
```

Cette commande va:
- ✓ Vérifier la connexion au cluster OpenSearch
- ✓ Créer l'utilisateur `ingest_worker`
- ✓ Créer la politique ILM (7 jours + 90 jours S3)
- ✓ Créer le repository de snapshots S3

## Étape 5: Démarrer le serveur

```bash
npm run dev
```

L'application sera disponible sur [http://localhost:3000](http://localhost:3000)

## Étape 6: Créer votre premier client

### Via l'interface Web

1. Ouvrir [http://localhost:3000/dashboard/clients](http://localhost:3000/dashboard/clients)
2. Cliquer sur "Nouveau Client"
3. Remplir le formulaire
4. Une API Key sera automatiquement générée

### Via l'API

```bash
curl -X POST http://localhost:3000/api/clients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Client Alpha",
    "email": "contact@clientalpha.com"
  }'
```

## Étape 7: Télécharger et installer un agent

1. **Récupérer l'ID du client** depuis le dashboard ou l'API

2. **Télécharger le package agent**

```bash
# Linux
curl -o hasfy-agent.tar.gz "http://localhost:3000/api/agents/download" \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "votre-client-id",
    "osType": "linux",
    "hostname": "server01",
    "osVersion": "Ubuntu 22.04"
  }'

# macOS
curl -o hasfy-agent.tar.gz "http://localhost:3000/api/agents/download" \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "votre-client-id",
    "osType": "macos",
    "hostname": "macbook-pro",
    "osVersion": "14.0"
  }'

# Windows (PowerShell)
Invoke-WebRequest -Uri "http://localhost:3000/api/agents/download" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"clientId":"votre-client-id","osType":"windows","hostname":"WIN-SERVER","osVersion":"Windows 10"}' `
  -OutFile "hasfy-agent.zip"
```

3. **Installer l'agent** (voir [docs/agent-installation.md](./docs/agent-installation.md))

## Étape 8: Vérifier que tout fonctionne

1. **Vérifier l'état de l'agent dans le dashboard**
   - http://localhost:3000/dashboard

2. **Vérifier les heartbeats**

```bash
curl http://localhost:3000/api/agents/heartbeat
```

3. **Vérifier les logs dans OpenSearch**

```bash
curl -k -u admin:votre-password \
  "https://10.10.0.11:9200/hasfy-clientalpha-*/_search?pretty" \
  -H "Content-Type: application/json" \
  -d '{"size": 10, "sort": [{"@timestamp": {"order": "desc"}}]}'
```

## Scripts Disponibles

| Commande | Description |
|----------|-------------|
| `npm run dev` | Démarrer le serveur de développement |
| `npm run build` | Construire pour la production |
| `npm start` | Démarrer en production |
| `npm run lint` | Vérifier le code |
| `npm run prisma:generate` | Générer le client Prisma |
| `npm run prisma:migrate` | Exécuter les migrations |
| `npm run prisma:studio` | Ouvrir Prisma Studio |
| `npm run setup:opensearch` | Configurer OpenSearch |
| `npm run test:connection` | Tester la connexion OpenSearch |

## Interface Python de l'Agent

Pour installer l'interface de monitoring graphique:

```bash
cd agent-ui
pip install -r requirements.txt
python hasfy_agent_ui.py
```

## Troubleshooting

### La connexion OpenSearch échoue

```bash
# Tester la connexion
npm run test:connection

# Vérifier les paramètres dans .env.local
# Vérifier que OpenSearch est accessible depuis votre machine
ping 10.10.0.11
```

### Erreur de base de données

```bash
# Réinitialiser la base de données
npm run prisma:migrate reset

# Recréer les migrations
npm run prisma:migrate dev --name init
```

### Erreurs de compilation TypeScript

```bash
# Nettoyer et réinstaller
rm -rf node_modules .next
npm install
npm run build
```

## Prochaines Étapes

1. Configurer Google Cloud Storage pour l'archivage S3
2. Mettre en place les sauvegardes de la base de données
3. Configurer les certificats TLS pour la production
4. Activer l'audit logging dans OpenSearch
5. Configurer Cloud Armor pour le rate limiting

## Documentation Complète

- [Architecture](./docs/architecture.md)
- [Installation des Agents](./docs/agent-installation.md)
- [Configuration OpenSearch](./docs/opensearch-setup.md)
- [API Reference](./docs/api-reference.md)

## Support

Des questions? Consultez le [README.md](./README.md) ou contactez support@hasfy.fr
