package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.SubsidyActivity;
import es.yambo_alco.web.model.SubsidyPlacement;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import es.yambo_alco.web.repository.ActivityRepository;
import es.yambo_alco.web.repository.ProjectRepository;
import es.yambo_alco.web.repository.SubsidyLogoRepository;
import es.yambo_alco.web.repository.SubsidyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SubsidyServiceTest {

    @Mock
    private SubsidyRepository subsidyRepository;

    @Mock
    private SubsidyLogoRepository subsidyLogoRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ActivityRepository activityRepository;

    @Mock
    private SlugService slugService;

    @Mock
    private IndexNowService indexNowService;

    @InjectMocks
    private SubsidyService subsidyService;

    private final Project barrio = Project.builder().id("BARRIO01").name("Barrio").build();
    private final Project jambo = Project.builder().id("JAMBO001").name("Jambo").build();
    private final Activity juegos = Activity.builder().id("JUEGOS01").name("Juegos").project(barrio).build();
    private final Activity laser = Activity.builder().id("LASER001").name("Laser").project(jambo).build();

    @BeforeEach
    void setUp() {
        when(subsidyRepository.save(any(Subsidy.class))).thenAnswer(inv -> inv.getArgument(0));
        when(projectRepository.findAllById(Set.of("BARRIO01"))).thenReturn(List.of(barrio));
        when(projectRepository.findAllById(Set.of("BARRIO01", "JAMBO001"))).thenReturn(List.of(barrio, jambo));
        when(subsidyLogoRepository.countByIdIn(anyCollection()))
                .thenAnswer(inv -> (long) inv.<java.util.Collection<?>>getArgument(0).size());
        when(slugService.forSubsidy("Ayuda", 2026)).thenReturn("ayuda-2026");
    }

    @Test
    void createGivesTheSubsidyASlug() {
        assertThat(create(Set.of("BARRIO01"), null, null).getSlug()).isEqualTo("ayuda-2026");
    }

    @Test
    void findsPublishedSubsidiesBySlugOrByTheirOldId() {
        Subsidy subsidy = Subsidy.builder().id(UUID.randomUUID()).slug("ayuda-2026").build();
        when(subsidyRepository.findBySlugAndStatus("ayuda-2026", SubsidyStatus.PUBLISHED)).thenReturn(Optional.of(subsidy));
        when(subsidyRepository.findBySlugAndStatus(subsidy.getId().toString(), SubsidyStatus.PUBLISHED)).thenReturn(Optional.empty());
        when(subsidyRepository.findByIdAndStatus(subsidy.getId(), SubsidyStatus.PUBLISHED)).thenReturn(Optional.of(subsidy));

        assertThat(subsidyService.getPublishedByIdOrSlug("ayuda-2026")).isSameAs(subsidy);
        assertThat(subsidyService.getPublishedByIdOrSlug(subsidy.getId().toString())).isSameAs(subsidy);
        assertThatThrownBy(() -> subsidyService.getPublishedByIdOrSlug("no-existe"))
                .isInstanceOf(es.yambo_alco.web.exception.ResourceNotFoundException.class);
    }

    private Subsidy create(Set<String> projectIds, Map<String, SubsidyPlacement> placements,
                           Map<String, BigDecimal> activityAmounts) {
        return subsidyService.create(" Ayuda ", 2026, " Ayuntamiento ", new BigDecimal("1000.00"),
                " Actividades ", SubsidyStatus.PUBLISHED, projectIds, placements, activityAmounts);
    }

    @Test
    void createTrimsTextAndLinksProjects() {
        Subsidy subsidy = create(Set.of("BARRIO01"), null, null);

        assertThat(subsidy.getTitle()).isEqualTo("Ayuda");
        assertThat(subsidy.getFunder()).isEqualTo("Ayuntamiento");
        assertThat(subsidy.getProjects()).containsExactly(barrio);
        assertThat(subsidy.getPlacements()).isEmpty();
        assertThat(subsidy.getActivities()).isEmpty();
    }

    @Test
    void createRejectsUnknownProjects() {
        when(projectRepository.findAllById(Set.of("NOPE0001"))).thenReturn(List.of());

        assertThatThrownBy(() -> create(Set.of("NOPE0001"), null, null))
                .isInstanceOf(BadRequestException.class);
        verify(subsidyRepository, never()).save(any());
    }

    @Test
    void archiveIsAlwaysVisibleAndLogosKeepTheirOrder() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();

        Subsidy subsidy = create(Set.of("BARRIO01"), Map.of(
                "archive", new SubsidyPlacement(false, List.of(second, first)),
                "project:BARRIO01", new SubsidyPlacement(false, List.of())), null);

        assertThat(subsidy.getPlacements().get("archive")).isEqualTo(new SubsidyPlacement(true, List.of(second, first)));
        assertThat(subsidy.getPlacements().get("project:BARRIO01").isVisible()).isFalse();
        assertThat(subsidy.getPlacementsJson()).contains("\"archive\"");
    }

    @Test
    void rejectsPlacementsOfProjectsTheSubsidyDoesNotFund() {
        assertThatThrownBy(() -> create(Set.of("BARRIO01"),
                Map.of("project:JAMBO001", new SubsidyPlacement(true, List.of())), null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void rejectsRepeatedAndUnknownLogos() {
        UUID logo = UUID.randomUUID();
        assertThatThrownBy(() -> create(Set.of("BARRIO01"),
                Map.of("home", new SubsidyPlacement(true, List.of(logo, logo))), null))
                .isInstanceOf(BadRequestException.class);

        when(subsidyLogoRepository.countByIdIn(anyCollection())).thenReturn(0L);
        assertThatThrownBy(() -> create(Set.of("BARRIO01"),
                Map.of("home", new SubsidyPlacement(true, List.of(logo))), null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void splitsTheAmountBetweenActivitiesOfItsProjects() {
        when(activityRepository.findAllById(Set.of("JUEGOS01", "LASER001"))).thenReturn(List.of(juegos, laser));

        Subsidy subsidy = create(Set.of("BARRIO01", "JAMBO001"), null,
                Map.of("JUEGOS01", new BigDecimal("600.00"), "LASER001", new BigDecimal("400.00")));

        assertThat(subsidy.getActivities())
                .extracting(part -> part.getActivity().getId(), SubsidyActivity::getAmount)
                .containsExactlyInAnyOrder(
                        org.assertj.core.groups.Tuple.tuple("JUEGOS01", new BigDecimal("600.00")),
                        org.assertj.core.groups.Tuple.tuple("LASER001", new BigDecimal("400.00")));
    }

    @Test
    void rejectsActivitiesOutsideItsProjects() {
        when(activityRepository.findAllById(Set.of("LASER001"))).thenReturn(List.of(laser));

        assertThatThrownBy(() -> create(Set.of("BARRIO01"), null, Map.of("LASER001", BigDecimal.TEN)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void rejectsASplitAboveTheSubsidyAmount() {
        when(activityRepository.findAllById(Set.of("JUEGOS01"))).thenReturn(List.of(juegos));

        assertThatThrownBy(() -> create(Set.of("BARRIO01"), null, Map.of("JUEGOS01", new BigDecimal("1000.01"))))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void updateWithoutPlacementsOrSplitDropsOnlyWhatBelongsToRemovedProjects() {
        Subsidy existing = Subsidy.builder()
                .id(UUID.randomUUID())
                .activities(new ArrayList<>(List.of(
                        SubsidyActivity.builder().activity(juegos).amount(new BigDecimal("100.00")).build(),
                        SubsidyActivity.builder().activity(laser).amount(new BigDecimal("50.00")).build())))
                .build();
        existing.setPlacements(Map.of(
                "home", new SubsidyPlacement(true, List.of()),
                "project:JAMBO001", new SubsidyPlacement(true, List.of())));
        when(subsidyRepository.findById(existing.getId())).thenReturn(Optional.of(existing));
        when(activityRepository.findAllById(Set.of("JUEGOS01"))).thenReturn(List.of(juegos));

        Subsidy updated = subsidyService.update(existing.getId(), "Ayuda", 2026, "Ayuntamiento",
                new BigDecimal("1000.00"), "Actividades", SubsidyStatus.WITHDRAWN, Set.of("BARRIO01"), null, null);

        assertThat(updated.getStatus()).isEqualTo(SubsidyStatus.WITHDRAWN);
        assertThat(updated.getPlacements()).containsOnlyKeys("home");
        assertThat(updated.getActivities()).extracting(part -> part.getActivity().getId()).containsExactly("JUEGOS01");
    }

    @Test
    void fundingListsEverySubsidyOfAnActivity() {
        Subsidy nominativa = Subsidy.builder().id(UUID.randomUUID()).activities(List.of(
                SubsidyActivity.builder().activity(juegos).amount(BigDecimal.ONE).build())).build();
        Subsidy concurrencia = Subsidy.builder().id(UUID.randomUUID()).activities(List.of(
                SubsidyActivity.builder().activity(juegos).amount(BigDecimal.TEN).build(),
                SubsidyActivity.builder().activity(laser).amount(BigDecimal.TEN).build())).build();
        when(subsidyRepository.findByStatusFundingActivities(eq(SubsidyStatus.PUBLISHED), anyCollection()))
                .thenReturn(List.of(nominativa, concurrencia));

        Map<String, List<Subsidy>> funding = subsidyService.getPublishedFundingByActivity(List.of("JUEGOS01"));

        assertThat(funding).containsOnlyKeys("JUEGOS01");
        assertThat(funding.get("JUEGOS01")).containsExactly(nominativa, concurrencia);
    }
}
