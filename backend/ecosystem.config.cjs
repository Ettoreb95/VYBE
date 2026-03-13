module.exports = {
  apps: [
    {
      name: 'vybe-backend',
      script: './index.js',
      instances: 'max',
      exec_mode: 'cluster',
      max_memory_restart: '450M',
      watch: false,
      env_production: {
        NODE_ENV: 'production',
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
