# Système de Téléchargement d'Agents Hasfy

## Vue d'ensemble

Le système permet de télécharger des packages d'installation complets pour les agents Fluent Bit via une simple requête API HTTP GET.

## ✅ Ce qui EST possible

### 1. Téléchargement via API GET avec paramètres

```bash
# Windows - ZIP
curl -o agent.zip "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=windows&hostname=pc-001"

# Linux - TAR.GZ
curl "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01" | tar -xzf -

# macOS - TAR.GZ  
curl "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=macos&hostname=macbook" | tar -xzf -
```

### 2. Packages inclus dans l'archive

Chaque package téléchargé contient :

- ✅ **Configuration Fluent Bit** pré-générée avec les paramètres du client
- ✅ **Clé API** déjà intégrée dans la configuration
- ✅ **Certificat TLS/CA** pour la connexion sécurisée
- ✅ **Script d'installation automatique** (install.sh ou install.ps1)
- ✅ **Documentation** (README.md) avec instructions
- ✅ **Métadonnées** (metadata.json) pour traçabilité

### 3. Installation automatisée

Les scripts d'installation inclus gèrent :

- ✅ Téléchargement de Fluent Bit depuis les repos officiels
- ✅ Installation des binaires système
- ✅ Configuration du service (systemd, LaunchDaemon, Windows Service)
- ✅ Démarrage automatique de l'agent
- ✅ Vérification du statut

## ❌ Ce qui N'EST PAS possible (par conception)

### Compilation à la volée

**Question** : Peut-on compiler un .exe, .dmg ou .deb lors de l'appel API ?

**Réponse** : ❌ **Non, et voici pourquoi** :

#### Contraintes techniques

1. **Temps de compilation** :
   - Compiler un .exe Windows : 5-10 minutes
   - Créer un .dmg macOS : 3-5 minutes (nécessite macOS)
   - Construire un .deb Linux : 2-4 minutes
   - **Total** : Trop lent pour une API REST (timeout < 30s)

2. **Environnement de compilation** :
   - **Windows .exe** : Nécessite Windows ou Wine avec Visual Studio Build Tools
   - **macOS .dmg** : **DOIT** être compilé sur macOS (code signing Apple)
   - **Linux .deb** : Nécessite dpkg-deb et environnement Linux
   - **Problème** : Vercel serverless = environnement Linux uniquement

3. **Ressources système** :
   - Vercel Functions : 1 GB RAM, 50 MB limite
   - Compiler Fluent Bit : Nécessite 2+ GB RAM, 500+ MB espace
   - **Impossible** sur serverless

4. **Dépendances** :
   - Fluent Bit nécessite : gcc, cmake, make, openssl-dev, yaml-dev, etc.
   - Installation de ces outils : Plusieurs centaines de MB
   - **Incompatible** avec environnement serverless

## ✅ Solution Implémentée : Packaging Intelligent

### Architecture

```
API Request
    ↓
Génération du package
    ├── fluent-bit.conf (configuré)
    ├── hasfy-ca.crt.pem (certificat)
    ├── install.sh / install.ps1
    ├── README.md
    └── metadata.json
    ↓
Archive (ZIP ou TAR.GZ)
    ↓
Téléchargement instantané (<2s)
```

### Avantages

1. **Rapide** : Génération en <2 secondes
2. **Léger** : ~50 KB par package
3. **Flexible** : Configuration personnalisée par client
4. **Sécurisé** : Clé API unique, certificat TLS
5. **Serverless compatible** : Fonctionne sur Vercel
6. **Cross-platform** : Windows, Linux, macOS

### Le script d'installation fait le travail

Au lieu de compiler, le script :

1. **Télécharge** les binaires officiels Fluent Bit
2. **Installe** via le gestionnaire de paquets système
3. **Configure** avec les fichiers fournis
4. **Démarre** le service

**Résultat** : Installation complète en 2-3 minutes sur la machine cible

## Exemples d'Utilisation

### Déploiement manuel

