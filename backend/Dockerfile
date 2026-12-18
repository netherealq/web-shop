FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Prychal.Api/Prychal.Api.csproj Prychal.Api/
RUN dotnet restore Prychal.Api/Prychal.Api.csproj
COPY Prychal.Api/ Prychal.Api/
RUN dotnet publish Prychal.Api/Prychal.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "Prychal.Api.dll"]
