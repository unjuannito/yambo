package es.yambo_alco.web.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record SubsidyView(UUID id, String title, int year, String funder, BigDecimal amount,
        String description, SubsidyStatus status, List<String> projectIds,
        Map<String, SubsidyPlacement> placements, List<SubsidyLogoService.Logo> logos) {
    public SubsidyView(UUID id, String title, int year, String funder, BigDecimal amount,
            String description, SubsidyStatus status, List<String> projectIds) {
        this(id, title, year, funder, amount, description, status, projectIds, Map.of(), List.of());
    }
}
