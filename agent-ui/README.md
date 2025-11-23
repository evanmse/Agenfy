# Hasfy Agent UI

Simple Python GUI application to monitor Fluent Bit agent status.

## Features

- Real-time agent status monitoring
- System metrics display (CPU, Memory)
- Error reporting
- Automatic heartbeat to Hasfy API
- Cross-platform support (Windows, macOS, Linux)

## Installation

### Prerequisites

- Python 3.8 or higher
- Fluent Bit installed and configured

### Install Dependencies

```bash
pip install -r requirements.txt
```

## Usage

### Linux

```bash
python3 hasfy_agent_ui.py
```

### macOS

```bash
python3 hasfy_agent_ui.py
```

### Windows

```powershell
python hasfy_agent_ui.py
```

## Configuration

The agent UI reads the agent ID from:
- Linux: `/etc/fluent-bit/hasfy-agent-id.txt`
- macOS: `/usr/local/etc/fluent-bit/hasfy-agent-id.txt`
- Windows: `C:\Program Files\fluent-bit\hasfy-agent-id.txt`

This file is automatically created during agent installation.

## Building Standalone Executables

### Using PyInstaller

```bash
# Install PyInstaller
pip install pyinstaller

# Build executable
pyinstaller --onefile --windowed --name="Hasfy Agent Monitor" hasfy_agent_ui.py
```

The executable will be in the `dist/` directory.

## Customization

Replace the logo by adding a `logo.png` file in the same directory as the script.
