# Stage 1: build the React files. Nothing from this stage is kept, except what stage 2 copies.
FROM node:24-slim AS client
WORKDIR /app/client

# The package files are copied alone first, so npm ci runs again only when they change.
COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: the image that really runs. It has the server and the built React files.
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci

COPY server/src ./src
# app.js looks for the React files in ../../client/dist, so the folders are the same as in the project.
COPY --from=client /app/client/dist /app/client/dist

# A user without admin rights, which the Node image already has.
USER node

EXPOSE 3000
CMD ["node", "src/index.js"]
