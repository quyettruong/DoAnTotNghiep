# Multi-stage Dockerfile for MediCare Spring Boot Backend (Java 17)
FROM maven:3.9.6-eclipse-temurin-17-alpine AS build
WORKDIR /app

COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN apk add --no-cache tzdata \
    && addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/uploads && chown -R appuser:appgroup /app
USER appuser

COPY --from=build /app/target/hospital-flow-*.jar app.jar

EXPOSE 8080

# Tuned for 512MB cloud free-tier containers (Render) with Vietnam timezone
ENV TZ=Asia/Ho_Chi_Minh
ENV JAVA_OPTS="-XX:MaxRAMPercentage=65.0 -XX:+UseSerialGC -Xss512k -Duser.timezone=Asia/Ho_Chi_Minh -Djava.security.egd=file:/dev/./urandom"

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar"]
