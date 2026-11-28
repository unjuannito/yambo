package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SubsidyService {
    private static final String SELECT = """
            SELECT s.*, ARRAY(SELECT CAST(sp.project_id AS text) FROM subsidy_project sp
                WHERE sp.subsidy_id = s.id ORDER BY sp.project_id) AS project_ids,
                COALESCE((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'alt', l.alt))
                    FROM subsidy_logo l WHERE l.id IN (
                        SELECT CAST(ref.logo_id AS uuid) FROM jsonb_each(s.placements) p
                        CROSS JOIN LATERAL jsonb_array_elements_text(p.value->'logoIds') ref(logo_id)
                    )), '[]'::jsonb) AS logos
            FROM subsidy s
            """;
    private static final String SORT = " ORDER BY s.award_year DESC, s.created_at DESC, s.id";
    private static final String PUBLISHED = " WHERE s.status = 'PUBLISHED'";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final RowMapper<SubsidyView> MAPPER = (rs, rowNumber) -> new SubsidyView(
            rs.getObject("id", UUID.class), rs.getString("title"), rs.getInt("award_year"),
            rs.getString("funder"), rs.getBigDecimal("amount"), rs.getString("description"),
            SubsidyStatus.valueOf(rs.getString("status")),
            List.of((String[]) rs.getArray("project_ids").getArray()),
            decode(rs.getString("placements"), new TypeReference<>() {}),
            decode(rs.getString("logos"), new TypeReference<>() {}));

    private final NamedParameterJdbcTemplate jdbc;

    public List<SubsidyView> listAdmin() {
        return jdbc.query(SELECT + SORT, MAPPER);
    }

    public List<SubsidyView> listPublished(Integer year) {
        if (year == null) {
            return jdbc.query(SELECT + PUBLISHED + SORT, MAPPER);
        }
        return jdbc.query(SELECT + PUBLISHED + " AND s.award_year = :year" + SORT, Map.of("year", year), MAPPER);
    }

    public SubsidyView getPublished(UUID id) {
        return find(SELECT + PUBLISHED + " AND s.id = :id", id);
    }

    @Transactional
    public SubsidyView create(SubsidyInput input) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO subsidy (id, title, award_year, funder, amount, description, status, placements)
                VALUES (:id, :title, :year, :funder, :amount, :description, :status, CAST(:placements AS jsonb))
                """, params(id, input, input.placements() == null ? Map.of() : input.placements()));
        replaceProjects(id, input);
        return getAdmin(id);
    }

    @Transactional
    public SubsidyView update(UUID id, SubsidyInput input) {
        int changed = jdbc.update("""
                UPDATE subsidy SET title = :title, award_year = :year, funder = :funder,
                    amount = :amount, description = :description, status = :status, placements = CAST(:placements AS jsonb)
                WHERE id = :id
                """, params(id, input, input.placements() == null ? getAdmin(id).placements() : input.placements()));
        if (changed == 0) {
            throw notFound();
        }
        replaceProjects(id, input);
        return getAdmin(id);
    }

    public SubsidyView getAdmin(UUID id) {
        return find(SELECT + " WHERE s.id = :id", id);
    }

    private SubsidyView find(String sql, UUID id) {
        return jdbc.query(sql, Map.of("id", id), MAPPER).stream().findFirst().orElseThrow(SubsidyService::notFound);
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Subvención no encontrada");
    }

    private void replaceProjects(UUID id, SubsidyInput input) {
        jdbc.update("DELETE FROM subsidy_project WHERE subsidy_id = :id", Map.of("id", id));
        if (input.projectIds().isEmpty()) {
            return;
        }
        int added = jdbc.update("""
                INSERT INTO subsidy_project (subsidy_id, project_id)
                SELECT :id, project.id FROM project WHERE CAST(project.id AS text) IN (:projectIds)
                """, Map.of("id", id, "projectIds", input.projectIds()));
        if (added != input.projectIds().size()) {
            throw new BadRequestException("Uno o más proyectos no existen");
        }
    }

    private MapSqlParameterSource params(UUID id, SubsidyInput input, Map<String, SubsidyPlacement> placements) {
        var ids = new HashSet<UUID>();
        var stored = new java.util.LinkedHashMap<String, SubsidyPlacement>();
        placements.forEach((key, placement) -> {
            if (!("archive".equals(key) || "home".equals(key) || (key.startsWith("project:")
                    && input.projectIds().contains(key.substring(8))))) {
                if (input.placements() == null) return; // A removed project must not retain a placement.
                throw new BadRequestException("Ubicación de subvención no válida");
            }
            if (new HashSet<>(placement.logoIds()).size() != placement.logoIds().size()) {
                throw new BadRequestException("Un logo no puede repetirse en la misma ubicación");
            }
            ids.addAll(placement.logoIds());
            stored.put(key, "archive".equals(key) ? new SubsidyPlacement(true, placement.logoIds()) : placement);
        });
        if (!ids.isEmpty() && !Integer.valueOf(ids.size()).equals(jdbc.queryForObject(
                "SELECT count(*) FROM subsidy_logo WHERE id IN (:ids)", Map.of("ids", ids), Integer.class))) {
            throw new BadRequestException("Uno o más logos no existen");
        }
        return new MapSqlParameterSource("id", id)
                .addValue("title", input.title().strip())
                .addValue("year", input.year())
                .addValue("funder", input.funder().strip())
                .addValue("amount", input.amount())
                .addValue("description", input.description().strip())
                .addValue("status", input.status().name())
                .addValue("placements", encode(stored));
    }

    private static String encode(Object value) {
        try {
            return JSON.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("No se pudieron guardar las ubicaciones de la subvención", e);
        }
    }

    private static <T> T decode(String value, TypeReference<T> type) {
        try {
            return JSON.readValue(value, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("No se pudieron leer las ubicaciones de la subvención", e);
        }
    }
}
