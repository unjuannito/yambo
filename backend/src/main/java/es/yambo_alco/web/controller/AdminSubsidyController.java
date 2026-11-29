package es.yambo_alco.web.controller;

import es.yambo_alco.web.controller.PublicSubsidyController.LogoResponse;
import es.yambo_alco.web.controller.PublicSubsidyController.SubsidyResponse;
import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.SubsidyLogo;
import es.yambo_alco.web.model.SubsidyPlacement;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import es.yambo_alco.web.repository.SubsidyLogoRepository.LogoSummary;
import es.yambo_alco.web.service.SubsidyLogoService;
import es.yambo_alco.web.service.SubsidyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminSubsidyController {

    private final SubsidyService subsidyService;
    private final SubsidyLogoService subsidyLogoService;

    @GetMapping("/subsidies")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public ResponseEntity<List<SubsidyResponse>> listAll() {
        List<Subsidy> subsidies = subsidyService.getAll();
        Map<UUID, LogoSummary> logos = subsidyService.getReferencedLogos(subsidies);
        List<SubsidyResponse> response = subsidies.stream()
                .map(s -> new SubsidyResponse(s, logos, false))
                .toList();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/subsidies/{id}")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public ResponseEntity<SubsidyResponse> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(toResponse(subsidyService.getById(id)));
    }

    @PostMapping("/subsidies")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'create')")
    public ResponseEntity<SubsidyResponse> create(@Valid @RequestBody SubsidyRequest request) {
        Subsidy subsidy = subsidyService.create(
                request.getTitle(), request.getYear(), request.getFunder(), request.getAmount(),
                request.getDescription(), request.getStatus(), request.getProjectIds(),
                request.getPlacements(), activityAmounts(request.getActivities()));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(subsidy));
    }

    @PutMapping("/subsidies/{id}")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'update')")
    public ResponseEntity<SubsidyResponse> update(@PathVariable UUID id,
                                                  @Valid @RequestBody SubsidyRequest request) {
        Subsidy subsidy = subsidyService.update(id,
                request.getTitle(), request.getYear(), request.getFunder(), request.getAmount(),
                request.getDescription(), request.getStatus(), request.getProjectIds(),
                request.getPlacements(), activityAmounts(request.getActivities()));
        return ResponseEntity.ok(toResponse(subsidy));
    }

    @GetMapping("/subsidy-logos")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public ResponseEntity<List<LogoResponse>> listLogos() {
        List<LogoResponse> response = subsidyLogoService.getAll().stream()
                .map(LogoResponse::new)
                .toList();
        return ResponseEntity.ok(response);
    }

    @PostMapping("/subsidy-logos")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'update')")
    public ResponseEntity<LogoResponse> createLogo(@Valid @RequestBody LogoRequest request) {
        SubsidyLogo logo = subsidyLogoService.create(request.getAlt(), request.getImageUrl());
        LogoResponse response = new LogoResponse(logo.getId(), logo.getAlt(), logo.getImageUrl());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    private SubsidyResponse toResponse(Subsidy subsidy) {
        return new SubsidyResponse(subsidy, subsidyService.getReferencedLogos(List.of(subsidy)), false);
    }

    /** {@code null} (field omitted) keeps the current split on update. */
    private static Map<String, BigDecimal> activityAmounts(List<ActivityAmountRequest> activities) {
        if (activities == null) {
            return null;
        }
        Map<String, BigDecimal> amounts = new LinkedHashMap<>();
        for (ActivityAmountRequest activity : activities) {
            if (amounts.put(activity.getActivityId(), activity.getAmount()) != null) {
                throw new BadRequestException("Una actividad no puede repetirse en la misma subvención");
            }
        }
        return amounts;
    }

    // ── DTOs ────────────────────────────────────────────────────────────

    @Data
    public static class SubsidyRequest {
        @NotBlank
        @Size(max = 200)
        private String title;

        @NotNull
        @Min(1900)
        @Max(9999)
        private Integer year;

        @NotBlank
        @Size(max = 200)
        private String funder;

        @NotNull
        @DecimalMin("0.01")
        @Digits(integer = 12, fraction = 2)
        private BigDecimal amount;

        @NotBlank
        @Size(max = 10000)
        private String description;

        @NotNull
        private SubsidyStatus status;

        @NotNull
        @Size(max = 100)
        private Set<@NotBlank @Size(max = 8) String> projectIds;

        /** Omitted on update: keeps the current placements. */
        @Size(max = 102)
        private Map<String, @NotNull @Valid SubsidyPlacement> placements;

        /** Omitted on update: keeps the current split between activities. */
        @Size(max = 300)
        private List<@NotNull @Valid ActivityAmountRequest> activities;
    }

    @Data
    public static class LogoRequest {
        @NotBlank
        @Size(max = 160)
        private String alt;

        /** Url returned by {@code POST /files} for the uploaded image. */
        @NotBlank
        @Size(max = 500)
        private String imageUrl;
    }

    @Data
    public static class ActivityAmountRequest {
        @NotBlank
        @Size(max = 8)
        private String activityId;

        @NotNull
        @DecimalMin("0.01")
        @Digits(integer = 12, fraction = 2)
        private BigDecimal amount;
    }
}
