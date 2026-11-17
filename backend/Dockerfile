FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml ./
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system nivas && useradd --system --gid nivas nivas && mkdir -p /app/data && chown -R nivas:nivas /app
COPY --from=build --chown=nivas:nivas /build/target/nivas-maintenance-1.0.0.jar /app/app.jar
USER nivas
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
