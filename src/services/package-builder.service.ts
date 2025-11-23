import archiver from 'archiver';
import { Readable } from 'stream';
import type { OSType } from '@/types';

export interface PackageBuilderOptions {
  clientSlug: string;
  clientName: string;
  hostname: string;
  osType: OSType;
  apiKeyEncoded: string;
  agentVersion: string;
  ingestUrl: string;
}

/**
 * Service pour créer des packages d'installation personnalisés
 * Génère des archives .zip ou .tar.gz contenant:
 * - Configuration Fluent Bit pré-configurée
 * - Scripts d'installation
 * - Certificats TLS
 * - README avec instructions
 */
export class PackageBuilderService {
  
  /**
   * Génère un package complet prêt à télécharger
   * Format de sortie selon l'OS:
   * - Windows: ZIP avec install.ps1
   * - Linux: tar.gz avec install.sh
   * - macOS: tar.gz avec install.sh
   */
  async buildAgentPackage(options: PackageBuilderOptions): Promise<Buffer> {
    const archive = this.createArchive(options.osType);
    
    // Ajouter la configuration Fluent Bit
    const config = this.generateFluentBitConfig(options);
    archive.append(config, { name: 'fluent-bit.conf' });
    
    // Ajouter le script d'installation
    const installScript = this.generateInstallScript(options);
    const scriptName = options.osType === 'windows' ? 'install.ps1' : 'install.sh';
    archive.append(installScript, { 
      name: scriptName,
      mode: 0o755 // Executable sur Unix
    });
    
    // Ajouter le certificat CA
    const caCert = this.getCACertificate();
    archive.append(caCert, { name: 'hasfy-ca.crt.pem' });
    
    // Ajouter le README
    const readme = this.generateReadme(options);
    archive.append(readme, { name: 'README.md' });
    
    // Ajouter des métadonnées JSON
    const metadata = this.generateMetadata(options);
    archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' });
    
    // Finaliser l'archive et retourner le buffer
    archive.finalize();
    
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      archive.on('data', (chunk: Buffer) => chunks.push(chunk));
      archive.on('end', () => resolve(Buffer.concat(chunks)));
      archive.on('error', reject);
    });
  }
  
  /**
   * Crée une archive selon le type d'OS
   */
  private createArchive(osType: OSType) {
    const format = osType === 'windows' ? 'zip' : 'tar';
    const archive = archiver(format, {
      gzip: osType !== 'windows', // Compression gzip pour tar
      zlib: { level: 9 } // Niveau de compression maximum
    });
    
    return archive;
  }
  
  /**
   * Génère la configuration Fluent Bit personnalisée
   */
  private generateFluentBitConfig(options: PackageBuilderOptions): string {
    const { clientSlug, osType, apiKeyEncoded, ingestUrl } = options;
    const indexPattern = `hasfy-${clientSlug}-syslogs-\$Y.\$M.\$D`;
    
    const inputConfig = this.getInputConfig(osType);
    const certPath = this.getCertPath(osType);
    
    return `# Hasfy Fluent Bit Configuration
# Client: ${clientSlug}
# Generated: ${new Date().toISOString()}

[SERVICE]
    Flush        5
    Daemon       off
    Log_Level    info
    HTTP_Server  On
    HTTP_Listen  0.0.0.0
    HTTP_Port    2020
    storage.path /var/lib/fluent-bit/

${inputConfig}

[OUTPUT]
    Name             opensearch
    Match            *
    Host             ${ingestUrl.replace('https://', '').replace('http://', '')}
    Port             443
    Index            ${indexPattern}
    
    # Authentication with API Key
    Auth             Off
    HTTP_Header      Authorization ApiKey ${apiKeyEncoded}
    
    # TLS Security
    tls              On
    tls.verify       On
    tls.ca_file      ${certPath}
    
    # Performance
    Retry_Limit      5
    Suppress_Type_Name On
`;
  }
  
  /**
   * Configuration d'input selon l'OS
   */
  private getInputConfig(osType: OSType): string {
    switch (osType) {
      case 'linux':
        return `[INPUT]
    Name         systemd
    Tag          system.logs
    Path         /var/log/journal
    Systemd_Filter _TRANSPORT=journal
    Read_From_Tail On`;
      
      case 'macos':
        return `[INPUT]
    Name         tail
    Tag          system.logs
    Path         /var/log/system.log
    Read_From_Tail On

[INPUT]
    Name         tail
    Tag          app.logs
    Path         /var/log/*.log
    Read_From_Tail On`;
      
      case 'windows':
        return `[INPUT]
    Name         winevtlog
    Tag          windows.system
    Channels     System,Application,Security
    Interval_Sec 1
    Read_From_Tail On`;
      
      default:
        return '';
    }
  }
  
  /**
   * Chemin du certificat selon l'OS
   */
  private getCertPath(osType: OSType): string {
    switch (osType) {
      case 'linux':
        return '/etc/fluent-bit/certs/hasfy-ca.crt.pem';
      case 'macos':
        return '/usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem';
      case 'windows':
        return 'C:\\\\Program Files\\\\fluent-bit\\\\certs\\\\hasfy-ca.crt.pem';
      default:
        return '/etc/fluent-bit/certs/hasfy-ca.crt.pem';
    }
  }
  
  /**
   * Génère le script d'installation selon l'OS
   */
  private generateInstallScript(options: PackageBuilderOptions): string {
    const { osType, clientSlug, agentVersion, hostname } = options;
    
    switch (osType) {
      case 'linux':
        return this.generateLinuxInstallScript(clientSlug, agentVersion, hostname);
      case 'macos':
        return this.generateMacOSInstallScript(clientSlug, agentVersion, hostname);
      case 'windows':
        return this.generateWindowsInstallScript(clientSlug, agentVersion, hostname);
      default:
        return '';
    }
  }
  
  /**
   * Script d'installation Linux
   */
  private generateLinuxInstallScript(clientSlug: string, version: string, hostname: string): string {
    return `#!/bin/bash
# Hasfy Agent Installer for Linux
# Client: ${clientSlug}
# Hostname: ${hostname}
# Version: ${version}

set -e

echo "======================================"
echo "  Hasfy Agent Installation"
echo "  Client: ${clientSlug}"
echo "======================================"

# Vérifier les privilèges root
if [ "$EUID" -ne 0 ]; then 
  echo "Erreur: Ce script doit être exécuté avec sudo"
  exit 1
fi

# Détecter la distribution
if [ -f /etc/debian_version ]; then
    DISTRO="debian"
elif [ -f /etc/redhat-release ]; then
    DISTRO="redhat"
else
    echo "Distribution non supportée"
    exit 1
fi

# Installation selon la distribution
if [ "$DISTRO" = "debian" ]; then
    echo "Installation pour Debian/Ubuntu..."
    
    # Ajouter le repository Fluent Bit
    wget -qO - https://packages.fluentbit.io/fluentbit.key | apt-key add -
    echo "deb https://packages.fluentbit.io/ubuntu/jammy jammy main" > /etc/apt/sources.list.d/fluent-bit.list
    
    apt-get update
    apt-get install -y fluent-bit=${version}*
    
elif [ "$DISTRO" = "redhat" ]; then
    echo "Installation pour RHEL/CentOS..."
    
    cat > /etc/yum.repos.d/fluent-bit.repo <<EOF
[fluent-bit]
name = Fluent Bit
baseurl = https://packages.fluentbit.io/centos/8
gpgcheck=1
gpgkey=https://packages.fluentbit.io/fluentbit.key
enabled=1
EOF
    
    yum install -y fluent-bit-${version}
fi

# Créer les répertoires nécessaires
mkdir -p /etc/fluent-bit/certs
mkdir -p /var/lib/fluent-bit

# Copier les fichiers de configuration
SCRIPT_DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
cp "$SCRIPT_DIR/fluent-bit.conf" /etc/fluent-bit/fluent-bit.conf
cp "$SCRIPT_DIR/hasfy-ca.crt.pem" /etc/fluent-bit/certs/hasfy-ca.crt.pem

# Définir les permissions
chmod 644 /etc/fluent-bit/fluent-bit.conf
chmod 644 /etc/fluent-bit/certs/hasfy-ca.crt.pem
chown -R root:root /etc/fluent-bit

# Créer le service systemd
cat > /etc/systemd/system/fluent-bit.service <<EOF
[Unit]
Description=Fluent Bit - Hasfy Agent
Documentation=https://docs.fluentbit.io/
After=network.target

[Service]
Type=simple
ExecStart=/opt/fluent-bit/bin/fluent-bit -c /etc/fluent-bit/fluent-bit.conf
Restart=always
RestartSec=10s

[Install]
WantedBy=multi-user.target
EOF

# Activer et démarrer le service
systemctl daemon-reload
systemctl enable fluent-bit
systemctl start fluent-bit

echo ""
echo "✓ Installation terminée avec succès!"
echo ""
echo "Vérifier le statut:"
echo "  sudo systemctl status fluent-bit"
echo ""
echo "Voir les logs:"
echo "  sudo journalctl -u fluent-bit -f"
echo ""
`;
  }
  
  /**
   * Script d'installation macOS
   */
  private generateMacOSInstallScript(clientSlug: string, version: string, hostname: string): string {
    return `#!/bin/bash
# Hasfy Agent Installer for macOS
# Client: ${clientSlug}
# Hostname: ${hostname}
# Version: ${version}

set -e

echo "======================================"
echo "  Hasfy Agent Installation"
echo "  Client: ${clientSlug}"
echo "======================================"

# Vérifier Homebrew
if ! command -v brew &> /dev/null; then
    echo "Homebrew n'est pas installé. Installation..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi

# Installer Fluent Bit
echo "Installation de Fluent Bit..."
brew install fluent-bit

# Créer les répertoires
sudo mkdir -p /usr/local/etc/fluent-bit/certs
sudo mkdir -p /usr/local/var/lib/fluent-bit

# Copier les fichiers
SCRIPT_DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
sudo cp "$SCRIPT_DIR/fluent-bit.conf" /usr/local/etc/fluent-bit/fluent-bit.conf
sudo cp "$SCRIPT_DIR/hasfy-ca.crt.pem" /usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem

# Permissions
sudo chmod 644 /usr/local/etc/fluent-bit/fluent-bit.conf
sudo chmod 644 /usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem

# Créer le LaunchDaemon
sudo tee /Library/LaunchDaemons/com.hasfy.fluentbit.plist > /dev/null <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.hasfy.fluentbit</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/fluent-bit</string>
        <string>-c</string>
        <string>/usr/local/etc/fluent-bit/fluent-bit.conf</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardErrorPath</key>
    <string>/usr/local/var/log/fluent-bit-error.log</string>
    <key>StandardOutPath</key>
    <string>/usr/local/var/log/fluent-bit.log</string>
</dict>
</plist>
EOF

# Charger le service
sudo launchctl load /Library/LaunchDaemons/com.hasfy.fluentbit.plist

echo ""
echo "✓ Installation terminée avec succès!"
echo ""
echo "Vérifier le statut:"
echo "  sudo launchctl list | grep hasfy"
echo ""
echo "Voir les logs:"
echo "  tail -f /usr/local/var/log/fluent-bit.log"
echo ""
`;
  }
  
  /**
   * Script d'installation Windows (PowerShell)
   */
  private generateWindowsInstallScript(clientSlug: string, version: string, hostname: string): string {
    return `# Hasfy Agent Installer for Windows
# Client: ${clientSlug}
# Hostname: ${hostname}
# Version: ${version}

$ErrorActionPreference = "Stop"

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "  Hasfy Agent Installation" -ForegroundColor Cyan
Write-Host "  Client: ${clientSlug}" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# Vérifier les privilèges administrateur
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "ERREUR: Ce script doit être exécuté en tant qu'administrateur" -ForegroundColor Red
    Write-Host "Clic droit sur PowerShell > Exécuter en tant qu'administrateur" -ForegroundColor Yellow
    exit 1
}

# Variables
$fluentBitVersion = "${version}"
$installDir = "C:\\Program Files\\fluent-bit"
$configDir = "$installDir\\conf"
$certDir = "$installDir\\certs"
$downloadUrl = "https://packages.fluentbit.io/windows/fluent-bit-$fluentBitVersion-win64.exe"

# Télécharger Fluent Bit
Write-Host "Téléchargement de Fluent Bit $fluentBitVersion..." -ForegroundColor Yellow
$installerPath = "$env:TEMP\\fluent-bit-installer.exe"

try {
    Invoke-WebRequest -Uri $downloadUrl -OutFile $installerPath -UseBasicParsing
    Write-Host "✓ Téléchargement terminé" -ForegroundColor Green
} catch {
    Write-Host "✗ Erreur lors du téléchargement: $_" -ForegroundColor Red
    exit 1
}

# Installer Fluent Bit
Write-Host "Installation de Fluent Bit..." -ForegroundColor Yellow
Start-Process -FilePath $installerPath -ArgumentList "/S" -Wait -NoNewWindow
Write-Host "✓ Installation terminée" -ForegroundColor Green

# Créer les répertoires
Write-Host "Configuration des répertoires..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path $certDir | Out-Null
New-Item -ItemType Directory -Force -Path "$installDir\\storage" | Out-Null

# Copier les fichiers de configuration
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Copy-Item "$scriptDir\\fluent-bit.conf" -Destination "$configDir\\fluent-bit.conf" -Force
Copy-Item "$scriptDir\\hasfy-ca.crt.pem" -Destination "$certDir\\hasfy-ca.crt.pem" -Force
Write-Host "✓ Configuration copiée" -ForegroundColor Green

# Installer le service Windows
Write-Host "Installation du service Windows..." -ForegroundColor Yellow
$fluentBitExe = "$installDir\\bin\\fluent-bit.exe"

# Arrêter le service s'il existe déjà
$service = Get-Service -Name "fluent-bit" -ErrorAction SilentlyContinue
if ($service) {
    Stop-Service -Name "fluent-bit" -Force
    Start-Process -FilePath "sc.exe" -ArgumentList "delete", "fluent-bit" -Wait -NoNewWindow
    Start-Sleep -Seconds 2
}

# Créer le service
$serviceName = "fluent-bit"
$serviceDisplayName = "Fluent Bit - Hasfy Agent"
$serviceDescription = "Hasfy log collection agent for ${clientSlug}"

Start-Process -FilePath "sc.exe" -ArgumentList "create", $serviceName, \`
    "binPath=", "\`"$fluentBitExe\`" -c \`"$configDir\\fluent-bit.conf\`"", \`
    "start=", "auto", \`
    "DisplayName=", "\`"$serviceDisplayName\`"" -Wait -NoNewWindow

Start-Process -FilePath "sc.exe" -ArgumentList "description", $serviceName, \`
    "\`"$serviceDescription\`"" -Wait -NoNewWindow

# Démarrer le service
Write-Host "Démarrage du service..." -ForegroundColor Yellow
Start-Service -Name "fluent-bit"
Write-Host "✓ Service démarré" -ForegroundColor Green

# Vérifier le statut
Write-Host ""
Write-Host "======================================"  -ForegroundColor Cyan
Write-Host "  Installation terminée avec succès!" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

$service = Get-Service -Name "fluent-bit"
Write-Host "Statut du service:" -ForegroundColor Yellow
Write-Host "  Nom: $($service.DisplayName)" -ForegroundColor White
Write-Host "  État: $($service.Status)" -ForegroundColor $(if ($service.Status -eq "Running") { "Green" } else { "Red" })
Write-Host "  Démarrage: $($service.StartType)" -ForegroundColor White
Write-Host ""

Write-Host "Commandes utiles:" -ForegroundColor Yellow
Write-Host "  Voir le statut: Get-Service fluent-bit" -ForegroundColor White
Write-Host "  Redémarrer: Restart-Service fluent-bit" -ForegroundColor White
Write-Host "  Arrêter: Stop-Service fluent-bit" -ForegroundColor White
Write-Host "  Logs: http://localhost:2020" -ForegroundColor White
Write-Host ""
`;
  }
  
  /**
   * Récupère le certificat CA
   */
  private getCACertificate(): string {
    // En production, charger depuis un fichier ou variable d'environnement
    return process.env.HASFY_CA_CERTIFICATE || `-----BEGIN CERTIFICATE-----
MIIDXTCCAkWgAwIBAgIJAKJ5VZ8K5xY5MA0GCSqGSIb3DQEBCwUAMEUxCzAJBgNV
BAYTAkZSMRMwEQYDVQQIDApTb21lLVN0YXRlMQ0wCwYDVQQKDARIYXNmeTESMBAG
A1UEAwwJaGFzZnkuZnIwHhcNMjMwMTAxMDAwMDAwWhcNMzMwMTAxMDAwMDAwWjBF
MQswCQYDVQQGEwJGUjETMBEGA1UECAwKU29tZS1TdGF0ZTENMAsGA1UECgwESGFz
ZnkxEjAQBgNVBAMMCWhhc2Z5LmZyMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIB
CgKCAQEA0Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8
Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN8Z5xN
EXAMPLE CERTIFICATE - REPLACE IN PRODUCTION
-----END CERTIFICATE-----`;
  }
  
  /**
   * Génère le README personnalisé
   */
  private generateReadme(options: PackageBuilderOptions): string {
    const { clientSlug, clientName, osType, hostname, agentVersion } = options;
    
    const osInstructions = {
      linux: `## Installation sur Linux

1. Extraire l'archive:
   \`\`\`bash
   tar -xzf hasfy-agent-${clientSlug}-linux.tar.gz
   cd hasfy-agent-${clientSlug}-linux
   \`\`\`

2. Rendre le script exécutable:
   \`\`\`bash
   chmod +x install.sh
   \`\`\`

3. Exécuter l'installation (nécessite sudo):
   \`\`\`bash
   sudo ./install.sh
   \`\`\`

4. Vérifier le statut:
   \`\`\`bash
   sudo systemctl status fluent-bit
   \`\`\`

## Désinstallation

\`\`\`bash
sudo systemctl stop fluent-bit
sudo systemctl disable fluent-bit
sudo apt remove fluent-bit
sudo rm -rf /etc/fluent-bit
\`\`\``,

      macos: `## Installation sur macOS

1. Extraire l'archive:
   \`\`\`bash
   tar -xzf hasfy-agent-${clientSlug}-macos.tar.gz
   cd hasfy-agent-${clientSlug}-macos
   \`\`\`

2. Rendre le script exécutable:
   \`\`\`bash
   chmod +x install.sh
   \`\`\`

3. Exécuter l'installation (nécessite sudo):
   \`\`\`bash
   sudo ./install.sh
   \`\`\`

4. Vérifier le statut:
   \`\`\`bash
   sudo launchctl list | grep hasfy
   \`\`\`

## Désinstallation

\`\`\`bash
sudo launchctl unload /Library/LaunchDaemons/com.hasfy.fluentbit.plist
sudo rm /Library/LaunchDaemons/com.hasfy.fluentbit.plist
brew uninstall fluent-bit
sudo rm -rf /usr/local/etc/fluent-bit
\`\`\``,

      windows: `## Installation sur Windows

1. Extraire l'archive ZIP
2. Ouvrir PowerShell **en tant qu'administrateur**:
   - Clic droit sur le menu Démarrer
   - Sélectionner "Windows PowerShell (Admin)"
3. Naviguer vers le dossier extrait:
   \`\`\`powershell
   cd C:\\Users\\VotreNom\\Downloads\\hasfy-agent-${clientSlug}-windows
   \`\`\`
4. Autoriser l'exécution de scripts (si nécessaire):
   \`\`\`powershell
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
   \`\`\`
5. Exécuter l'installation:
   \`\`\`powershell
   .\\install.ps1
   \`\`\`
6. Vérifier le statut:
   \`\`\`powershell
   Get-Service fluent-bit
   \`\`\`

## Désinstallation

\`\`\`powershell
Stop-Service fluent-bit
sc.exe delete fluent-bit
Remove-Item -Recurse "C:\\Program Files\\fluent-bit"
\`\`\``
    };
    
    return `# Agent Hasfy - ${clientName}

Package d'installation personnalisé pour la collecte de logs.

## Informations

- **Client**: ${clientName} (${clientSlug})
- **Hostname**: ${hostname}
- **Version Fluent Bit**: ${agentVersion}
- **Système**: ${osType}
- **Généré le**: ${new Date().toLocaleString('fr-FR')}

${osInstructions[osType]}

## Vérification

Une fois installé, l'agent devrait apparaître dans votre dashboard Hasfy dans les 2-3 minutes.

### Vérifier les logs localement

- **Linux**: \`sudo journalctl -u fluent-bit -f\`
- **macOS**: \`tail -f /usr/local/var/log/fluent-bit.log\`
- **Windows**: Ouvrir l'Observateur d'événements (Event Viewer)

### Vérifier la connexion

L'agent expose une API de monitoring sur le port 2020:
\`\`\`bash
curl http://localhost:2020/api/v1/metrics
\`\`\`

## Troubleshooting

### L'agent ne démarre pas

1. Vérifier la configuration:
   - Linux/macOS: \`cat /etc/fluent-bit/fluent-bit.conf\`
   - Windows: \`type "C:\\Program Files\\fluent-bit\\conf\\fluent-bit.conf"\`

2. Vérifier les permissions des certificats

3. Vérifier la connectivité réseau vers ${options.ingestUrl}

### Les logs n'apparaissent pas dans le dashboard

1. Attendre 2-3 minutes (délai d'indexation)
2. Vérifier que l'agent envoie des données:
   \`\`\`bash
   curl http://localhost:2020/api/v1/metrics | grep output
   \`\`\`
3. Consulter les logs de l'agent (voir commandes ci-dessus)

### Erreur de certificat TLS

Si vous voyez des erreurs TLS:
1. Vérifier que le certificat CA est présent
2. Vérifier la date système (certificats expirés)
3. Vérifier la connectivité HTTPS vers ${options.ingestUrl}

## Support

Pour toute assistance:
- Dashboard: https://dashboard.hasfy.fr
- Email: support@hasfy.fr
- Documentation: https://docs.hasfy.fr

## Fichiers inclus

- \`fluent-bit.conf\` - Configuration Fluent Bit pré-configurée
- \`${osType === 'windows' ? 'install.ps1' : 'install.sh'}\` - Script d'installation automatique
- \`hasfy-ca.crt.pem\` - Certificat CA pour TLS
- \`metadata.json\` - Métadonnées du package
- \`README.md\` - Ce fichier

## Licence

Ce package est fourni dans le cadre de votre souscription Hasfy.
Propriété de ${clientName}.
`;
  }
  
  /**
   * Génère les métadonnées du package
   */
  private generateMetadata(options: PackageBuilderOptions) {
    return {
      client: {
        slug: options.clientSlug,
        name: options.clientName,
      },
      agent: {
        hostname: options.hostname,
        osType: options.osType,
        version: options.agentVersion,
      },
      package: {
        generatedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 jours
      },
      ingest: {
        url: options.ingestUrl,
      },
    };
  }
  
  /**
   * Retourne le nom de fichier pour le package
   */
  static getPackageFilename(clientSlug: string, osType: OSType): string {
    const extension = osType === 'windows' ? 'zip' : 'tar.gz';
    return `hasfy-agent-${clientSlug}-${osType}.${extension}`;
  }
}

export const packageBuilderService = new PackageBuilderService();
