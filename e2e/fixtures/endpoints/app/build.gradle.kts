plugins {
    kotlin("jvm")
}

dependencies {
    implementation("io.ktor:ktor-server-core")
    implementation("org.jetbrains.exposed:exposed-jdbc")
    implementation("jakarta.persistence:jakarta.persistence-api")
    implementation("jakarta.ws.rs:jakarta.ws.rs-api")
}
