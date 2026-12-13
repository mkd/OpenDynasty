# SPDX-License-Identifier: AGPL-3.0-only
ARG NODE_IMAGE=node:24-bookworm-slim
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production OD_BIND=0.0.0.0 OD_PORT=8080 OD_DATA_DIR=/var/lib/opendynasty
RUN install -d -m 0700 -o node -g node /var/lib/opendynasty
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "const port=process.env.OD_PORT, host=new URL(process.env.OD_ORIGIN || 'http://127.0.0.1:'+port).host; require('node:http').get({hostname:'127.0.0.1',port,path:'/api/session',headers:{host}},r=>{r.resume();process.exitCode=r.statusCode===200?0:1}).on('error',()=>process.exit(1))"]
CMD ["node", "server/index.mjs"]

# A prebuilt release has its own allowlisted context, including dist/source.zip.
FROM runtime AS prebuilt
COPY --chown=node:node package.json ./
COPY --chown=node:node server/ ./server/
COPY --chown=node:node src/ ./src/
COPY --chown=node:node dist/ ./dist/

FROM ${NODE_IMAGE} AS build
WORKDIR /build
RUN apt-get update && apt-get install -y --no-install-recommends zip \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

# .dockerignore lists each release input. Archive those exact files before
# building, keeping dependencies and build outputs outside the source archive.
COPY . /release/OpenDynasty/
RUN cd /release && test -z "$(find OpenDynasty -type l -print -quit)" \
    && zip -q -X -r source.zip OpenDynasty
RUN cp -R /release/OpenDynasty/. /build/ && npm test && npm run build

FROM runtime AS game
COPY --from=build /build/package.json ./
COPY --from=build /build/server/ ./server/
COPY --from=build /build/src/ ./src/
COPY --from=build /build/dist/ ./dist/
COPY --from=build /release/source.zip ./dist/source.zip
