import type { AgentConfig, OSType } from '@/types';

export class ConfigGeneratorService {
  private ingestUrl: string;
  private caCertificate?: string;

  constructor() {
    this.ingestUrl = process.env.NEXT_PUBLIC_INGEST_URL || 'https://ingest-os.hasfy.fr';
  }

  /**
   * Generate Fluent Bit configuration for a specific OS
   */
  generateFluentBitConfig(config: AgentConfig): string {
    const { clientSlug, apiKeyEncoded, indexPattern, flushInterval, osType } = config;

    const commonConfig = `[SERVICE]
    Flush        ${flushInterval || 5}
    Daemon       off
    Log_Level    info
    Parsers_File parsers.conf
    HTTP_Server  On
    HTTP_Listen  0.0.0.0
    HTTP_Port    2020

[INPUT]
    Name         ${this.getInputPlugin(osType)}
    Tag          system.${clientSlug}
    ${this.getInputSettings(osType)}

[OUTPUT]
    Name             opensearch
    Match            *
    Host             ${this.ingestUrl.replace('https://', '')}
    Port             443
    Index            ${indexPattern}

    # --- AUTHENTIFICATION API KEY ---
    Auth             Off
    HTTP_Header      Authorization ApiKey ${apiKeyEncoded}

    # --- SÉCURITÉ TLS EN PRODUCTION ---
    tls              On
    tls.verify       On
    tls.ca_file      ${this.getCertPath(osType)}
    
    Suppress_Type_Name On
`;

    return commonConfig;
  }

  /**
   * Get appropriate input plugin based on OS
   */
  private getInputPlugin(osType: OSType): string {
    switch (osType) {
      case 'linux':
      case 'macos':
        return 'systemd';
      case 'windows':
        return 'winevtlog';
      default:
        return 'systemd';
    }
  }

  /**
   * Get input-specific settings
   */
  private getInputSettings(osType: OSType): string {
    switch (osType) {
      case 'linux':
      case 'macos':
        return 'Systemd_Filter _TRANSPORT=journal';
      case 'windows':
        return `Channels     System,Application,Security
    Interval_Sec 1`;
      default:
        return 'Systemd_Filter _TRANSPORT=journal';
    }
  }

  /**
   * Get certificate path based on OS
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
   * Generate installation script for Linux
   */
  generateLinuxInstallScript(clientSlug: string, agentVersion: string): string {
    return `#!/bin/bash
set -e

echo "Installing Fluent Bit ${agentVersion} for Hasfy - Client: ${clientSlug}"

# Add Fluent Bit repository
wget -qO - https://packages.fluentbit.io/fluentbit.key | sudo apt-key add -
echo "deb https://packages.fluentbit.io/ubuntu/jammy jammy main" | sudo tee /etc/apt/sources.list.d/fluent-bit.list

# Install Fluent Bit
sudo apt-get update
sudo apt-get install -y fluent-bit=${agentVersion}

# Create certificate directory
sudo mkdir -p /etc/fluent-bit/certs

# Download configuration and certificate from Hasfy
echo "Downloading configuration..."
curl -o /tmp/fluent-bit.conf "https://api.hasfy.fr/api/agents/download/config?client=${clientSlug}&os=linux"
curl -o /tmp/hasfy-ca.crt.pem "https://api.hasfy.fr/api/agents/download/cert"

# Install configuration
sudo mv /tmp/fluent-bit.conf /etc/fluent-bit/fluent-bit.conf
sudo mv /tmp/hasfy-ca.crt.pem /etc/fluent-bit/certs/hasfy-ca.crt.pem
sudo chmod 644 /etc/fluent-bit/fluent-bit.conf
sudo chmod 644 /etc/fluent-bit/certs/hasfy-ca.crt.pem

# Enable and start service
sudo systemctl enable fluent-bit
sudo systemctl restart fluent-bit

echo "✓ Fluent Bit installed and configured successfully"
echo "✓ Service status:"
sudo systemctl status fluent-bit --no-pager
`;
  }

  /**
   * Generate installation script for macOS
   */
  generateMacOSInstallScript(clientSlug: string, agentVersion: string): string {
    return `#!/bin/bash
set -e

echo "Installing Fluent Bit ${agentVersion} for Hasfy - Client: ${clientSlug}"

# Install Fluent Bit via Homebrew
brew install fluent-bit

# Create certificate directory
sudo mkdir -p /usr/local/etc/fluent-bit/certs

# Download configuration and certificate from Hasfy
echo "Downloading configuration..."
curl -o /tmp/fluent-bit.conf "https://api.hasfy.fr/api/agents/download/config?client=${clientSlug}&os=macos"
curl -o /tmp/hasfy-ca.crt.pem "https://api.hasfy.fr/api/agents/download/cert"

# Install configuration
sudo mv /tmp/fluent-bit.conf /usr/local/etc/fluent-bit/fluent-bit.conf
sudo mv /tmp/hasfy-ca.crt.pem /usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem
sudo chmod 644 /usr/local/etc/fluent-bit/fluent-bit.conf
sudo chmod 644 /usr/local/etc/fluent-bit/certs/hasfy-ca.crt.pem

# Create and load LaunchDaemon
sudo bash -c 'cat > /Library/LaunchDaemons/com.hasfy.fluentbit.plist' <<EOF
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
</dict>
</plist>
EOF

sudo launchctl load /Library/LaunchDaemons/com.hasfy.fluentbit.plist

echo "✓ Fluent Bit installed and configured successfully"
`;
  }

