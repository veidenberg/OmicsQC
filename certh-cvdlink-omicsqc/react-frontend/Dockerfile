# Use Node.js 22 LTS base image
FROM node:22-alpine

# Set working directory inside container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package.json package-lock.json ./

# Install dependencies
RUN npm install --force

# Copy the rest of your app (including .env)
COPY . .

# Expose Vite dev server port (default: 5173)
EXPOSE 5174

# Start Vite development server
CMD ["npm", "run", "dev", "--", "--host"]
