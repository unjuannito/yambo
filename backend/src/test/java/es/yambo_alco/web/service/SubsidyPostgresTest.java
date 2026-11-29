package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.SubsidyActivity;
import es.yambo_alco.web.model.SubsidyLogo;
import es.yambo_alco.web.model.SubsidyPlacement;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import es.yambo_alco.web.repository.ActivityRepository;
import es.yambo_alco.web.repository.ProjectRepository;
import es.yambo_alco.web.repository.SubsidyLogoRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Runs the subsidy services against a real PostgreSQL migrated by Liquibase, so the entity
 * mapping is exercised against the real schema. Needs a dedicated, empty database:
 * {@code SUBSIDY_TEST_DB=jdbc:postgresql://localhost:5433/subsidy_test SUBSIDY_TEST_DB_USER=... SUBSIDY_TEST_DB_PASSWORD=...}
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({SubsidyService.class, SubsidyLogoService.class, SlugService.class})
@EnabledIfEnvironmentVariable(named = "SUBSIDY_TEST_DB", matches = "jdbc:postgresql:.*")
class SubsidyPostgresTest {

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("SUBSIDY_TEST_DB"));
        registry.add("spring.datasource.username", () -> System.getenv("SUBSIDY_TEST_DB_USER"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("SUBSIDY_TEST_DB_PASSWORD", ""));
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.properties.hibernate.dialect", () -> "org.hibernate.dialect.PostgreSQLDialect");
        // Not "validate": unrelated entities (access_grant) don't match their char(8) columns exactly.
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "none");
    }

    @Autowired
    private SubsidyService subsidyService;

    @Autowired
    private SubsidyLogoService subsidyLogoService;

    @Autowired
    private SubsidyLogoRepository subsidyLogoRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private ActivityRepository activityRepository;

    @Autowired
    private EntityManager entityManager;

    @MockitoBean
    private FileStorageService fileStorageService;

    @Test
    void storesPlacementsProjectsAndTheActivitySplit() {
        Project barrio = projectRepository.save(Project.builder().name("Barrio test").build());
        Project jambo = projectRepository.save(Project.builder().name("Jambo test").build());
        Activity juegos = activityRepository.save(Activity.builder().name("Juegos").project(barrio).isPublic(true).build());
        Activity oculta = activityRepository.save(Activity.builder().name("Interna").project(jambo).build());
        SubsidyLogo ayuntamiento = subsidyLogoService.create(" Ayuntamiento ", "/uploads/ayuntamiento_1.png");
        SubsidyLogo imagina = subsidyLogoService.create("Imagina", "/uploads/imagina_1.png");

        Subsidy old = subsidyService.create("Ayuda 2025", 2025, "Entidad", new BigDecimal("6500.00"),
                "Actividades", SubsidyStatus.PUBLISHED, Set.of(barrio.getId()), null, null);
        Subsidy current = subsidyService.create("Ayuda 2026", 2026, "Entidad", new BigDecimal("1000.00"),
                "Actividades", SubsidyStatus.PUBLISHED, Set.of(barrio.getId(), jambo.getId()),
                Map.of("archive", new SubsidyPlacement(false, List.of(imagina.getId(), ayuntamiento.getId())),
                        "home", new SubsidyPlacement(true, List.of(ayuntamiento.getId())),
                        "project:" + barrio.getId(), new SubsidyPlacement(false, List.of())),
                Map.of(juegos.getId(), new BigDecimal("600.00"), oculta.getId(), new BigDecimal("400.00")));
        Subsidy draft = subsidyService.create("Borrador", 2026, "Entidad", BigDecimal.TEN,
                "Actividades", SubsidyStatus.DRAFT, Set.of(), null, null);
        entityManager.flush();
        entityManager.clear();

        Subsidy reloaded = subsidyService.getPublishedByIdOrSlug(current.getId().toString());
        assertThat(reloaded.getSlug()).isEqualTo("ayuda-2026");
        assertThat(subsidyService.getPublishedByIdOrSlug("ayuda-2026").getId()).isEqualTo(current.getId());
        assertThat(old.getSlug()).isEqualTo("ayuda-2025");
        assertThat(reloaded.getPlacements().get("archive"))
                .isEqualTo(new SubsidyPlacement(true, List.of(imagina.getId(), ayuntamiento.getId())));
        assertThat(reloaded.getProjects()).extracting(Project::getId)
                .containsExactlyInAnyOrder(barrio.getId(), jambo.getId());
        assertThat(reloaded.getActivities()).extracting(part -> part.getActivity().getId(), SubsidyActivity::getAmount)
                .containsExactlyInAnyOrder(
                        org.assertj.core.groups.Tuple.tuple(juegos.getId(), new BigDecimal("600.00")),
                        org.assertj.core.groups.Tuple.tuple(oculta.getId(), new BigDecimal("400.00")));
        assertThat(subsidyService.getReferencedLogos(List.of(reloaded)))
                .containsOnlyKeys(ayuntamiento.getId(), imagina.getId());

        assertThat(subsidyService.getPublished(null)).extracting(Subsidy::getId)
                .containsExactly(current.getId(), old.getId());
        assertThat(subsidyService.getPublished(2025)).extracting(Subsidy::getId).containsExactly(old.getId());
        assertThatThrownBy(() -> subsidyService.getPublishedByIdOrSlug(draft.getId().toString()))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThat(subsidyService.getPublishedFundingByActivity(List.of(juegos.getId())).get(juegos.getId()))
                .extracting(Subsidy::getId).containsExactly(current.getId());

        // Dropping a project drops its placement and the split of its activities
        subsidyService.update(current.getId(), "Ayuda 2026", 2026, "Entidad", new BigDecimal("1000.00"),
                "Actividades", SubsidyStatus.WITHDRAWN, Set.of(barrio.getId()), null, null);
        entityManager.flush();
        entityManager.clear();
        Subsidy withdrawn = subsidyService.getById(current.getId());
        assertThat(withdrawn.getPlacements()).doesNotContainKey("project:" + jambo.getId());
        assertThat(withdrawn.getActivities()).extracting(part -> part.getActivity().getId())
                .containsExactly(juegos.getId());
        assertThatThrownBy(() -> subsidyService.getPublishedByIdOrSlug(current.getId().toString()))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThat(subsidyService.getAll()).hasSize(3);

        assertThatThrownBy(() -> subsidyService.update(current.getId(), "Ayuda 2026", 2026, "Entidad",
                new BigDecimal("1000.00"), "Actividades", SubsidyStatus.DRAFT, Set.of(barrio.getId()), null,
                Map.of(oculta.getId(), BigDecimal.ONE)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void movesLegacyLogoImagesToTheUploads() {
        SubsidyLogo legacy = subsidyLogoRepository.save(SubsidyLogo.builder()
                .alt("Yambo").legacyImage(new byte[]{1, 2, 3}).build());
        when(fileStorageService.store(any(byte[].class), eq("Yambo.png"))).thenReturn("yambo_abc12345.png");

        subsidyLogoService.migrateLegacyImages();
        entityManager.clear();

        SubsidyLogo moved = subsidyLogoRepository.findById(legacy.getId()).orElseThrow();
        assertThat(moved.getImageUrl()).isEqualTo("/uploads/yambo_abc12345.png");
        assertThat(moved.getLegacyImage()).isNull();
        assertThat(subsidyLogoRepository.findByImageUrlIsNull()).isEmpty();
    }
}
