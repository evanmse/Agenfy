# Guide d'Installation des Agents Hasfy

Ce guide détaille l'installation et la configuration des agents Fluent Bit pour votre infrastructure.

## Prérequis

- Accès administrateur/root sur la machine cible
- Connexion réseau vers `ingest-os.hasfy.fr` (port 443)
- Client créé dans Hasfy avec API Key générée

## Installation par OS

### Linux (Ubuntu/Debian)

1. **Télécharger le package d'installation**

```bash
curl -O https://api.hasfy.fr/api/agents/download?clientId=YOUR_CLIENT_ID&osType=linux&hostname=$(hostname)&osVersion=$(lsb_release -d | cut -f2)
```

2. **Extraire et installer**

```bash
tar -xzf hasfy-agent-linux.tar.gz
cd hasfy-agent
sudo ./install.sh
```

3. **Vérifier l'installation**

```bash
sudo systemctl status fluent-bit
```

4. **Consulter les logs**

```bash
sudo journalctl -u fluent-bit -f
```

### macOS

1. **Télécharger le package d'installation**

```bash
curl -O https://api.hasfy.fr/api/agents/download?clientId=YOUR_CLIENT_ID&osType=macos&hostname=$(hostname)&osVersion=$(sw_vers -productVersion)
```

2. **Extraire et installer**

```bash
tar -xzf hasfy-agent-macos.tar.gz
cd hasfy-agent
sudo ./install.sh
```

3. **Vérifier l'installation**

```bash
sudo launchctl list | grep hasfy
```

4. **Consulter les logs**

```bash
tail -f /usr/local/var/log/fluent-bit.log
```

### Windows

1. **Télécharger le package d'installation**

Ouvrir PowerShell en tant qu'Administrateur:

```powershell
Invoke-WebRequest -Uri "https://api.hasfy.fr/api/agents/download?clientId=YOUR_CLIENT_ID&osType=windows&hostname=$env:COMPUTERNAME&osVersion=$(Get-WmiObject Win32_OperatingSystem).Version" -OutFile "hasfy-agent-windows.zip"
```

2. **Extraire et installer**

```powershell
Expand-Archive -Path "hasfy-agent-windows.zip" -DestinationPath "hasfy-agent"
cd hasfy-agent
.\install.ps1
```

3. **Vérifier l'installation**

```powershell
Get-Service fluent-bit
```

4. **Consulter les logs**

Ouvrir l'Observateur d'événements > Journaux des applications et des services > fluent-bit

## Configuration

### Fichiers de Configuration

- **Linux**: `/etc/fluent-bit/fluent-bit.conf`
- **macOS**: `/usr/local/etc/fluent-bit/fluent-bit.conf`
- **Windows**: `C:\Program Files\fluent-bit\conf\fluent-bit.conf`

### Certificat TLS

Le certificat CA est automatiquement installé lors de l'installation:

- **Linux**: `/etc/fluent-bit/certs/hasfy-ca.crt.pem`
- **macOS**: `/usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem`
- **Windows**: `C:\Program Files\fluent-bit\certs\hasfy-ca.crt.pem`

### API Key

L'API Key est intégrée dans la configuration et encodée en Base64. Elle ne doit **jamais** être partagée.

## Monitoring

### Interface Graphique Agent (Optionnel)

Pour installer l'interface de monitoring Python:

```bash
# Linux/macOS
cd agent-ui
pip3 install -r requirements.txt
python3 hasfy_agent_ui.py

# Windows
cd agent-ui
pip install -r requirements.txt
python hasfy_agent_ui.py
```

### Heartbeat Automatique

L'agent envoie automatiquement un heartbeat toutes les 60 secondes à l'API Hasfy avec:
- État de l'agent (actif/erreur)
- Métriques CPU et RAM
- Nombre d'événements traités
- Erreurs éventuelles

## Mise à Jour

### Mise à Jour de Configuration

Pour télécharger une nouvelle configuration sans réinstaller:

```bash
# Linux
curl -o /tmp/fluent-bit.conf "https://api.hasfy.fr/api/agents/download/config?client=YOUR_CLIENT_SLUG&os=linux"
sudo mv /tmp/fluent-bit.conf /etc/fluent-bit/fluent-bit.conf
sudo systemctl restart fluent-bit

# macOS
curl -o /tmp/fluent-bit.conf "https://api.hasfy.fr/api/agents/download/config?client=YOUR_CLIENT_SLUG&os=macos"
sudo mv /tmp/fluent-bit.conf /usr/local/etc/fluent-bit/fluent-bit.conf
sudo launchctl stop com.hasfy.fluentbit
sudo launchctl start com.hasfy.fluentbit

# Windows (PowerShell Admin)
Invoke-WebRequest -Uri "https://api.hasfy.fr/api/agents/download/config?client=YOUR_CLIENT_SLUG&os=windows" -OutFile "C:\Program Files\fluent-bit\conf\fluent-bit.conf"
Restart-Service fluent-bit
```

### Mise à Jour du Binaire Fluent Bit

#### Linux (Ubuntu/Debian)

```bash
# Mettre à jour la version
sudo apt-get update
sudo apt-get install fluent-bit=3.1.9

# Redémarrer le service
sudo systemctl restart fluent-bit
```

#### macOS

```bash
# Mettre à jour via Homebrew
brew upgrade fluent-bit

# Redémarrer le service
sudo launchctl stop com.hasfy.fluentbit
sudo launchctl start com.hasfy.fluentbit
```

#### Windows

Télécharger le nouvel installateur depuis [packages.fluentbit.io](https://packages.fluentbit.io/windows/) et exécuter.

## Désinstallation

### Linux

```bash
sudo systemctl stop fluent-bit
sudo systemctl disable fluent-bit
sudo apt-get remove fluent-bit
sudo rm -rf /etc/fluent-bit
```

### macOS

```bash
sudo launchctl unload /Library/LaunchDaemons/com.hasfy.fluentbit.plist
sudo rm /Library/LaunchDaemons/com.hasfy.fluentbit.plist
brew uninstall fluent-bit
sudo rm -rf /usr/local/etc/fluent-bit
```

### Windows

```powershell
Stop-Service fluent-bit
& "C:\Program Files\fluent-bit\uninstall.exe"
```

## Troubleshooting

### L'agent ne démarre pas

1. Vérifier les logs (voir commandes ci-dessus)
2. Vérifier que le port 443 est accessible:
   ```bash
   curl -I https://ingest-os.hasfy.fr
   ```
3. Vérifier la configuration:
   ```bash
   fluent-bit -c /etc/fluent-bit/fluent-bit.conf --dry-run
   ```

### Pas de logs dans OpenSearch

1. Vérifier que l'agent est actif
2. Vérifier que l'API Key n'a pas été révoquée (dashboard Hasfy)
3. Vérifier les erreurs dans les logs de l'agent
4. Contacter le support Hasfy

### Performances dégradées

1. Réduire le `Flush` interval dans la configuration
2. Vérifier l'utilisation CPU/RAM de Fluent Bit
3. Activer le buffer disque si beaucoup de logs

## Support

- Dashboard: https://dashboard.hasfy.fr
- Email: support@hasfy.fr
- Documentation: https://docs.hasfy.fr
