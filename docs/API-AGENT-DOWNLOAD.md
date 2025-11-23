# API de Téléchargement d'Agents Hasfy

Guide complet pour télécharger des agents Fluent Bit personnalisés via l'API Hasfy.

## Vue d'ensemble

L'API Hasfy permet de télécharger des packages d'installation complets pour les agents Fluent Bit, pré-configurés avec :
- ✅ Configuration Fluent Bit personnalisée par client
- ✅ Clé API d'authentification intégrée
- ✅ Certificats TLS pour la sécurité
- ✅ Scripts d'installation automatique
- ✅ Documentation d'installation

## Formats de Package

| OS | Format | Extension | Contenu |
|---|---|---|---|
| **Windows** | ZIP | `.zip` | `install.ps1` (PowerShell) |
| **Linux** | TAR.GZ | `.tar.gz` | `install.sh` (Bash) |
| **macOS** | TAR.GZ | `.tar.gz` | `install.sh` (Bash) |

## Endpoint API

```
GET /api/agents/download
```

### Paramètres de Query String

| Paramètre | Type | Obligatoire | Description | Exemples |
|---|---|---|---|---|
| `client` | string | ✅ Oui | Slug du client | `acme`, `contoso`, `client-123` |
| `os` | string | ✅ Oui | Système d'exploitation | `windows`, `linux`, `macos` |
| `hostname` | string | ❌ Non | Nom de la machine | `server01`, `desktop-001` |
| `format` | string | ❌ Non | Format de sortie | `package` (défaut), `config` |

### Exemples d'URL

```bash
# Télécharger l'agent Windows pour le client ACME
https://dashboard.hasfy.fr/api/agents/download?client=acme&os=windows&hostname=desktop-001

# Télécharger l'agent Linux
https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01

# Télécharger l'agent macOS
https://dashboard.hasfy.fr/api/agents/download?client=acme&os=macos&hostname=macbook-pro

# Télécharger uniquement la configuration (legacy)
https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&format=config
```

## Utilisation avec cURL

### Windows

```powershell
# Télécharger le package
curl -o hasfy-agent.zip "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=windows&hostname=desktop-001"

# Extraire
Expand-Archive -Path hasfy-agent.zip -DestinationPath hasfy-agent

# Installer (PowerShell en tant qu'Admin)
cd hasfy-agent
.\install.ps1
```

### Linux

```bash
# Télécharger et extraire
curl "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01" | tar -xzf -

# Installer
cd hasfy-agent-acme-linux
chmod +x install.sh
sudo ./install.sh
```

### macOS

```bash
# Télécharger et extraire
curl "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=macos&hostname=macbook-pro" | tar -xzf -

# Installer
cd hasfy-agent-acme-macos
chmod +x install.sh
sudo ./install.sh
```

## Utilisation avec wget

```bash
# Linux
wget -O hasfy-agent.tar.gz "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01"
tar -xzf hasfy-agent.tar.gz
cd hasfy-agent-acme-linux
sudo ./install.sh

# Windows (avec wget pour Windows)
wget.exe -O hasfy-agent.zip "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=windows&hostname=desktop-001"
```

## Intégration avec des Scripts

### Script Bash (Linux/macOS)

```bash
#!/bin/bash
# deploy-hasfy-agent.sh

CLIENT="acme"
HOSTNAME=$(hostname)
OS="linux"  # ou "macos"

# Télécharger et installer
curl "https://dashboard.hasfy.fr/api/agents/download?client=$CLIENT&os=$OS&hostname=$HOSTNAME" | tar -xzf -
cd hasfy-agent-$CLIENT-$OS
chmod +x install.sh
sudo ./install.sh

echo "✓ Agent Hasfy installé pour $HOSTNAME"
```

### Script PowerShell (Windows)

```powershell
# deploy-hasfy-agent.ps1

$Client = "acme"
$Hostname = $env:COMPUTERNAME
$TempDir = "$env:TEMP\hasfy-install"

# Créer le dossier temporaire
New-Item -ItemType Directory -Force -Path $TempDir | Out-Null

# Télécharger
$DownloadUrl = "https://dashboard.hasfy.fr/api/agents/download?client=$Client&os=windows&hostname=$Hostname"
Invoke-WebRequest -Uri $DownloadUrl -OutFile "$TempDir\hasfy-agent.zip"

# Extraire
Expand-Archive -Path "$TempDir\hasfy-agent.zip" -DestinationPath $TempDir -Force

# Installer
Set-Location "$TempDir\hasfy-agent-$Client-windows"
.\install.ps1

Write-Host "✓ Agent Hasfy installé pour $Hostname"
```

