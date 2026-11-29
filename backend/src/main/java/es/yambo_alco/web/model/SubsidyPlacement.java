package es.yambo_alco.web.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

/**
 * Where a subsidy is shown ("archive", "home" or "project:PROJECT_ID") and which
 * library logos appear there, in order. Stored inside {@code subsidy.placements} (jsonb).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SubsidyPlacement {
    private boolean visible;

    @NotNull
    @Size(max = 12)
    private List<@NotNull UUID> logoIds;
}
