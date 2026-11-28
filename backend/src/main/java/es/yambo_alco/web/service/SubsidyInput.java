package es.yambo_alco.web.service;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Set;
import java.util.Map;
import jakarta.validation.Valid;

public record SubsidyInput(
        @NotBlank @Size(max = 200) String title,
        @NotNull @Min(1900) @Max(9999) Integer year,
        @NotBlank @Size(max = 200) String funder,
        @NotNull @DecimalMin("0.01") @Digits(integer = 12, fraction = 2) BigDecimal amount,
        @NotBlank @Size(max = 10000) String description,
        @NotNull SubsidyStatus status,
        @NotNull @Size(max = 100) Set<@NotBlank @Size(max = 8) String> projectIds,
        @Size(max = 102) Map<String, @NotNull @Valid SubsidyPlacement> placements) {
    public SubsidyInput(String title, Integer year, String funder, BigDecimal amount,
            String description, SubsidyStatus status, Set<String> projectIds) {
        this(title, year, funder, amount, description, status, projectIds, null);
    }
}
