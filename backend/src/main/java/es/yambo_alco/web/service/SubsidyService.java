package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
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
import es.yambo_alco.web.util.PublicPaths;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SubsidyService {

    public static final String ARCHIVE_PLACEMENT = "archive";
    public static final String HOME_PLACEMENT = "home";
    public static final String PROJECT_PLACEMENT_PREFIX = "project:";

    private final SubsidyRepository subsidyRepository;
    private final SubsidyLogoRepository subsidyLogoRepository;
    private final ProjectRepository projectRepository;
    private final ActivityRepository activityRepository;
    private final SlugService slugService;
    private final IndexNowService indexNowService;

    // ── Public: only published subsidies ───────────────────────────────

    public List<Subsidy> getPublished(Integer year) {
        if (year == null) {
            return subsidyRepository.findByStatusOrderByAwardYearDescCreatedAtDescIdAsc(SubsidyStatus.PUBLISHED);
        }
        return subsidyRepository.findByStatusAndAwardYearOrderByCreatedAtDescIdAsc(SubsidyStatus.PUBLISHED, year);
    }

    /** {@code idOrSlug}: the slug of the public URL, or the id that older links carry. */
    public Subsidy getPublishedByIdOrSlug(String idOrSlug) {
        return subsidyRepository.findBySlugAndStatus(idOrSlug, SubsidyStatus.PUBLISHED)
                .or(() -> parseId(idOrSlug).flatMap(id -> subsidyRepository.findByIdAndStatus(id, SubsidyStatus.PUBLISHED)))
                .orElseThrow(() -> new ResourceNotFoundException("Subvención no encontrada"));
    }

    private static Optional<UUID> parseId(String value) {
        try {
            return Optional.of(UUID.fromString(value));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    /** Published subsidies that fund each of the given activities, keyed by activity id. */
    public Map<String, List<Subsidy>> getPublishedFundingByActivity(Collection<String> activityIds) {
        if (activityIds.isEmpty()) {
            return Map.of();
        }
        Set<String> wanted = new HashSet<>(activityIds);
        Map<String, List<Subsidy>> funding = new HashMap<>();
        for (Subsidy subsidy : subsidyRepository.findByStatusFundingActivities(SubsidyStatus.PUBLISHED, wanted)) {
            for (SubsidyActivity part : subsidy.getActivities()) {
                String activityId = part.getActivity().getId();
                if (wanted.contains(activityId)) {
                    funding.computeIfAbsent(activityId, k -> new ArrayList<>()).add(subsidy);
                }
            }
        }
        return funding;
    }

    // ── Admin: all subsidies ───────────────────────────────────────────

    public List<Subsidy> getAll() {
        return subsidyRepository.findAllByOrderByAwardYearDescCreatedAtDescIdAsc();
    }

    public Subsidy getById(UUID id) {
        return subsidyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Subvención no encontrada"));
    }

    /** The library logos referenced by the placements of the given subsidies, by id. */
    public Map<UUID, SubsidyLogoRepository.LogoSummary> getReferencedLogos(Collection<Subsidy> subsidies) {
        Set<UUID> ids = subsidies.stream()
                .flatMap(s -> s.getPlacements().values().stream())
                .flatMap(p -> p.getLogoIds().stream())
                .collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        return subsidyLogoRepository.findByIdIn(ids).stream()
                .collect(Collectors.toMap(SubsidyLogoRepository.LogoSummary::getId, logo -> logo));
    }

    /**
     * @param activityAmounts amount assigned to each activity id; {@code null} means none
     */
    @Transactional
    public Subsidy create(String title, int year, String funder, BigDecimal amount, String description,
                          SubsidyStatus status, Set<String> projectIds, Map<String, SubsidyPlacement> placements,
                          Map<String, BigDecimal> activityAmounts) {
        Subsidy subsidy = new Subsidy();
        apply(subsidy, title, year, funder, amount, description, status, projectIds,
                placements != null ? placements : Map.of(), true,
                activityAmounts != null ? activityAmounts : Map.of());
        subsidy.setSlug(slugService.forSubsidy(subsidy.getTitle(), year));
        Subsidy saved = subsidyRepository.save(subsidy);
        indexNowService.notifyChanged(PublicPaths.SUBSIDIES, null, PublicPaths.subsidy(subsidy));
        return saved;
    }

    /**
     * @param placements      {@code null} keeps the current placements (minus removed projects)
     * @param activityAmounts {@code null} keeps the current split (minus activities of removed projects)
     */
    @Transactional
    public Subsidy update(UUID id, String title, int year, String funder, BigDecimal amount, String description,
                          SubsidyStatus status, Set<String> projectIds, Map<String, SubsidyPlacement> placements,
                          Map<String, BigDecimal> activityAmounts) {
        Subsidy subsidy = getById(id);
        String oldPath = PublicPaths.subsidy(subsidy);
        Map<String, BigDecimal> split = activityAmounts != null ? activityAmounts : currentSplit(subsidy, projectIds);
        apply(subsidy, title, year, funder, amount, description, status, projectIds,
                placements != null ? placements : subsidy.getPlacements(), placements != null, split);
        Subsidy saved = subsidyRepository.save(subsidy);
        indexNowService.notifyChanged(PublicPaths.SUBSIDIES, oldPath, PublicPaths.subsidy(subsidy));
        return saved;
    }

    private void apply(Subsidy subsidy, String title, int year, String funder, BigDecimal amount, String description,
                       SubsidyStatus status, Set<String> projectIds, Map<String, SubsidyPlacement> placements,
                       boolean strictPlacements, Map<String, BigDecimal> activityAmounts) {
        subsidy.setTitle(title.strip());
        subsidy.setAwardYear(year);
        subsidy.setFunder(funder.strip());
        subsidy.setAmount(amount);
        subsidy.setDescription(description.strip());
        subsidy.setStatus(status);
        subsidy.setProjects(resolveProjects(projectIds));
        subsidy.setPlacements(validatePlacements(placements, projectIds, strictPlacements));
        subsidy.setActivities(resolveActivities(activityAmounts, projectIds, amount));
    }

    private Set<Project> resolveProjects(Set<String> projectIds) {
        List<Project> projects = projectRepository.findAllById(projectIds);
        if (projects.size() != projectIds.size()) {
            throw new BadRequestException("Uno o más proyectos no existen");
        }
        return new HashSet<>(projects);
    }

    private Map<String, SubsidyPlacement> validatePlacements(Map<String, SubsidyPlacement> placements,
                                                             Set<String> projectIds, boolean strict) {
        Map<String, SubsidyPlacement> stored = new LinkedHashMap<>();
        Set<UUID> logoIds = new HashSet<>();
        placements.forEach((key, placement) -> {
            boolean valid = ARCHIVE_PLACEMENT.equals(key) || HOME_PLACEMENT.equals(key)
                    || (key.startsWith(PROJECT_PLACEMENT_PREFIX)
                        && projectIds.contains(key.substring(PROJECT_PLACEMENT_PREFIX.length())));
            if (!valid) {
                if (!strict) {
                    return; // A removed project must not keep its placement.
                }
                throw new BadRequestException("Ubicación de subvención no válida");
            }
            List<UUID> ids = placement.getLogoIds() != null ? placement.getLogoIds() : List.of();
            if (new HashSet<>(ids).size() != ids.size()) {
                throw new BadRequestException("Un logo no puede repetirse en la misma ubicación");
            }
            logoIds.addAll(ids);
            // The archive always lists every subsidy; only its logo order is stored.
            boolean visible = ARCHIVE_PLACEMENT.equals(key) || placement.isVisible();
            stored.put(key, new SubsidyPlacement(visible, List.copyOf(ids)));
        });
        if (!logoIds.isEmpty() && subsidyLogoRepository.countByIdIn(logoIds) != logoIds.size()) {
            throw new BadRequestException("Uno o más logos no existen");
        }
        return stored;
    }

    private List<SubsidyActivity> resolveActivities(Map<String, BigDecimal> activityAmounts,
                                                    Set<String> projectIds, BigDecimal total) {
        if (activityAmounts.isEmpty()) {
            return new ArrayList<>();
        }
        List<Activity> activities = activityRepository.findAllById(activityAmounts.keySet());
        boolean outsideProjects = activities.stream()
                .anyMatch(a -> a.getProject() == null || !projectIds.contains(a.getProject().getId()));
        if (activities.size() != activityAmounts.size() || outsideProjects) {
            throw new BadRequestException(
                    "Una o más actividades no existen o no pertenecen a los proyectos de la subvención");
        }
        BigDecimal assigned = activityAmounts.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        if (assigned.compareTo(total) > 0) {
            throw new BadRequestException("El reparto entre actividades supera el importe de la subvención");
        }
        return activities.stream()
                .map(a -> SubsidyActivity.builder().activity(a).amount(activityAmounts.get(a.getId())).build())
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private static Map<String, BigDecimal> currentSplit(Subsidy subsidy, Set<String> projectIds) {
        Map<String, BigDecimal> split = new LinkedHashMap<>();
        for (SubsidyActivity part : subsidy.getActivities()) {
            Activity activity = part.getActivity();
            if (activity.getProject() != null && projectIds.contains(activity.getProject().getId())) {
                split.put(activity.getId(), part.getAmount());
            }
        }
        return split;
    }
}
