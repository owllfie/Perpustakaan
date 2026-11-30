FROM oven/bun:1.4.3

WORKDIR /app
COPY backend/package.json backend/package.json
COPY backend backend
RUN cd backend && NODE_ENV=development bun install
ENV DATABASE_URL=mysql://user:password@localhost:3306/perpustakaan
RUN cd backend && bun run prisma:generate && bun run build

EXPOSE 3100
CMD ["sh", "-c", "cd backend && bun run db:deploy && bun run start:prod"]
