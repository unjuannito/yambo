package es.yambo_alco.web.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Set;

import javax.sql.DataSource;

import es.yambo_alco.web.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.core.io.ClassPathResource;
import liquibase.integration.spring.SpringLiquibase;

@EnabledIfEnvironmentVariable(named = "SUBSIDY_TEST_DB", matches = "jdbc:postgresql:.*")
class SubsidyPostgresTest {
    @Test
    void preservesPublishedYearsAndStableIdsAndHidesDraftsAndWithdrawals() throws Exception {
        DataSource ds = new DriverManagerDataSource(System.getenv("SUBSIDY_TEST_DB"),
                System.getenv("SUBSIDY_TEST_DB_USER"), "");
        var jdbc = new JdbcTemplate(ds);
        var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
        // This test requires a dedicated, empty PostgreSQL database.
        jdbc.execute("CREATE TABLE project (id char(8) PRIMARY KEY)");
        jdbc.update("INSERT INTO project (id) VALUES ('BARRIO01'), ('JAMBO001')");
        var migration = new SpringLiquibase();
        migration.setResourceLoader(new org.springframework.core.io.DefaultResourceLoader());
        migration.setDataSource(ds);
        migration.setChangeLog("classpath:db/changelog/changes/104-subsidies.xml");
        migration.afterPropertiesSet();

        migration.setChangeLog("classpath:db/changelog/changes/105-subsidy-logos.xml");
        migration.afterPropertiesSet();

        var named = new NamedParameterJdbcTemplate(ds);
        var logoService = new SubsidyLogoService(named);
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_ARGB), "png", bytes);
        var png = new org.springframework.mock.web.MockMultipartFile("file", "logo.png", "image/png", bytes.toByteArray());
        var a = logoService.upload(png, " Ayuntamiento ");
        var b = logoService.upload(png, "Imagina");
        assertThat(logoService.list()).containsExactlyInAnyOrder(a, b);
        assertThat(a.alt()).isEqualTo("Ayuntamiento");
        assertThat(logoService.image(a.id())).isEqualTo(bytes.toByteArray());
        var invalid = new org.springframework.mock.web.MockMultipartFile("file", "logo.png", "image/png", new byte[]{1, 2});
        assertThatThrownBy(() -> logoService.upload(invalid, "Inválido"))
                .isInstanceOf(es.yambo_alco.web.exception.BadRequestException.class);

        var service = new SubsidyService(named);
        var old = tx.execute(status -> service.create(input(2025, SubsidyStatus.PUBLISHED)));
        var base = input(2026, SubsidyStatus.PUBLISHED);
        var placements = java.util.Map.of(
                "archive", new SubsidyPlacement(false, java.util.List.of(b.id(), a.id())),
                "home", new SubsidyPlacement(true, java.util.List.of(a.id())),
                "project:BARRIO01", new SubsidyPlacement(false, java.util.List.of()));
        var current = tx.execute(status -> service.create(new SubsidyInput(base.title(), base.year(), base.funder(),
                base.amount(), base.description(), base.status(), base.projectIds(), placements)));
        assertThat(service.getPublished(current.id()).placements()).containsEntry("archive",
                new SubsidyPlacement(true, java.util.List.of(b.id(), a.id())));
        assertThat(current.placements()).containsEntry("project:BARRIO01", placements.get("project:BARRIO01"));
        assertThat(current.logos()).containsExactlyInAnyOrder(a, b);
        assertThat(service.getPublished(old.id()).placements()).isEmpty();
        var draft = tx.execute(status -> service.create(input(2026, SubsidyStatus.DRAFT)));
        assertThat(service.listPublished(null)).extracting(SubsidyView::id)
                .containsExactly(current.id(), old.id());
        assertThat(service.listPublished(2025)).extracting(SubsidyView::id).containsExactly(old.id());
        assertThat(service.getPublished(current.id()).projectIds()).containsExactlyInAnyOrder("BARRIO01", "JAMBO001");
        assertThat(service.getPublished(current.id()).amount()).isEqualByComparingTo("6500");
        assertThatThrownBy(() -> service.getPublished(draft.id())).isInstanceOf(ResourceNotFoundException.class);
        var withdrawn = tx.execute(status -> service.update(current.id(), input(2026, SubsidyStatus.WITHDRAWN)));
        assertThat(withdrawn.id()).isEqualTo(current.id());
        assertThatThrownBy(() -> service.getPublished(current.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThat(service.listAdmin()).hasSize(3);
        assertThat(new ClassPathResource("db/changelog/db.changelog-master.xml").getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
                .contains("104-subsidies.xml");
    }

    private static SubsidyInput input(int year, SubsidyStatus status) {
        return new SubsidyInput("Ayuda de ejemplo", year, "Entidad", new BigDecimal("6500.00"),
                "Actividades del club", status, Set.of("BARRIO01", "JAMBO001"));
    }
}