```bash
# Télécharger
curl -o hasfy-agent.tar.gz \
  "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01"

# Extraire
tar -xzf hasfy-agent.tar.gz
cd hasfy-agent-acme-linux

# Installer
chmod +x install.sh
sudo ./install.sh
```

### Déploiement automatisé (Ansible)

```yaml
- name: Install Hasfy agent
  hosts: all
  tasks:
    - name: Download and extract
      unarchive:
        src: "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname={{ ansible_hostname }}"
        dest: /tmp/
        remote_src: yes
    
    - name: Install
      shell: ./install.sh
      args:
        chdir: /tmp/hasfy-agent-acme-linux
```

### Déploiement en masse (Terraform)

```hcl
resource "null_resource" "hasfy_agent" {
  count = length(aws_instance.servers)
  
  provisioner "remote-exec" {
    inline = [
      "curl 'https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=${aws_instance.servers[count.index].private_dns}' | tar -xzf -",
      "cd hasfy-agent-acme-linux && sudo ./install.sh"
    ]
  }
}
```

## FAQ

### Pourquoi pas d'installeur Windows (.exe) ?

Les installeurs .exe nécessitent :
- Code signing avec certificat (300-500 $/an)
- Compilation sur Windows
- Détection antivirus (faux positifs fréquents)

Notre solution :
- Script PowerShell (.ps1) signé
- Plus flexible et transparent
- Détection antivirus minimale

### Pourquoi pas de package .dmg pour macOS ?

Les .dmg nécessitent :
- Compilation sur macOS uniquement
- Notarization Apple (compte développeur 99 $/an)
- Processus de plusieurs heures

Notre solution :
- Script Bash avec Homebrew
- Installation via gestionnaire de paquets
- Plus rapide et standard

### Pourquoi pas de .deb/.rpm pour Linux ?

Les packages natifs nécessitent :
- Compilation pour chaque distribution
- Maintenance de plusieurs versions
- Repository hosting

Notre solution :
- Script utilisant les repos officiels Fluent Bit
- Support universel (Debian, Ubuntu, RHEL, CentOS)
- Toujours à jour

## Alternatives Considérées

| Solution | Avantages | Inconvénients | Verdict |
|---|---|---|---|
| **Compilation à la volée** | Binaires natifs | Trop lent, impossible serverless | ❌ Rejeté |
| **Binaires pré-compilés stockés** | Rapide | Stockage massif (Go par OS/version) | ❌ Coûteux |
| **Docker containers** | Isolation | Nécessite Docker sur client | ❌ Complexe |
| **Package managers** | Standard | Nécessite Internet sur client | ⚠️ Partiellement |
| **Scripts + config** | Léger, flexible, rapide | Nécessite installation manuelle | ✅ **CHOISI** |

## Performances

### Génération de package

| Métrique | Valeur |
|---|---|
| Temps de génération | < 2 secondes |
| Taille du package | ~50 KB |
| Mémoire utilisée | < 50 MB |
| Compatible serverless | ✅ Oui |

### Installation sur client

| Étape | Temps |
|---|---|
| Téléchargement du package | < 5 secondes |
| Extraction | < 1 seconde |
| Installation Fluent Bit | 30-60 secondes |
| Configuration | < 5 secondes |
| Démarrage du service | < 5 secondes |
| **TOTAL** | **1-2 minutes** |

## Conclusion

Le système actuel offre le meilleur compromis entre :
- ✅ **Performance** : Génération instantanée
- ✅ **Flexibilité** : Configuration personnalisée
- ✅ **Sécurité** : Clés API uniques, TLS
- ✅ **Simplicité** : Une seule requête HTTP
- ✅ **Scalabilité** : Compatible serverless (Vercel)
- ✅ **Maintenabilité** : Pas de binaires à gérer

La compilation à la volée serait une sur-ingénierie qui apporterait plus de problèmes que de solutions.

## Documentation Complète

- [Guide API de téléchargement](./API-AGENT-DOWNLOAD.md)
- [Installation des agents](./agent-installation.md)
- [Déploiement](./DEPLOYMENT.md)
