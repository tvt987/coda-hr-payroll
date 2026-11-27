# syntax=docker/dockerfile:1.7

# Stage 1: Restore, test & publish .NET 10 Clean Architecture API
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY CodaHr.sln ./
COPY src/CodaHr.Domain/CodaHr.Domain.csproj src/CodaHr.Domain/
COPY src/CodaHr.Api/CodaHr.Api.csproj src/CodaHr.Api/
COPY tests/CodaHr.Api.Tests/CodaHr.Api.Tests.csproj tests/CodaHr.Api.Tests/

RUN dotnet restore CodaHr.sln

COPY . .

RUN dotnet test CodaHr.sln --configuration Release --no-restore --verbosity minimal
RUN dotnet publish src/CodaHr.Api/CodaHr.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

# Stage 2: Hardened non-root ASP.NET Core 10 runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "CodaHr.Api.dll"]
