# Guide de Déploiement Hasfy - Vercel & Supabase

Ce guide détaille les étapes pour déployer Hasfy en production sur Vercel avec Supabase.

## Architecture Serverless

```
┌─────────────────┐      ┌──────────────┐      ┌────────────────┐
│   Vercel CDN    │─────▶│  Next.js App │─────▶│   Supabase     │
│  (Edge Network) │      │  (Serverless)│      │  (PostgreSQL)  │
└─────────────────┘      └──────────────┘      └────────────────┘
                                │
                                ▼
                         ┌──────────────┐
                         │  OpenSearch  │
                         │   Cluster    │
                         └──────────────┘
                                │
                                ▼
                         ┌──────────────┐
                         │  Google GCS  │
                         │   (S3 Archive)│
                         └──────────────┘
```

## Prérequis

- Compte Vercel (gratuit ou Pro)
- Compte Supabase (gratuit ou Pro)
- OpenSearch 2.11 cluster déployé
- Google Cloud Storage bucket
- Dépôt GitHub/GitLab/Bitbucket

## 1. Configuration de Supabase

### 1.1 Créer un Projet Supabase

1. Aller sur https://supabase.com
2. Créer un nouveau projet
3. Attendre la création (2-3 minutes)

### 1.2 Récupérer les Informations de Connexion

Dans Settings > Database, récupérer les variables d'environnement nécessaires.

### 1.3 Exécuter les Migrations Prisma

```bash
export DATABASE_URL="votre-url-supabase"
npm run prisma:generate
npx prisma migrate deploy
```

## 2. Configuration de Vercel

### 2.1 Importer le Projet

1. Aller sur https://vercel.com
2. Importer depuis Git
3. Configuration automatique

### 2.2 Variables d'Environnement

Configurer toutes les variables dans Settings > Environment Variables

## 3. Tests et Monitoring

Vérifier le bon fonctionnement après déploiement.

## Plus d'informations

Consultez la documentation complète de Vercel et Supabase pour des détails supplémentaires.
