FROM node:18-alpine

# Create working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy application code
COPY . .

# Expose application port
# EXPOSE 4005
USER node

# Start the application
CMD ["node", "src/app.js"] 