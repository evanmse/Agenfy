#!/usr/bin/env python3
"""
Hasfy Agent UI - Simple status monitor for Fluent Bit
Displays agent status with logo and error messages
"""

import sys
import subprocess
import platform
import time
import requests
from pathlib import Path
import tkinter as tk
from tkinter import ttk
from PIL import Image, ImageTk
import json
import psutil

# Configuration
API_URL = "https://api.hasfy.fr/api/agents/heartbeat"
AGENT_ID_FILE = "/etc/fluent-bit/hasfy-agent-id.txt"
CHECK_INTERVAL = 60  # seconds

class HasfyAgentUI:
    def __init__(self, root):
        self.root = root
        self.root.title("Hasfy Agent Monitor")
        self.root.geometry("400x500")
        self.root.resizable(False, False)
        
        # Load agent ID
        self.agent_id = self.load_agent_id()
        
        # Create UI
        self.create_widgets()
        
        # Start monitoring
        self.update_status()
        
    def load_agent_id(self):
        """Load agent ID from file"""
        try:
            if Path(AGENT_ID_FILE).exists():
                with open(AGENT_ID_FILE, 'r') as f:
                    return f.read().strip()
        except Exception as e:
            print(f"Error loading agent ID: {e}")
        return None
    
    def create_widgets(self):
        """Create UI widgets"""
        # Header with logo
        header_frame = tk.Frame(self.root, bg="#1e293b", height=100)
        header_frame.pack(fill=tk.X)
        
        # Logo (placeholder - replace with actual logo)
        logo_label = tk.Label(
            header_frame,
            text="HASFY",
            font=("Arial", 32, "bold"),
            fg="#60a5fa",
            bg="#1e293b"
        )
        logo_label.pack(pady=20)
        
        # Main content
        content_frame = tk.Frame(self.root, bg="white")
        content_frame.pack(fill=tk.BOTH, expand=True, padx=20, pady=20)
        
        # Status indicator
        status_frame = tk.Frame(content_frame, bg="white")
        status_frame.pack(fill=tk.X, pady=10)
        
        tk.Label(
            status_frame,
            text="Agent Status:",
            font=("Arial", 12, "bold"),
            bg="white"
        ).pack(side=tk.LEFT)
        
        self.status_label = tk.Label(
            status_frame,
            text="Checking...",
            font=("Arial", 12),
            bg="white",
            fg="#6b7280"
        )
        self.status_label.pack(side=tk.LEFT, padx=10)
        
        self.status_indicator = tk.Canvas(
            status_frame,
            width=20,
            height=20,
            bg="white",
            highlightthickness=0
        )
        self.status_indicator.pack(side=tk.LEFT)
        
        # Agent info
        info_frame = tk.LabelFrame(
            content_frame,
            text="Agent Information",
            font=("Arial", 10, "bold"),
            bg="white",
            padx=10,
            pady=10
        )
        info_frame.pack(fill=tk.X, pady=10)
        
        self.hostname_label = tk.Label(
            info_frame,
            text=f"Hostname: {platform.node()}",
            font=("Arial", 9),
            bg="white",
            anchor=tk.W
        )
        self.hostname_label.pack(fill=tk.X)
        
        self.os_label = tk.Label(
            info_frame,
            text=f"OS: {platform.system()} {platform.release()}",
            font=("Arial", 9),
            bg="white",
            anchor=tk.W
        )
        self.os_label.pack(fill=tk.X)
        
        self.agent_id_label = tk.Label(
            info_frame,
            text=f"Agent ID: {self.agent_id or 'Not configured'}",
            font=("Arial", 9),
            bg="white",
            anchor=tk.W
        )
        self.agent_id_label.pack(fill=tk.X)
        
        # Metrics
        metrics_frame = tk.LabelFrame(
            content_frame,
            text="System Metrics",
            font=("Arial", 10, "bold"),
            bg="white",
            padx=10,
            pady=10
        )
        metrics_frame.pack(fill=tk.X, pady=10)
        
        self.cpu_label = tk.Label(
            metrics_frame,
            text="CPU: --",
            font=("Arial", 9),
            bg="white",
            anchor=tk.W
        )
        self.cpu_label.pack(fill=tk.X)
        
        self.memory_label = tk.Label(
            metrics_frame,
            text="Memory: --",
            font=("Arial", 9),
            bg="white",
            anchor=tk.W
        )
        self.memory_label.pack(fill=tk.X)
        
        # Errors
        self.error_frame = tk.LabelFrame(
            content_frame,
            text="Errors",
            font=("Arial", 10, "bold"),
            bg="white",
            fg="red",
            padx=10,
            pady=10
        )
        
        self.error_text = tk.Text(
            self.error_frame,
            height=5,
            font=("Arial", 9),
            bg="#fef2f2",
            fg="#991b1b",
            wrap=tk.WORD
        )
        self.error_text.pack(fill=tk.BOTH, expand=True)
        
        # Last update
        self.last_update_label = tk.Label(
            content_frame,
            text="Last update: Never",
            font=("Arial", 8),
            bg="white",
            fg="#6b7280"
        )
        self.last_update_label.pack(pady=5)
        
    def check_fluent_bit_status(self):
        """Check if Fluent Bit service is running"""
        system = platform.system()
        
        try:
            if system == "Linux":
                result = subprocess.run(
                    ["systemctl", "is-active", "fluent-bit"],
                    capture_output=True,
                    text=True
                )
                return result.stdout.strip() == "active"
            elif system == "Darwin":  # macOS
                result = subprocess.run(
                    ["launchctl", "list", "com.hasfy.fluentbit"],
                    capture_output=True,
                    text=True
                )
                return result.returncode == 0
            elif system == "Windows":
                result = subprocess.run(
                    ["sc", "query", "fluent-bit"],
                    capture_output=True,
                    text=True
                )
                return "RUNNING" in result.stdout
        except Exception as e:
            print(f"Error checking service: {e}")
        
        return False
    
    def get_system_metrics(self):
        """Get CPU and memory usage"""
        try:
            cpu = psutil.cpu_percent(interval=1)
            memory = psutil.virtual_memory().percent
            return cpu, memory
        except Exception as e:
            print(f"Error getting metrics: {e}")
            return None, None
    
    def send_heartbeat(self, status, errors=None):
        """Send heartbeat to API"""
        if not self.agent_id:
            return
        
        try:
            cpu, memory = self.get_system_metrics()
            
            data = {
                "agentId": self.agent_id,
                "status": status,
                "cpuUsage": cpu,
                "memoryUsage": memory,
                "errors": errors or []
            }
            
            response = requests.post(
                API_URL,
                json=data,
                timeout=5
            )
            
            return response.status_code == 200
        except Exception as e:
            print(f"Error sending heartbeat: {e}")
            return False
    
    def update_status(self):
        """Update agent status"""
        is_running = self.check_fluent_bit_status()
        cpu, memory = self.get_system_metrics()
        
        # Update metrics
        if cpu is not None:
            self.cpu_label.config(text=f"CPU: {cpu:.1f}%")
        if memory is not None:
            self.memory_label.config(text=f"Memory: {memory:.1f}%")
        
        errors = []
        
        if is_running:
            self.status_label.config(text="Running", fg="#10b981")
            self.status_indicator.create_oval(2, 2, 18, 18, fill="#10b981", outline="")
            self.error_frame.pack_forget()
            self.send_heartbeat("active")
        else:
            self.status_label.config(text="Stopped", fg="#ef4444")
            self.status_indicator.create_oval(2, 2, 18, 18, fill="#ef4444", outline="")
            errors.append("Fluent Bit service is not running")
            self.error_text.delete(1.0, tk.END)
            self.error_text.insert(1.0, "\n".join(errors))
            self.error_frame.pack(fill=tk.X, pady=10)
            self.send_heartbeat("error", errors)
        
        # Update timestamp
        self.last_update_label.config(
            text=f"Last update: {time.strftime('%Y-%m-%d %H:%M:%S')}"
        )
        
        # Schedule next update
        self.root.after(CHECK_INTERVAL * 1000, self.update_status)

def main():
    """Main entry point"""
    root = tk.Tk()
    app = HasfyAgentUI(root)
    root.mainloop()

if __name__ == "__main__":
    main()
