package com.hospital;

import com.hospital.repository.DepartmentRepository;
import com.hospital.repository.DrugInteractionRepository;
import com.hospital.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:medicare_pg_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.properties.hibernate.use_nationalized_character_data=false"
})
class RenderProfileStartupTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private DrugInteractionRepository drugInteractionRepository;

    @Test
    @DisplayName("Full Spring context and DataSeeder start cleanly in PostgreSQL-compatible mode")
    void contextLoadsAndSeedsInPostgresMode() {
        assertThat(userRepository.count()).isGreaterThanOrEqualTo(10);
        assertThat(departmentRepository.count()).isGreaterThanOrEqualTo(6);
        assertThat(drugInteractionRepository.count()).isGreaterThan(0);
    }
}
