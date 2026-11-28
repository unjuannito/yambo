package es.yambo_alco.web.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record SubsidyView(UUID id, String title, int year, String funder, BigDecimal amount,
        String description, SubsidyStatus status, List<String> projectIds) {
}
