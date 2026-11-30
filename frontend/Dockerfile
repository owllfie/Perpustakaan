FROM oven/bun:1.4.3 AS build

WORKDIR /app
COPY frontend/package.json frontend/package.json
COPY frontend frontend
RUN cd frontend && NODE_ENV=development bun install
RUN cd frontend && bun run build

FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
