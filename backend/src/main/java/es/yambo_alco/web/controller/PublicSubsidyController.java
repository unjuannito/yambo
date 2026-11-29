package es.yambo_alco.web.controller;

import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.SubsidyActivity;
import es.yambo_alco.web.model.SubsidyPlacement;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import es.yambo_alco.web.repository.SubsidyLogoRepository.LogoSummary;
import es.yambo_alco.web.service.SubsidyService;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/public")
@RequiredArgsConstructor
public class PublicSubsidyController {

    private final SubsidyService subsidyService;

    @GetMapping("/subsidies")
    public ResponseEntity<List<SubsidyResponse>> listPublished(@RequestParam(required = false) Integer year) {
        List<Subsidy> subsidies = subsidyService.getPublished(year);
        Map<UUID, LogoSummary> logos = subsidyService.getReferencedLogos(subsidies);
        List<SubsidyResponse> response = subsidies.stream()
                .map(s -> new SubsidyResponse(s, logos, true))
                .toList();
        return ResponseEntity.ok(response);
    }

    /** {@code idOrSlug}: the slug of the public URL, or the id that older links carry. */
    @GetMapping("/subsidies/{idOrSlug}")
    public ResponseEntity<SubsidyResponse> getPublished(@PathVariable String idOrSlug) {
        Subsidy subsidy = subsidyService.getPublishedByIdOrSlug(idOrSlug);
        Map<UUID, LogoSummary> logos = subsidyService.getReferencedLogos(List.of(subsidy));
        return ResponseEntity.ok(new SubsidyResponse(subsidy, logos, true));
    }

    // ── DTOs ────────────────────────────────────────────────────────────

    @Data
    public static class SubsidyResponse {
        private UUID id;
        private String slug;
        private String title;
        private int year;
        private String funder;
        private BigDecimal amount;
        private String description;
        private SubsidyStatus status;
        private List<String> projectIds;
        private Map<String, SubsidyPlacement> placements;
        private List<LogoResponse> logos;
        private List<ActivityAmountResponse> activities;

        /**
         * @param library    the library logos referenced by the subsidy, by id
         * @param publicOnly only lists activities that are themselves public
         */
        public SubsidyResponse(Subsidy subsidy, Map<UUID, LogoSummary> library, boolean publicOnly) {
            this.id = subsidy.getId();
            this.slug = subsidy.getSlug();
            this.title = subsidy.getTitle();
            this.year = subsidy.getAwardYear();
            this.funder = subsidy.getFunder();
            this.amount = subsidy.getAmount();
            this.description = subsidy.getDescription();
            this.status = subsidy.getStatus();
            this.projectIds = subsidy.getProjects().stream().map(Project::getId).sorted().toList();
            this.placements = subsidy.getPlacements();
            Set<UUID> referenced = new LinkedHashSet<>();
            subsidy.getPlacements().values().forEach(p -> referenced.addAll(p.getLogoIds()));
            this.logos = referenced.stream()
                    .filter(library::containsKey)
                    .map(logoId -> new LogoResponse(library.get(logoId)))
                    .toList();
            this.activities = subsidy.getActivities().stream()
                    .filter(part -> !publicOnly || part.getActivity().isPublic())
                    .map(ActivityAmountResponse::new)
                    .sorted(Comparator.comparing(ActivityAmountResponse::getActivityId))
                    .toList();
        }
    }

    @Data
    public static class ActivityAmountResponse {
        private String activityId;
        private BigDecimal amount;
        private String activityName;
        private String activitySlug;
        private boolean activityPublic;

        public ActivityAmountResponse(SubsidyActivity part) {
            Activity activity = part.getActivity();
            this.activityId = activity.getId();
            this.amount = part.getAmount();
            this.activityName = activity.getName();
            this.activitySlug = activity.getSlug();
            this.activityPublic = activity.isPublic();
        }
    }

    @Data
    @AllArgsConstructor
    public static class LogoResponse {
        private UUID id;
        private String alt;
        private String imageUrl;

        public LogoResponse(LogoSummary logo) {
            this.id = logo.getId();
            this.alt = logo.getAlt();
            this.imageUrl = logo.getImageUrl();
        }
    }
}
