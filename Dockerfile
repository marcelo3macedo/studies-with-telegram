# Use official Node image
FROM node:20-alpine

# Create app directory
WORKDIR /app

# Copy only package files first (better caching)
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the app
COPY . .

# Expose port (adjust if needed)
EXPOSE 3000

# Default command
CMD ["npm", "start"]