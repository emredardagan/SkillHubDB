module.exports = {
  apps: [
    {
      name: 'skillhubdb',
      script: 'src/app.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
        PORT: 4005,
        HOST: '0.0.0.0'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 4005,
        HOST: '0.0.0.0',
        API_URL: 'https://your-production-domain.com'
      }
    }
  ]
}; 