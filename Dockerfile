# Addis Balebet on a host with a disk.
#
# The app keeps its data in one SQLite file and its uploads in /data/uploads.
# Mount a disk at /data and set DATA_DIR=/data, so the data and the uploads
# survive restarts and new deploys.
#   docker build -t addis-balebet .
#   docker run -p 3000:3000 -v addis-data:/data --env-file .env addis-balebet

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-slim AS run
ENV NODE_ENV=production
ENV DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.js ./
RUN mkdir -p /data
EXPOSE 3000
CMD ["npm", "start"]
