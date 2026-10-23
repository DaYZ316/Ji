FROM eclipse-temurin:25-jdk-jammy AS build
WORKDIR /build

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 \
    bash ./mvnw --batch-mode --no-transfer-progress dependency:go-offline

COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 \
    bash ./mvnw --batch-mode --no-transfer-progress -DskipTests package \
    && cp target/ji-backend-*.jar /tmp/app.jar

FROM eclipse-temurin:25-jre-jammy
RUN groupadd --system ji \
    && useradd --system --gid ji --home-dir /app --shell /usr/sbin/nologin ji
WORKDIR /app
COPY --from=build --chown=ji:ji /tmp/app.jar ./app.jar

ENV SPRING_PROFILES_ACTIVE=prod \
    SERVER_ADDRESS=0.0.0.0 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60.0"
USER ji
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
