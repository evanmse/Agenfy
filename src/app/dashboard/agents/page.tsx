'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Agent {
  id: string;
  hostname: string;
  osType: string;
  status: string;
  lastHeartbeat: string | null;
  client: {
    name: string;
    slug: string;
  };
}

interface ClientAgents {
  clientId: string;
  clientName: string;
  clientSlug: string;
  agents: Agent[];
  activeCount: number;
  totalCount: number;
}

export default function AgentsPage() {
  const [clientAgents, setClientAgents] = useState<ClientAgents[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');

  useEffect(() => {
    fetchAgents();
    const interval = setInterval(fetchAgents, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchAgents = async () => {
    try {
      const response = await fetch('/api/agents');
      const data = await response.json();
      
      // Group agents by client
      const grouped = data.agents.reduce((acc: any, agent: Agent) => {
        const clientId = agent.client?.name || 'Unknown';
        if (!acc[clientId]) {
          acc[clientId] = {
            clientId: agent.client?.name || 'unknown',
            clientName: agent.client?.name || 'Unknown Client',
            clientSlug: agent.client?.slug || 'unknown',
            agents: [],
            activeCount: 0,
            totalCount: 0,
          };
        }
        acc[clientId].agents.push(agent);
        acc[clientId].totalCount++;
        if (agent.status === 'active') {
          acc[clientId].activeCount++;
        }
        return acc;
      }, {});

      setClientAgents(Object.values(grouped));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching agents:', error);
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'inactive':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
      case 'error':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    }
  };

  const getOSIcon = (osType: string) => {
    switch (osType.toLowerCase()) {
      case 'linux':
        return '🐧';
      case 'windows':
        return '🪟';
      case 'macos':
        return '🍎';
      default:
        return '💻';
    }
  };

  const filteredClients = clientAgents.map(client => ({
    ...client,
    agents: client.agents.filter(agent => {
      if (filter === 'all') return true;
      if (filter === 'active') return agent.status === 'active';
      if (filter === 'inactive') return agent.status !== 'active';
      return true;
    })
  })).filter(client => client.agents.length > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="sm:flex sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Agents
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Surveillance en temps réel de vos agents Fluent Bit
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="all">Tous les agents</option>
            <option value="active">Actifs uniquement</option>
            <option value="inactive">Inactifs uniquement</option>
          </select>
          <button
            onClick={fetchAgents}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            🔄 Actualiser
          </button>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Total Agents
          </div>
          <div className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {clientAgents.reduce((sum, c) => sum + c.totalCount, 0)}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Actifs
          </div>
          <div className="text-3xl font-bold text-green-600 mt-2">
            {clientAgents.reduce((sum, c) => sum + c.activeCount, 0)}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Inactifs
          </div>
          <div className="text-3xl font-bold text-gray-600 mt-2">
            {clientAgents.reduce((sum, c) => sum + (c.totalCount - c.activeCount), 0)}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="text-sm font-medium text-gray-500 dark:text-gray-400">
            Clients
          </div>
          <div className="text-3xl font-bold text-blue-600 mt-2">
            {clientAgents.length}
          </div>
        </div>
      </div>

      {/* Agents by Client */}
      <div className="space-y-6">
        {filteredClients.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center">
            <div className="text-gray-400 text-lg">
              Aucun agent trouvé
            </div>
          </div>
        ) : (
          filteredClients.map((client) => (
            <div
              key={client.clientId}
              className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden"
            >
              <div className="bg-gray-50 dark:bg-gray-700 px-6 py-4 border-b border-gray-200 dark:border-gray-600">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {client.clientName}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {client.activeCount} / {client.totalCount} agents actifs
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/clients/${client.clientSlug}`}
                    className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                  >
                    Voir les détails →
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {client.agents.map((agent) => (
                  <div
                    key={agent.id}
                    className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="text-2xl">
                          {getOSIcon(agent.osType)}
                        </div>
                        <div>
                          <div className="font-medium text-gray-900 dark:text-white">
                            {agent.hostname}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {agent.osType}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            Dernier heartbeat
                          </div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {agent.lastHeartbeat
                              ? new Date(agent.lastHeartbeat).toLocaleString('fr-FR')
                              : 'Jamais'}
                          </div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                            agent.status
                          )}`}
                        >
                          {agent.status === 'active' && '● Actif'}
                          {agent.status === 'inactive' && '○ Inactif'}
                          {agent.status === 'error' && '✕ Erreur'}
                          {agent.status === 'pending' && '◐ En attente'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
