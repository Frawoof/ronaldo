# Build 3 bước: React → ASP.NET → image chạy thật (nhỏ, không chứa SDK)

# ---------- 1. Build React ----------
FROM node:22-alpine AS client-build
WORKDIR /src/client

COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY client/ ./
RUN npm run build
# Kết quả nằm ở /src/server/Ronaldo.Api/wwwroot (xem vite.config.ts)


# ---------- 2. Build ASP.NET ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS server-build
WORKDIR /src/server/Ronaldo.Api

COPY server/Ronaldo.Api/Ronaldo.Api.csproj ./
RUN dotnet restore

COPY server/Ronaldo.Api/ ./
COPY --from=client-build /src/server/Ronaldo.Api/wwwroot ./wwwroot
RUN dotnet publish -c Release -o /app --no-restore


# ---------- 3. Image chạy ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app

COPY --from=server-build /app ./

# Render mặc định gửi request vào cổng 10000
ENV ASPNETCORE_HTTP_PORTS=10000
EXPOSE 10000

USER $APP_UID
ENTRYPOINT ["dotnet", "Ronaldo.Api.dll"]
