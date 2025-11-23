# Hasfy - Agent Management Platform

![Hasfy Logo](public/logo.png)

Hasfy est une plateforme SaaS de gestion d'agents Fluent Bit pour la collecte et l'ingestion de logs vers OpenSearch 2.11.

## 🚀 Fonctionnalités

- **Gestion des Clients**: Création et gestion des clients avec isolation des données
- **Génération d'API Keys**: Génération sécurisée de clés API OpenSearch pour chaque client
- **Configuration Automatique**: Génération de configurations Fluent Bit personnalisées par OS (Windows/Mac/Linux)
- **Monitoring en Temps Réel**: Surveillance de l'état des agents et collecte de métriques
- **Gestion du Cycle de Vie (ILM)**: Rétention 7 jours + archivage S3 90 jours
- **Interface Agent Python**: Interface graphique simple pour surveiller l'état de l'agent

## 🏗️ Architecture

```
┌─────────────────┐
│   Client Apps   │
│ (Windows/Mac/   │
│     Linux)      │
└────────┬────────┘
         │ Fluent Bit
         │ (API Key Auth)
         ▼
┌─────────────────┐
│ Load Balancer   │
│ ingest-os.hasfy │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────┐
│  OpenSearch     │─────▶│  Google      │
│   Cluster       │      │  Cloud       │
│   (10.10.0.11)  │      │  Storage     │
└─────────────────┘      └──────────────┘
         ▲
         │
┌────────┴────────┐
│  Hasfy Platform │
│   (Next.js)     │
└─────────────────┘
```

## 📋 Prérequis

- Node.js 18+ et npm
- PostgreSQL 13+
- OpenSearch 2.11
- Google Cloud Storage (compatible S3)
- Python 3.8+ (pour l'interface agent)

## 🛠️ Installation

### 1. Cloner le projet

```bash
git clone https://github.com/your-org/hasfy.git
cd hasfy
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configuration de l'environnement

Copier le fichier `.env.example` vers `.env` et configurer les variables:

```bash
cp .env.example .env
```

Éditer `.env` avec vos valeurs:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/hasfy"
OPENSEARCH_HOST="10.10.0.11"
OPENSEARCH_ADMIN_PASSWORD="your-password"
GCS_BUCKET_NAME="hasfy-logs-archive"
# ... autres variables
```

### 4. Initialiser la base de données

```bash
# Générer le client Prisma
npx prisma generate

# Exécuter les migrations
npx prisma migrate dev --name init

# (Optionnel) Peupler avec des données de test
npx prisma db seed
```

### 5. Configuration OpenSearch

Créer l'utilisateur d'ingestion et les politiques ILM:

```bash
npm run setup:opensearch
```

### 6. Lancer le serveur de développement

```bash
npm run dev
```

L'application sera disponible sur [http://localhost:3000](http://localhost:3000)

## 📁 Structure du Projet

```
hasfy/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API Routes
│   │   │   ├── clients/      # Gestion clients
│   │   │   └── agents/       # Gestion agents
│   │   ├── dashboard/        # Interface dashboard
│   │   └── page.tsx          # Page d'accueil
│   ├── components/           # Composants React
│   ├── services/             # Services métier
│   │   ├── opensearch.service.ts
│   │   └── config-generator.service.ts
│   ├── types/               # Types TypeScript
│   └── lib/                 # Utilitaires
├── prisma/
│   └── schema.prisma        # Schéma de base de données
├── agent-ui/                # Interface Python pour agents
│   ├── hasfy_agent_ui.py
│   └── requirements.txt
├── public/
│   └── agents/             # Scripts d'installation agents
└── README.md
```

## 🔑 API Endpoints

### Clients

- `GET /api/clients` - Liste des clients
- `POST /api/clients` - Créer un client
- `GET /api/clients/:id` - Détails d'un client
- `DELETE /api/clients/:id` - Supprimer un client

### API Keys

- `POST /api/clients/:id/keys` - Générer une API key
- `DELETE /api/clients/:id/keys/:keyId` - Révoquer une API key

### Agents

- `POST /api/agents/download` - Télécharger package agent
- `GET /api/agents/download/config` - Configuration Fluent Bit
- `POST /api/agents/heartbeat` - Heartbeat agent
- `GET /api/agents/heartbeat` - Vérifier agents inactifs

## 🔐 Sécurité

### Authentification des Agents

Les agents utilisent des **API Keys OpenSearch** (pas de mot de passe):

1. Génération d'une clé via l'API
2. Encodage en Base64 (`id:secret`)
3. Utilisation dans le header `Authorization: ApiKey <encoded_key>`

### TLS/SSL

- Certificat CA personnalisé pour ingest-os.hasfy.fr
- Vérification TLS activée sur tous les agents
- Certificat inclus dans chaque package d'installation

### Rate Limiting

- Implémenté via Cloud Armor sur le Load Balancer
- Limite: 1000 requêtes/min par IP source

## 📊 Gestion du Cycle de Vie (ILM)

1. **Phase Hot** (0-7 jours):
   - Données actives sur le cluster
   - Rollover quotidien automatique

2. **Phase Cold** (7-90 jours):
   - Snapshot vers Google Cloud Storage
   - Index mis en lecture seule

3. **Phase Delete** (>90 jours):
   - Suppression automatique des index
   - Snapshots conservés dans S3

## 🖥️ Interface Agent Python

L'interface graphique Python permet de:
- Voir l'état de l'agent en temps réel
- Afficher les métriques système (CPU, RAM)
- Reporter les erreurs
- Envoyer des heartbeats automatiques

### Installation

```bash
cd agent-ui
pip install -r requirements.txt
python hasfy_agent_ui.py
```

## 🧪 Tests

```bash
# Tests unitaires
npm test

# Tests E2E
npm run test:e2e

# Lint
npm run lint
```

## 📦 Déploiement

### Build de production

```bash
npm run build
npm start
```

### Docker

```bash
docker build -t hasfy:latest .
docker run -p 3000:3000 --env-file .env hasfy:latest
```

## 🔧 Scripts npm

- `npm run dev` - Serveur de développement
- `npm run build` - Build de production
- `npm start` - Démarrer en production
- `npm run lint` - Linter le code
- `npm run prisma:studio` - Interface Prisma Studio
- `npm run setup:opensearch` - Configuration OpenSearch initiale

## 📝 Documentation

- [Guide d'installation des agents](./docs/agent-installation.md)
- [Configuration OpenSearch](./docs/opensearch-setup.md)
- [Architecture détaillée](./docs/architecture.md)
- [API Reference](./docs/api-reference.md)

## 🤝 Contribution

Les contributions sont les bienvenues! Consultez [CONTRIBUTING.md](./CONTRIBUTING.md)

## 📄 Licence

Ce projet est sous licence MIT - voir [LICENSE](./LICENSE)

## 📞 Support

- Email: support@hasfy.fr
- Documentation: https://docs.hasfy.fr
- Issues: https://github.com/your-org/hasfy/issues

---

**Hasfy** - Simplifiez la gestion de vos agents de logs
