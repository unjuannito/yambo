package es.yambo_alco.web.model;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "subsidy", schema = "public")
public class Subsidy {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, columnDefinition = "UUID")
    private UUID id;

    @Column(nullable = false, length = 200)
    private String title;

    /** Public URL fragment, assigned on creation and kept across renames. */
    @Column(length = 120, unique = true)
    private String slug;

    @Column(name = "award_year", nullable = false)
    private int awardYear;

    @Column(nullable = false, length = 200)
    private String funder;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SubsidyStatus status;

    @Builder.Default
    @Column(name = "placements", nullable = false, columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private String placementsJson = "{}";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Builder.Default
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "subsidy_project",
        joinColumns = @JoinColumn(name = "subsidy_id"),
        inverseJoinColumns = @JoinColumn(name = "project_id")
    )
    private Set<Project> projects = new HashSet<>();

    @Builder.Default
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
        name = "subsidy_activity",
        joinColumns = @JoinColumn(name = "subsidy_id")
    )
    private List<SubsidyActivity> activities = new ArrayList<>();

    @Transient
    private Map<String, SubsidyPlacement> placements;

    private static final ObjectMapper objectMapper = new ObjectMapper();

    public Map<String, SubsidyPlacement> getPlacements() {
        if (placements == null && placementsJson != null) {
            try {
                placements = objectMapper.readValue(placementsJson,
                        new TypeReference<LinkedHashMap<String, SubsidyPlacement>>() {});
            } catch (Exception e) {
                placements = new LinkedHashMap<>();
            }
        }
        return placements;
    }

    public void setPlacements(Map<String, SubsidyPlacement> placements) {
        this.placements = placements;
        try {
            this.placementsJson = objectMapper.writeValueAsString(placements != null ? placements : Map.of());
        } catch (Exception e) {
            this.placementsJson = "{}";
        }
    }

    @PrePersist
    @PreUpdate
    private void updateJsonFields() {
        if (placements != null) {
            setPlacements(placements);
        }
    }
}