## Déploiement Massif

### Avec Ansible

```yaml
# ansible-playbook install-hasfy-agent.yml

---
- name: Install Hasfy Agent
  hosts: all
  become: yes
  vars:
    hasfy_client: "acme"
    hasfy_api_url: "https://dashboard.hasfy.fr/api/agents/download"
  
  tasks:
    - name: Determine OS type
      set_fact:
        hasfy_os: "{{ 'linux' if ansible_os_family == 'Debian' or ansible_os_family == 'RedHat' else 'macos' }}"
    
    - name: Download and extract Hasfy agent
      unarchive:
        src: "{{ hasfy_api_url }}?client={{ hasfy_client }}&os={{ hasfy_os }}&hostname={{ ansible_hostname }}"
        dest: /tmp/
        remote_src: yes
    
    - name: Run installation script
      shell: |
        cd /tmp/hasfy-agent-{{ hasfy_client }}-{{ hasfy_os }}
        chmod +x install.sh
        ./install.sh
      args:
        executable: /bin/bash
    
    - name: Verify service is running
      systemd:
        name: fluent-bit
        state: started
        enabled: yes
```

### Avec Terraform (provisioner)

```hcl
resource "null_resource" "install_hasfy_agent" {
  triggers = {
    instance_id = aws_instance.server.id
  }

  provisioner "remote-exec" {
    inline = [
      "curl 'https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=${aws_instance.server.private_dns}' | tar -xzf -",
      "cd hasfy-agent-acme-linux",
      "chmod +x install.sh",
      "sudo ./install.sh"
    ]

    connection {
      type        = "ssh"
      user        = "ubuntu"
      private_key = file("~/.ssh/id_rsa")
      host        = aws_instance.server.public_ip
    }
  }
}
```

### Avec Chef

```ruby
# cookbook/recipes/hasfy_agent.rb

remote_file '/tmp/hasfy-agent.tar.gz' do
  source "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=#{node['hostname']}"
  action :create
end

execute 'extract_hasfy_agent' do
  command 'tar -xzf /tmp/hasfy-agent.tar.gz -C /tmp/'
  cwd '/tmp'
end

execute 'install_hasfy_agent' do
  command './install.sh'
  cwd '/tmp/hasfy-agent-acme-linux'
end

service 'fluent-bit' do
  action [:enable, :start]
end
```

### Avec Puppet

```puppet
# modules/hasfy/manifests/agent.pp

class hasfy::agent (
  $client = 'acme',
  $api_url = 'https://dashboard.hasfy.fr/api/agents/download',
) {
  $os_type = $::osfamily ? {
    'Debian' => 'linux',
    'RedHat' => 'linux',
    'Darwin' => 'macos',
  }

  exec { 'download_hasfy_agent':
    command => "curl '${api_url}?client=${client}&os=${os_type}&hostname=${::hostname}' | tar -xzf - -C /tmp/",
    path    => ['/usr/bin', '/usr/local/bin'],
    creates => "/tmp/hasfy-agent-${client}-${os_type}",
  }

  exec { 'install_hasfy_agent':
    command => '/tmp/hasfy-agent-${client}-${os_type}/install.sh',
    path    => ['/usr/bin', '/bin'],
    require => Exec['download_hasfy_agent'],
  }

  service { 'fluent-bit':
    ensure  => running,
    enable  => true,
    require => Exec['install_hasfy_agent'],
  }
}
```

## Gestion de Flotte (GPO Windows)

### Script de Déploiement GPO

```powershell
# GPO Startup Script: \\domain\SYSVOL\scripts\install-hasfy.ps1

$LogFile = "C:\Windows\Temp\hasfy-install.log"
$Client = "acme"

try {
    $Hostname = $env:COMPUTERNAME
    $TempDir = "C:\Windows\Temp\hasfy-install"
    
    # Créer le dossier
    New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
    
    # Télécharger
    $Url = "https://dashboard.hasfy.fr/api/agents/download?client=$Client&os=windows&hostname=$Hostname"
    Invoke-WebRequest -Uri $Url -OutFile "$TempDir\hasfy-agent.zip"
    
    # Extraire et installer
    Expand-Archive -Path "$TempDir\hasfy-agent.zip" -DestinationPath $TempDir -Force
    Set-Location "$TempDir\hasfy-agent-$Client-windows"
    .\install.ps1
    
    "$(Get-Date) - Installation réussie" | Out-File -FilePath $LogFile -Append
} catch {
    "$(Get-Date) - Erreur: $_" | Out-File -FilePath $LogFile -Append
}
```

