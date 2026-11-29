FROM node:20-alpine

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

# Install dependencies first for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The build needs no database and no secrets; API routes are dynamic.
RUN npm run build

EXPOSE 3000

# "start" script runs: next start -H 0.0.0.0 -p 3000
CMD ["npm", "start"]
