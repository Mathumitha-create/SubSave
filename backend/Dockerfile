FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src src
RUN mvn -q package -DskipTests
FROM eclipse-temurin:21-jre
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr && rm -rf /var/lib/apt/lists/* && useradd --system --create-home subsave
WORKDIR /app
COPY --from=build /app/target/subsave-1.0.0.jar app.jar
USER subsave
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
