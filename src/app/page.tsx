export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <main className="container mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Hasfy
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300">
            Fluent Bit Agent Management Platform
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-3 text-gray-800 dark:text-white">
              Agent Management
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Generate and manage Fluent Bit agents for Windows, Mac, and Linux
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-3 text-gray-800 dark:text-white">
              API Keys
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Secure API key generation and OpenSearch integration
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-3 text-gray-800 dark:text-white">
              Monitoring
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Real-time agent health monitoring and log tracking
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