  /**
   * Generate installation script for Windows (PowerShell)
   */
  generateWindowsInstallScript(clientSlug: string, agentVersion: string): string {
    return `# Fluent Bit Installation Script for Windows
# Client: ${clientSlug}
# Version: ${agentVersion}

$ErrorActionPreference = "Stop"

Write-Host "Installing Fluent Bit ${agentVersion} for Hasfy - Client: ${clientSlug}"

# Download Fluent Bit installer
$downloadUrl = "https://packages.fluentbit.io/windows/fluent-bit-${agentVersion}-win64.exe"
$installerPath = "$env:TEMP\\fluent-bit-installer.exe"

Write-Host "Downloading Fluent Bit..."
Invoke-WebRequest -Uri $downloadUrl -OutFile $installerPath

# Install Fluent Bit
Write-Host "Installing Fluent Bit..."
Start-Process -FilePath $installerPath -ArgumentList "/S" -Wait

# Create certificate directory
$certDir = "C:\\Program Files\\fluent-bit\\certs"
New-Item -ItemType Directory -Force -Path $certDir | Out-Null

# Download configuration and certificate
Write-Host "Downloading configuration..."
Invoke-WebRequest -Uri "https://api.hasfy.fr/api/agents/download/config?client=${clientSlug}&os=windows" -OutFile "C:\\Program Files\\fluent-bit\\conf\\fluent-bit.conf"
Invoke-WebRequest -Uri "https://api.hasfy.fr/api/agents/download/cert" -OutFile "$certDir\\hasfy-ca.crt.pem"

# Install as Windows Service
Write-Host "Installing Fluent Bit service..."
& "C:\\Program Files\\fluent-bit\\bin\\fluent-bit.exe" -c "C:\\Program Files\\fluent-bit\\conf\\fluent-bit.conf" --service-install

# Start the service
Start-Service -Name "fluent-bit"

Write-Host "✓ Fluent Bit installed and configured successfully"
Write-Host "✓ Service status:"
Get-Service -Name "fluent-bit"
`;
  }

  /**
   * Generate complete installation package
   */
  generateInstallPackage(clientSlug: string, osType: OSType, apiKeyEncoded: string, agentVersion: string) {
    const indexPattern = `hasfy-${clientSlug}-syslogs-$Y.$M.$D`;
    
    const config: AgentConfig = {
      clientSlug,
      apiKeyEncoded,
      ingestUrl: this.ingestUrl,
      osType,
      indexPattern,
      flushInterval: 5,
    };

    const fluentBitConfig = this.generateFluentBitConfig(config);
    
    let installScript = '';
    let scriptExtension = '';

    switch (osType) {
      case 'linux':
        installScript = this.generateLinuxInstallScript(clientSlug, agentVersion);
        scriptExtension = 'sh';
        break;
      case 'macos':
        installScript = this.generateMacOSInstallScript(clientSlug, agentVersion);
        scriptExtension = 'sh';
        break;
      case 'windows':
        installScript = this.generateWindowsInstallScript(clientSlug, agentVersion);
        scriptExtension = 'ps1';
        break;
    }

    return {
      config: fluentBitConfig,
      installScript,
      scriptExtension,
      readme: this.generateReadme(clientSlug, osType),
    };
  }

  /**
   * Generate README for agent installation
   */
  private generateReadme(clientSlug: string, osType: OSType): string {
    const osInstructions = {
      linux: `## Installation on Linux

1. Download and extract this package
2. Make the install script executable:
   \`\`\`bash
   chmod +x install.sh
   \`\`\`
3. Run the installation script with sudo:
   \`\`\`bash
   sudo ./install.sh
   \`\`\`
4. Verify the service is running:
   \`\`\`bash
   sudo systemctl status fluent-bit
   \`\`\``,
      
      macos: `## Installation on macOS

1. Download and extract this package
2. Make the install script executable:
   \`\`\`bash
   chmod +x install.sh
   \`\`\`
3. Run the installation script with sudo:
   \`\`\`bash
   sudo ./install.sh
   \`\`\`
4. Verify the service is running:
   \`\`\`bash
   sudo launchctl list | grep hasfy
   \`\`\``,
      
      windows: `## Installation on Windows

1. Download and extract this package
2. Open PowerShell as Administrator
3. Navigate to the extracted folder
4. Run the installation script:
   \`\`\`powershell
   .\\install.ps1
   \`\`\`
5. Verify the service is running:
   \`\`\`powershell
   Get-Service fluent-bit
   \`\`\``,
    };

    return `# Hasfy Agent Installation
# Client: ${clientSlug}

${osInstructions[osType]}

## Troubleshooting

If the agent is not sending logs, check:

1. Service status (see commands above)
2. Fluent Bit logs:
   - Linux: \`journalctl -u fluent-bit -f\`
   - macOS: \`tail -f /usr/local/var/log/fluent-bit.log\`
   - Windows: Event Viewer > Applications and Services Logs

3. Network connectivity to ${this.ingestUrl}

## Support

Contact Hasfy support for assistance.
`;
  }
}

export const configGeneratorService = new ConfigGeneratorService();
