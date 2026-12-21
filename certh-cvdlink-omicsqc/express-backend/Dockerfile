FROM node:22-alpine
# Set working directory inside container
WORKDIR /app
# Copy package.json and package-lock.json
COPY package*.json ./
# Install dependencies
RUN npm install
# Copy the rest of your app
COPY . .
# Starts server
CMD ["node","app.js"]