## Réponses API

### Succès (200 OK)

Headers:
```
Content-Type: application/zip (Windows) ou application/gzip (Linux/macOS)
Content-Disposition: attachment; filename="hasfy-agent-acme-linux.tar.gz"
Content-Length: 12345
X-Agent-Version: 3.1.9
X-Client-Slug: acme
```

Body: Contenu binaire de l'archive

### Erreurs

#### 400 - Paramètres manquants
```json
{
  "error": "Missing required parameters: client, os"
}
```

#### 400 - OS invalide
```json
{
  "error": "Invalid os parameter. Must be: windows, linux, or macos"
}
```

#### 404 - Client introuvable
```json
{
  "error": "Client not found or no active API key"
}
```

#### 500 - Erreur serveur
```json
{
  "error": "Failed to generate agent package",
  "details": "Error message"
}
```

## Contenu du Package

Chaque package téléchargé contient :

```
hasfy-agent-<client>-<os>/
├── fluent-bit.conf          # Configuration pré-configurée
├── hasfy-ca.crt.pem          # Certificat CA TLS
├── install.sh (ou install.ps1)  # Script d'installation
├── metadata.json             # Métadonnées du package
└── README.md                 # Instructions d'installation
```

### Exemple de metadata.json

```json
{
  "client": {
    "slug": "acme",
    "name": "ACME Corporation"
  },
  "agent": {
    "hostname": "server01",
    "osType": "linux",
    "version": "3.1.9"
  },
  "package": {
    "generatedAt": "2024-11-23T10:30:00.000Z",
    "expiresAt": "2025-02-21T10:30:00.000Z"
  },
  "ingest": {
    "url": "https://ingest-os.hasfy.fr"
  }
}
```

## Bonnes Pratiques

### Sécurité

1. **Toujours utiliser HTTPS** pour télécharger les packages
2. **Vérifier les certificats TLS** lors du téléchargement
3. **Ne pas partager les URLs de téléchargement** publiquement (contiennent le slug client)
4. **Nettoyer les packages téléchargés** après installation

```bash
# Exemple avec vérification
curl --fail --silent --show-error \
  "https://dashboard.hasfy.fr/api/agents/download?client=acme&os=linux&hostname=server01" | \
  tar -xzf -
```

### Automatisation

1. **Utiliser des variables d'environnement** pour les paramètres sensibles
2. **Logger les installations** pour l'audit
3. **Vérifier le statut** après installation
4. **Implémenter des retry** en cas d'échec réseau

```bash
# Script robuste avec retry
for i in {1..3}; do
  if curl -f "https://dashboard.hasfy.fr/api/agents/download?client=$CLIENT&os=linux&hostname=$HOSTNAME" | tar -xzf -; then
    break
  fi
  echo "Tentative $i échouée, retry dans 5s..."
  sleep 5
done
```

### Monitoring

1. **Vérifier l'apparition de l'agent** dans le dashboard Hasfy (2-3 minutes)
2. **Consulter les logs** de l'agent après installation
3. **Tester la connectivité** vers le endpoint d'ingestion

```bash
# Vérifier le statut de l'agent
systemctl status fluent-bit

# Vérifier les métriques
curl http://localhost:2020/api/v1/metrics
```

## Troubleshooting

### Le téléchargement échoue (404)

- Vérifier que le slug du client est correct
- Vérifier qu'une clé API active existe pour ce client
- Vérifier l'orthographe du paramètre `os`

### L'installation échoue

- Vérifier les permissions (sudo requis)
- Vérifier la connectivité réseau vers packages.fluentbit.io
- Consulter les logs d'installation

### L'agent ne démarre pas

- Vérifier la configuration : `cat /etc/fluent-bit/fluent-bit.conf`
- Vérifier les logs : `journalctl -u fluent-bit -f`
- Vérifier la connectivité vers l'ingestion : `curl -I https://ingest-os.hasfy.fr`

## Support

- **Documentation** : https://docs.hasfy.fr
- **Dashboard** : https://dashboard.hasfy.fr
- **Email** : support@hasfy.fr
