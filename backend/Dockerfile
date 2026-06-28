# ---------------------------------------------------------------------------
# backend/Dockerfile
# Multi-stage build for the RpgSheet.Api .NET 8 service.
#   Stage 1 (build): restore + publish with the SDK image.
#   Stage 2 (runtime): slim ASP.NET runtime image running the published app.
# Exposes 8080 and writes its SQLite DB to /data (mounted volume).
# ---------------------------------------------------------------------------

# --- build ---
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY RpgSheet.Api.csproj ./
RUN dotnet restore RpgSheet.Api.csproj
COPY . ./
RUN dotnet publish RpgSheet.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

# --- runtime ---
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish ./
# DB lives here; declared as a volume so data survives container rebuilds.
RUN mkdir -p /data
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["dotnet", "RpgSheet.Api.dll"]
